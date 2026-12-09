// Arena de Cartas · simulación (sin gráficos): mapa, héroes, cartas, habilidades, súbditos, torres, objetivos
import { P, W, H, LANES, LANE_IDS, TOWERS_BLUE, CORE_POS, FOUNTAIN_POS, PITS, ALTAR_POS, TAGS, STATUS, REACTIONS, ABILITIES, ARCHETYPES, MINIONS, armorMul } from './data.js';
import { CARDS, CARD, EVOLUTIONS } from './cards.js';

export const G = { time: 0, ents: [], byId: new Map(), nextId: 1, shots: [], zones: [], delayed: [], events: [], over: false, winner: -1, waveT: 5, waveN: 0, teams: [], altars: [], boss: null, bossT: 0, seed: 1, stats: null, sudden: false, obstacles: [] };
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const rand = (a, b) => a + rnd() * (b - a);
export const pick = (a) => a[Math.floor(rnd() * a.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const emit = (type, d = {}) => G.events.push({ ...d, type });
export const FOUNTAIN = FOUNTAIN_POS;
export const enemyOf = (a, b) => a.team !== b.team;

/* ---------------- Hash espacial ---------------- */
const hash = new Map(); const HS = 4;
export function hashBuild() { hash.clear(); for (const e of G.ents) { if (e.dead || e.untargetable) continue; const k = (Math.floor(e.x / HS) + 64) * 256 + (Math.floor(e.z / HS) + 64); let a = hash.get(k); if (!a) hash.set(k, a = []); a.push(e); } }
export function near(x, z, r, f) {
  const i0 = Math.floor((x - r) / HS), i1 = Math.floor((x + r) / HS), j0 = Math.floor((z - r) / HS), j1 = Math.floor((z + r) / HS);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = hash.get((i + 64) * 256 + (j + 64)); if (a) for (const e of a) if (!e.dead && (e.x - x) ** 2 + (e.z - z) ** 2 <= (r + e.radius) ** 2) f(e); }
}
const targetable = (e) => !e.dead && !e.untargetable && !(e.kind === 'hero' && e.invisT > 0);
export function enemiesNear(src, x, z, r, opts = {}) { const out = []; near(x, z, r, (e) => { if (e.team === src.team || !targetable(e)) return; if (!opts.structures && (e.kind === 'tower' || e.kind === 'core')) return; out.push(e); }); return out; }
export function alliesNear(team, x, z, r, kind = 'hero') { const out = []; for (const e of G.ents) if (e.team === team && !e.dead && e.kind === kind && (e.x - x) ** 2 + (e.z - z) ** 2 <= r * r) out.push(e); return out; }

/* ---------------- Mapa ---------------- */
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; let t = ((px - ax) * dx + (pz - az) * dz) / l2; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
function laneDist(x, z) { let d = 1e9; for (const id of LANE_IDS) { const L = LANES[id]; for (let i = 0; i < L.length - 1; i++) d = Math.min(d, segDist(x, z, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1])); } return d; }
export const MAP_OBST = (() => { // jungla: manchones de roca y árbol, en espejo por el centro (justo para los dos)
  const out = [], keep = [...ALTAR_POS.map(([x, z]) => ({ x, z })), PITS.coloso, PITS.sierpe, ...CORE_POS];
  let k = 7;
  for (let x = -50; x <= 50; x += 7) for (let z = -50; z <= 50; z += 7) {
    if (z < -x) continue; // solo la mitad azul; la otra es el reflejo
    k = (k * 1103515245 + 12345) & 0x7fffffff; const jx = (k % 100) / 100 * 3 - 1.5, jz = ((k >> 8) % 100) / 100 * 3 - 1.5, r = 1.8 + ((k >> 16) % 100) / 100 * 1.6;
    const px = x + jx, pz = z + jz;
    if (laneDist(px, pz) < r + 4.5) continue;            // carriles libres
    if (Math.abs(pz - px) / Math.SQRT2 < r + 3.5) continue; // río libre
    if (keep.some(p => Math.hypot(p.x - px, p.z - pz) < r + 5.5)) continue;
    if (Math.hypot(px + 57, pz - 57) < 16 || Math.hypot(px - 57, pz + 57) < 16) continue; // bases
    if (((k >> 4) & 3) === 0) continue; // huecos para pasar
    out.push({ x: px, z: pz, r });
    if (Math.abs(pz + px) > 0.5) out.push({ x: -px, z: -pz, r });
  }
  return out;
})();
function makeObstacles() { G.obstacles = MAP_OBST.map(o => ({ ...o })); G.walls = []; }
function blocked(x, z, r) {
  if (Math.abs(x) > W - r || Math.abs(z) > H - r) return true;
  for (const w of G.walls) if (segDist(x, z, w.x1, w.z1, w.x2, w.z2) < r + 0.55) return true;
  for (const o of G.obstacles) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2) return true;
  return false;
}

/* ---------------- Entidades ---------------- */
function add(e) { e.id = G.nextId++; e.dead = false; e.statuses = {}; e.shield = 0; e.shieldT = 0; e.hitFlash = 0; e.hitBy = {}; e.vx = 0; e.vz = 0; e.face = e.team ? Math.PI : 0; G.ents.push(e); G.byId.set(e.id, e); return e; }
export function newGame(opts = {}) {
  seed = opts.seed || ((Math.random() * 1e9) | 0) || 1; G.seed = seed;
  Object.assign(G, { time: 0, nextId: 1, over: false, winner: -1, waveT: 6, waveN: 0, bossT: P.bossAt, sudden: false });
  G.ents.length = 0; G.byId.clear(); G.shots.length = 0; G.zones.length = 0; G.delayed.length = 0; G.events.length = 0;
  G.teams = [0, 1].map(t => ({ team: t, kills: 0, towers: 0, push: 0, sierpe: 0 }));
  G.stats = { samples: [], picks: [], evolutions: [], reactions: {}, steals: 0, curses: 0, altarCaps: [0, 0], bossKills: [0, 0] };
  makeObstacles();
  // estructuras: las rojas son el reflejo de las azules (arriba ↔ abajo)
  const hpTier = { 1: 1, 2: 1.15, 3: 1.3, 4: 1.4 };
  for (const T of TOWERS_BLUE) for (const t of [0, 1]) {
    const lane = t === 0 ? T.lane : T.lane === 'top' ? 'bot' : T.lane === 'bot' ? 'top' : T.lane;
    const x = t ? -T.x : T.x, z = t ? -T.z : T.z, hp = P.towerHp * hpTier[T.tier];
    add({ kind: 'tower', team: t, lane, tier: T.tier, x, z, radius: 1.3, hp, maxHp: hp, armor: 35 + T.tier * 5, cd: 0, heat: 0 });
  }
  for (const t of [0, 1]) add({ kind: 'core', team: t, x: CORE_POS[t].x, z: CORE_POS[t].z, radius: 2.6, hp: P.coreHp, maxHp: P.coreHp, armor: 50, cd: 0, heat: 0 });
  // altares de la jungla (cada uno con una etiqueta al azar)
  const tagIds = Object.keys(TAGS);
  G.altars = ALTAR_POS.map(([x, z], i) => ({ i, x, z, tag: pick(tagIds), state: 'guarded', t: 0, cap: null, capT: 0, guards: [] }));
  for (const a of G.altars) spawnGuards(a);
  G.boss = null; G.sierpe = null; G.sierpeT = P.sierpeAt; G.warned = { boss: false, sierpe: false }; G.mode = opts.mode || 'clasico';
  // héroes
  const comp = G.mode === 'creacion' ? [Array(5).fill('creado'), Array(5).fill('creado')] : opts.comp || [['guerrero', 'tirador', 'mago', 'guardian', 'asesino'], ['guerrero', 'tirador', 'mago', 'guardian', 'asesino']];
  const roles = G.mode === 'creacion' ? ['top', 'mid', 'bot', 'bot', 'jungla'] : ['top', 'mid', 'bot', 'bot', 'jungla'];
  const personalities = ['agresivo', 'cauto', 'coleccionista', 'loco', 'equilibrado'];
  for (const t of [0, 1]) {
    const arr = comp[t].slice(), pers = personalities.slice().sort(() => rnd() - 0.5);
    if (t === 0 && opts.player) { const i = arr.indexOf(opts.player); if (i > 0) { arr.splice(i, 1); arr.unshift(opts.player); } else if (i < 0) arr[0] = opts.player; }
    arr.forEach((arch, i) => { const h = spawnHero(arch, t, roles[i % 5]); h.personality = pers[i]; if (t === 0 && i === 0 && (opts.player || G.mode === 'creacion' && opts.human)) { h.isPlayer = true; h.role = opts.playerRole || 'libre'; } if (G.mode === 'creacion' && !h.isPlayer) autoDraft(h); });
  }
}
function spawnGuards(a) {
  a.guards = [];
  for (let i = 0; i < 2; i++) { const g = add({ kind: 'neutral', team: 2, camp: a.i, x: a.x + (i ? 1.6 : -1.6), z: a.z + 1.2, hx: a.x + (i ? 1.6 : -1.6), hz: a.z + 1.2, radius: 0.7, hp: 650 * (1 + G.time / 600), maxHp: 650 * (1 + G.time / 600), armor: 15, dmg: 26, as: 0.8, range: 1.8, ms: 4, cd: 0 }); a.guards.push(g.id); }
  a.state = 'guarded';
}
function spawnBoss() {
  const s = 1 + G.time / 900;
  const B = PITS.coloso;
  G.boss = add({ kind: 'neutral', team: 2, boss: true, x: B.x, z: B.z, hx: B.x, hz: B.z, radius: 1.8, hp: 4000 * s, maxHp: 4000 * s, armor: 28, dmg: 75 * s, as: 0.4, range: 3, ms: 3, cd: 0 });
  emit('boss', { x: B.x, z: B.z });
}
function spawnSierpe() {
  const s = 1 + G.time / 900, S = PITS.sierpe, tag = pick(Object.keys(TAGS));
  G.sierpe = add({ kind: 'neutral', team: 2, sierpe: true, tag, x: S.x, z: S.z, hx: S.x, hz: S.z, radius: 1.4, hp: 2600 * s, maxHp: 2600 * s, armor: 25, dmg: 55 * s, as: 0.6, range: 5.5, ms: 3.5, cd: 0 });
  emit('sierpe', { x: S.x, z: S.z, tag });
}
/* ---------------- Modo Creación: armado inicial ---------------- */
const FORMAS = () => CARDS.filter(c => c.rarity === 'forma'), PASIVAS = () => CARDS.filter(c => c.rarity === 'pasiva');
const ABCARDS = () => CARDS.filter(c => c.fx.grant && c.rarity !== 'definitiva' && !c.evolution && !c.boss);
const ROLE_FORMS = { top: ['hierro', 'bestia', 'agil'], mid: ['arcano', 'escarcha', 'espiritu'], bot: ['arquero', 'espiritu', 'escarcha'], jungla: ['sombra', 'agil', 'bestia'], libre: [] };
// paso 0: habilidad Q · paso 1: pasiva · paso 2: forma del cuerpo
export function draftOptions(h, stepN) {
  const sh = (a) => a.slice().sort(() => rnd() - 0.5);
  if (stepN === 0) { const out = [], used = new Set(); for (const c of sh(ABCARDS().filter(c => c.rarity !== 'epica'))) { const t = c.tags[0] || 'x'; if (used.has(t)) continue; used.add(t); out.push(c.id); if (out.length === 3) break; } return out; }
  if (stepN === 1) return sh(PASIVAS()).slice(0, 3).map(c => c.id);
  const pref = ROLE_FORMS[h.role] || [], forms = sh(FORMAS());
  const out = forms.filter(c => pref.includes(c.id.slice(6))).slice(0, 1).concat(forms.filter(c => !pref.includes(c.id.slice(6)))).slice(0, 3);
  return sh(out).map(c => c.id);
}
export const CARD_REF = CARD;
export function draftPick(h, id) { if (!h.cards.includes(id)) { h.cards.push(id); G.stats.picks.push({ id, team: h.team, kind: 'armado', player: !!h.isPlayer, t: 0 }); rebuild(h); h.hp = h.maxHp; } }
function autoDraft(h) {
  const pref = ROLE_FORMS[h.role] || [];
  for (let st = 2; st >= 0; st--) { const o = draftOptions(h, st); let id = o[0];
    if (st === 2) id = o.find(x => pref.includes(x.slice(6))) || o[0];
    if (st === 0) { const ft = h.cards.length ? CARD[h.cards[0]].tags[0] : null; id = o.find(x => CARD[x].tags.includes(ft)) || o[(rnd() * 3) | 0]; }
    draftPick(h, id); }
}
export function spawnHero(arch, team, role) {
  const A = ARCHETYPES[arch], F = FOUNTAIN[team];
  const h = add({ kind: 'hero', team, arch, role, x: F.x + (team ? -3 : 3), z: F.z + rand(-4, 4), radius: 0.6, level: 1, xp: 0, gold: 300, cards: [], pending: [], rerolls: 0, attackCd: 0, atkCount: 0, invisT: 0, aegisT: 0, trigCd: {}, buffs: [], kills: 0, deaths: 0, assists: 0, streak: 0, respawnT: 0, reviveT: 0, order: { type: 'idle' }, abil: {}, dash: null, echoT: 0, lastCombat: -99, lastHitT: -99, anim: 0, atkAnim: 0, isPlayer: false, cs: 0 });
  rebuild(h); h.hp = h.maxHp;
  return h;
}

/* ---------------- Construcción del héroe a partir de las cartas ---------------- */
export function tagCounts(h) { const c = {}; for (const id of h.cards) for (const t of CARD[id].tags) c[t] = (c[t] || 0) + 1; return c; }
export const syn = (h, tag, n) => P.synergy && (h.tagN && h.tagN[tag] || 0) >= n;
export function rebuild(h) {
  let A = ARCHETYPES[h.arch]; const L = h.level - 1;
  const formId = h.cards.find(id => CARD[id].fx.form); if (formId) A = { ...A, ...CARD[formId].fx.form }; h.form = formId || null;
  const s = { hp: 0, dmg: 0, as: 0, ms: 0, armor: 0, regen: 0, ls: 0, crit: 0, cdr: 0, range: 0, abilPow: 0, healPow: 0, dmgTaken: 0, hpFlat: 0, dmgFlat: 0 };
  const fx = { onHit: [], every: [], triggers: [], auras: [], vsStatus: {}, critMul: 0, rage: 0, pctHit: 0, spellVamp: 0, execBonus: 0, lowArmor: 0, aegis: 0, tenacity: 0, oocRegen: 1, drain: 0, goldMul: 0, xpMul: 0, burnHeal: 0, structDmg: 0, echoCd: 0 };
  const grants = [], mods = { Q: [], W: [], E: [], R: [], all: [] };
  let ult = null;
  for (const id of h.cards) {
    const c = CARD[id], f = c.fx;
    if (f.stats) for (const k in f.stats) s[k] += f.stats[k];
    if (f.onHit) fx.onHit.push(...f.onHit);
    if (f.every) fx.every.push(f.every);
    if (f.trigger) fx.triggers.push({ ...f.trigger, card: id });
    if (f.aura) fx.auras.push(f.aura);
    if (f.vsStatus) for (const k in f.vsStatus) fx.vsStatus[k] = (fx.vsStatus[k] || 0) + f.vsStatus[k];
    for (const k of ['critMul', 'rage', 'pctHit', 'spellVamp', 'execBonus', 'lowArmor', 'aegis', 'tenacity', 'drain', 'goldMul', 'xpMul', 'burnHeal', 'structDmg', 'echoCd', 'souls', 'spellblade']) if (f[k]) fx[k] = (fx[k] || 0) + f[k];
    if (f.oocRegen) fx.oocRegen *= f.oocRegen;
    if (f.grant) { if (f.slot === 'R') ult = f.grant; else grants.push(f.grant); }
    if (f.mod) mods[f.mod.slot].push(f.mod);
  }
  h.tagN = tagCounts(h);
  if (fx.souls) s.dmgFlat += (h.soulN || 0) * fx.souls;
  // sinergias de etiqueta
  if (syn(h, 'sangre', 3)) s.ls += 0.1;
  if (syn(h, 'viento', 3)) s.ms += 0.12;
  if (syn(h, 'vida', 3)) s.regen += 5;
  const prevMax = h.maxHp || 1, f = h.hp !== undefined ? h.hp / prevMax : 1;
  h.maxHp = Math.max(50, Math.round(A.hp * (1 + P.heroHpLvl * L) * (1 + s.hp) + s.hpFlat));
  h.hp = clamp(f * h.maxHp, 1, h.maxHp);
  h.dmg = A.dmg * (1 + P.heroDmgLvl * L) * (1 + s.dmg) + s.dmgFlat;
  h.as = A.as * (1 + s.as + 0.02 * L); h.ms = A.ms * (1 + s.ms); h.armor = A.armor + s.armor + L * 2; h.regen = A.regen + s.regen + L * 0.4;
  h.ls = s.ls; h.crit = clamp(s.crit, 0, 0.9); h.cdr = clamp(s.cdr, 0, 0.45); h.range = A.range + s.range; h.abilPow = s.abilPow; h.healPow = s.healPow; h.dmgTaken = s.dmgTaken;
  h.fx = fx;
  // habilidades: Q del arquetipo, W/E de las cartas, R de la definitiva
  const slots = A.q ? { Q: A.q, W: grants[0] || null, E: grants[1] || null, R: ult } : { Q: grants[0] || null, W: grants[1] || null, E: grants[2] || null, R: ult };
  for (const k of ['Q', 'W', 'E', 'R']) {
    const id = slots[k]; if (!id) { delete h.abil[k]; continue; }
    const def = { ...ABILITIES[id], id };
    const m = { dmgMul: 1, cdMul: 1, rangeMul: 1, radiusMul: 1, widthMul: 1, count: 0, bounce: 0, split: 0, explode: def.explode || 0, pierce: !!def.pierce, trail: false, returns: false, addStatus: [], heal: def.heal && def.kind !== 'cura' ? def.heal : 0, shieldOnCast: 0, echo: 0, charges: (def.charges || 1) - 1, extraFire: false };
    m.count = def.count ? def.count - 1 : 0; m.returns = !!def.returns;
    for (const mm of mods[k].concat(mods.all)) for (const p in mm) { if (p === 'slot') continue; const v = mm[p];
      if (p === 'addStatus') m.addStatus.push(...v); else if (typeof v === 'boolean') m[p] = m[p] || v; else if (p.endsWith('Mul')) m[p] *= v; else m[p] = (m[p] || 0) + v; }
    const prev = h.abil[k];
    h.abil[k] = { id, def, m, cd: prev && prev.id === id ? prev.cd : 0, charges: 1 + m.charges, maxCharges: 1 + m.charges };
    if (prev && prev.id === id) h.abil[k].charges = Math.min(prev.charges, h.abil[k].maxCharges);
  }
}
// ¿qué estadísticas suma un aura de aliados a este héroe? (incluye las suyas)
function auraStats(h) {
  const s = { as: 0, armor: 0, regen: 0, ms: 0, ls: 0, crit: 0, dmg: 0 }, onHit = [];
  for (const a of G.ents) {
    if (a.kind !== 'hero' || a.dead || a.team !== h.team || !a.fx || !a.fx.auras.length) continue;
    if ((a.x - h.x) ** 2 + (a.z - h.z) ** 2 > 81) continue;
    for (const au of a.fx.auras) { if (au.stats) for (const k in au.stats) s[k] += au.stats[k]; if (au.onHit && a !== h) onHit.push(...au.onHit); }
  }
  return { s, onHit };
}
function buffStats(h) { const s = { as: 0, ls: 0, ms: 0, dmg: 0 }; for (const b of h.buffs) for (const k in b.stats) s[k] = (s[k] || 0) + b.stats[k]; return s; }
export function effStats(h) {
  const au = auraStats(h), bu = buffStats(h), lowHp = h.hp / h.maxHp < 0.25;
  let slow = 0; for (const id of ['frio', 'congelar']) if (h.statuses[id]) slow = Math.max(slow, h.statuses[id].power * (h.statuses[id].boost || 1));
  const rage = h.fx.rage ? (1 - h.hp / h.maxHp) * 100 / 2 * h.fx.rage / 100 : 0;
  const TM = G.teams[h.team] || {}, sn = TM.sierpe || 0, alma = sn >= P.sierpeAlma;
  return {
    dmg: h.dmg * (1 + (au.s.dmg || 0) + (bu.dmg || 0) + rage + sn * P.sierpeDmg),
    as: h.as * (1 + au.s.as + (bu.as || 0)) * (h.statuses.congelar ? 0.85 : 1),
    ms: h.ms * (1 + au.s.ms + (bu.ms || 0) + (alma ? P.almaMs : 0)) * (1 - clamp(slow, 0, 0.8)) * (h.invisT > 0 ? 1.1 : 1),
    armor: h.armor + au.s.armor + (lowHp ? h.fx.lowArmor : 0),
    regen: h.regen + au.s.regen,
    ls: h.ls + au.s.ls + (bu.ls || 0),
    crit: clamp(h.crit + au.s.crit, 0, 0.95),
    onHit: h.fx.onHit.concat(au.onHit),
  };
}

/* ---------------- Cartas: ofertas, elección, robo ---------------- */
const ULTS = CARDS.filter(c => c.rarity === 'definitiva'), BOSSC = CARDS.filter(c => c.boss);
export function freeSlots(h) { return (h.arch === 'creado' ? ['Q', 'W', 'E'] : ['W', 'E']).filter(k => !h.abil[k]).length; }
function eligible(h, c) {
  if (h.cards.includes(c.id)) return false;
  if (c.rarity === 'definitiva' || c.boss || c.evolution) return false;
  if (c.rarity === 'forma' || c.rarity === 'pasiva') return false; // solo en el armado inicial
  if (c.creacion && h.arch !== 'creado') return false;
  if (c.fx.grant && freeSlots(h) === 0) return false; // sin lugar para otra habilidad
  if (c.fx.grant && Object.values(h.abil).some(a => a.id === c.fx.grant)) return false;
  if (c.fx.mod && c.fx.mod.slot !== 'all' && !h.abil[c.fx.mod.slot]) return false; // mejora una habilidad que todavía no tenés
  return true;
}
function rollRarity(h, minRare = false) {
  const behind = P.comeback && teamBehind(h.team);
  const k = behind ? 1.6 : 1, r = rnd();
  if (r < P.rarity.maldita) return 'maldita';
  if (r < P.rarity.maldita + P.rarity.epica * k) return 'epica';
  if (r < P.rarity.maldita + (P.rarity.epica + P.rarity.rara) * k || minRare) return 'rara';
  return 'comun';
}
export function teamBehind(team) { const me = G.teams[team], ot = G.teams[1 - team]; return ot.kills - me.kills >= 5 || ot.towers - me.towers >= 2; }
export function genOptions(h, kind, tag = null) {
  if (kind === 'ult') { const tc = h.tagN || {}; return ULTS.slice().sort((a, b) => ((tc[b.tags[0]] || 0) + rnd() * 2) - ((tc[a.tags[0]] || 0) + rnd() * 2)).slice(0, 3).map(c => c.id); }
  if (kind === 'boss') return BOSSC.slice().sort(() => rnd() - 0.5).slice(0, 3).map(c => c.id);
  const out = [], tc = h.tagN || {}, top = Object.keys(tc).sort((a, b) => tc[b] - tc[a])[0];
  let guard = 0;
  while (out.length < 3 && guard++ < 200) {
    const rar = rollRarity(h, (kind === 'altar' || kind === 'offer') && out.length === 0);
    let pool = CARDS.filter(c => eligible(h, c) && !out.includes(c.id) && (c.rarity === rar || (rar === 'rara' && c.rarity === 'comun' && guard > 60)));
    if (tag) pool = pool.filter(c => c.tags.includes(tag));
    else if (top && rnd() < P.tagBias) { const tp = pool.filter(c => c.tags.includes(top)); if (tp.length) pool = tp; }
    if (!pool.length) continue;
    out.push(pick(pool).id);
  }
  if (h.arch === 'creado' && freeSlots(h) > 0 && kind !== 'altar' && !out.some(id => CARD[id].fx.grant)) { const ab = CARDS.filter(c => c.fx.grant && eligible(h, c) && !out.includes(c.id) && c.rarity !== 'epica'); if (ab.length && out.length) out[(rnd() * out.length) | 0] = pick(ab).id; }
  // pista de evolución: a veces aparece la pieza que te falta para una evolución que tenés a medias
  if (kind !== 'altar' && kind !== 'steal' && rnd() < P.evoHint) {
    const half = EVOLUTIONS.filter(e => !h.cards.includes(e.id) && e.needs.some(n => h.cards.includes(n)));
    const miss = half.flatMap(e => e.needs.filter(n => !h.cards.includes(n))).filter(id => CARD[id] && eligible(h, CARD[id]) && !out.includes(id));
    if (miss.length && out.length) out[out.length - 1] = pick(miss);
  }
  // evolución disponible: aparece sí o sí
  const evo = EVOLUTIONS.find(e => !h.cards.includes(e.id) && e.needs.every(n => h.cards.includes(n)));
  if (evo && kind !== 'altar') out[out.length - 1] = evo.id;
  return out;
}
export function queueChoice(h, kind, tag = null, extra = {}) {
  const e = { kind, tag, options: null, ...extra }; h.pending.push(e);
  if (!h.isPlayer) aiResolve(h);
  return e;
}
export function currentChoice(h) { const e = h.pending[0]; if (e && !e.options) e.options = e.kind === 'steal' ? e.stealOpts : genOptions(h, e.kind, e.tag); return e; }
export function choose(h, i) {
  const e = currentChoice(h); if (!e || !e.options[i]) return false;
  const id = e.options[i];
  if (e.kind === 'steal') { const v = G.byId.get(e.victim); if (v) emit('stolen', { from: v.id, by: h.id, card: id }); G.stats.steals++; } // botín: copia, la víctima no la pierde
  addCard(h, id, e.kind);
  h.pending.shift();
  return id;
}
export function skipChoice(h) { h.pending.shift(); }
export function addCard(h, id, kind = 'level') {
  const c = CARD[id]; if (!c || h.cards.includes(id)) return;
  h.cards.push(id); rebuild(h);
  if (c.rarity === 'maldita') G.stats.curses++;
  if (c.evolution) { G.stats.evolutions.push({ t: Math.round(G.time), team: h.team, id, player: h.isPlayer }); emit('evolution', { hero: h.id, card: id }); }
  G.stats.picks.push({ t: Math.round(G.time), team: h.team, arch: h.arch, id, kind, player: h.isPlayer });
  emit('card', { hero: h.id, card: id, kind });
}
export function reroll(h) {
  const e = currentChoice(h); if (!e || e.kind === 'steal' || e.kind === 'boss') return false;
  const cost = P.rerollCost + P.rerollStep * h.rerolls; if (h.gold < cost) return false;
  h.gold -= cost; h.rerolls++; e.options = genOptions(h, e.kind, e.tag); return true;
}
export const rerollCost = (h) => P.rerollCost + P.rerollStep * h.rerolls;
export function offerCostOf(h) { return P.offerCost + P.offerStep * (h.offers || 0); }
export function buyOffer(h) { const F = FOUNTAIN[h.team], cost = offerCostOf(h); if (dist(h, F) > 9 || h.gold < cost || h.dead || (h.offers || 0) >= P.offerMax) return false; h.gold -= cost; h.offers = (h.offers || 0) + 1; queueChoice(h, 'offer'); emit('offer', { hero: h.id }); return true; }

/* ---------------- Daño, estados y reacciones ---------------- */
export function heal(h, amount, src = h) { if (h.dead) return 0; const a = Math.min(h.maxHp - h.hp, amount * (1 + (src.healPow || 0))); h.hp += a; return a; }
export function giveShield(h, v, dur) { h.shield = Math.max(h.shield, v); h.shieldT = Math.max(h.shieldT, dur); }
export function applyStatus(src, t, id, dur, power = 0, hitTags = []) {
  if (t.dead || t.kind === 'tower' || t.kind === 'core') return;
  if (t.boss && (id === 'aturdir' || id === 'raiz' || id === 'empuje' || id === 'miedo' || id === 'provocar')) dur *= 0.3;
  if (t.sierpe && (id === 'aturdir' || id === 'miedo' || id === 'provocar')) dur *= 0.5;
  if (['aturdir', 'raiz', 'silencio', 'miedo', 'provocar'].includes(id) && t.fx) dur *= 1 - clamp(t.fx.tenacity, 0, 0.7);
  if (src && src.kind === 'hero') {
    if (id === 'quemar' && syn(src, 'fuego', 3)) dur *= 2;
    if (id === 'quemar' && syn(src, 'fuego', 9)) power *= 2;
    if (id === 'quemar' && src.fx && src.fx.burnHeal) t.burnHealer = src.id;
  }
  const cur = t.statuses[id];
  if (!cur || cur.t < dur || cur.power < power) t.statuses[id] = { t: Math.max(dur, cur ? cur.t : 0), power: Math.max(power, cur ? cur.power : 0), src: src ? src.id : 0, boost: src && src.kind === 'hero' && (id === 'frio' || id === 'congelar') && syn(src, 'hielo', 3) ? 1.5 : 1 };
  if (id === 'empuje' && src) { const dx = t.x - src.x, dz = t.z - src.z, l = Math.hypot(dx, dz) || 1; t.knock = { x: dx / l * power, z: dz / l * power, t: dur }; }
  if (id === 'aturdir' || id === 'congelar') emit('status', { id, x: t.x, z: t.z });
}
// Reacciones entre estados (combos entre héroes): se chequean al pegar con una etiqueta
function react(src, t, tags) {
  if (!P.reactions || !tags || !tags.length) return 0;
  let extra = 0;
  for (const r of REACTIONS) {
    if (!t.statuses[r.a] || !tags.includes(r.tag)) continue;
    t.reactCd = t.reactCd || {}; if ((t.reactCd[r.name] || 0) > G.time) continue; t.reactCd[r.name] = G.time + P.reactCd;
    G.stats.reactions[r.name] = (G.stats.reactions[r.name] || 0) + 1;
    emit('reaction', { name: r.name, x: t.x, z: t.z, team: src.team });
    if (r.name === 'Superconducción') { delete t.statuses[r.a]; applyStatus(src, t, 'aturdir', 1.8); }
    else if (r.name === 'Vapor') { delete t.statuses[r.a]; extra += 180; }
    else if (r.name === 'Incendio') { for (const e of enemiesNear(src, t.x, t.z, 4)) if (e !== t) applyStatus(src, e, 'quemar', 3, t.statuses.quemar.power); }
    else if (r.name === 'Ejecución') extra += (t.maxHp - t.hp) * 0.3;
    else if (r.name === 'Leña') { t.statuses.quemar = t.statuses.quemar || { t: 3, power: 15, src: src.id }; t.statuses.quemar.power *= 3; }
    else if (r.name === 'Herida abierta') { if (t.statuses.sangrar) t.statuses.sangrar.power *= 3; }
    break;
  }
  return extra;
}
export function damage(src, t, amount, o = {}) {
  if (!t || t.dead || G.over || amount <= 0 && !o.force) return 0;
  if (t.untargetable) return 0;
  const isStruct = t.kind === 'tower' || t.kind === 'core';
  if (isStruct && !structVulnerable(t)) return 0;
  // Égida: bloquea un golpe
  if (t.kind === 'hero' && t.fx.aegis && t.aegisT <= 0) { t.aegisT = t.fx.aegis; emit('block', { x: t.x, z: t.z }); return 0; }
  let a = amount;
  const S = src && src.kind === 'hero' ? src : null;
  if (S) {
    if (o.basic && rnd() < (o.crit ?? 0)) { let cm = 1.75 + S.fx.critMul; if (syn(S, 'sombra', 6) && behind(S, t)) cm *= syn(S, 'sombra', 9) ? 2.2 : 1.6; a *= cm; o.didCrit = true; }
    for (const k in S.fx.vsStatus) if (k === 'any' ? Object.keys(t.statuses).length : t.statuses[k]) a *= 1 + S.fx.vsStatus[k];
    if (o.execMul && t.hp / t.maxHp < 0.4) a *= o.execMul;
    if (S.fx.execBonus && t.hp / t.maxHp < 0.4) a *= 1 + S.fx.execBonus;
    if (S.fx.pctHit && !isStruct && !t.boss) a += t.hp * S.fx.pctHit;
    if (isStruct || t.kind === 'minion') a *= 1 + S.fx.structDmg;
    if (o.ability) a *= 1 + S.abilPow + ((G.teams[S.team] || {}).sierpe >= P.sierpeAlma ? P.almaPow : 0);
    a += react(S, t, o.tags);
  }
  if (src && src.kind === 'minion' && isStruct) a *= MINIONS[src.type].structMul || 1;
  if (src && src.team < 2 && G.teams[src.team].push > 0) { if (isStruct) a *= 1 + P.colosoStruct; else if (src.kind === 'minion') a *= 1 + P.colosoMinion; } // empujón del Coloso
  if (t.statuses.marca) a *= 1 + t.statuses.marca.power;
  if (t.statuses.electrizar && o.tags && o.tags.includes('rayo')) a *= 1 + P.electroBonus; // Electrizado: más daño de Rayo
  if ((t.statuses.congelar) && S && syn(S, 'hielo', 6)) a *= syn(S, 'hielo', 9) ? 1.6 : 1.3;
  if (t.kind === 'hero') a *= 1 + (t.dmgTaken || 0);
  if (isStruct && G.sudden) a *= 1.6;
  a *= armorMul(t.kind === 'hero' ? effStats(t).armor : t.armor);
  // escudo
  if (t.shield > 0) { const s = Math.min(t.shield, a); t.shield -= s; a -= s; }
  t.hp -= a; t.hitFlash = 1;
  if (src && src.kind === 'hero') { t.hitBy[src.id] = G.time; src.lastCombat = G.time; if (o.didCrit) emit('crit', { x: t.x, z: t.z, v: Math.round(a), s: src.id });
    else if (a >= 1 && t.kind === 'hero' && (o.ability || src.isPlayer || t.isPlayer)) emit('dmg', { x: Math.round(t.x * 10) / 10, z: Math.round(t.z * 10) / 10, v: Math.round(a), s: src.id, t: t.id, ab: o.ability ? 1 : 0 }); } // números de daño (solo si importan)
  if (t.kind === 'hero') { t.lastCombat = G.time; if (src && src.kind === 'hero') t.lastHitByHero = G.time; }
  if (src && t.kind === 'hero' && src.kind === 'hero') src.lastHeroAttack = G.time;
  // robo de vida
  if (S && a > 0) { const st = effStats(S); const ls = o.basic ? st.ls : st.ls * S.fx.spellVamp; if (ls > 0) heal(S, a * ls, S); if (o.healPct) heal(S, a * o.healPct, S); }
  // espinas
  if (t.kind === 'hero' && src && o.basic && !o.ranged) for (const tr of t.fx.triggers) if (tr.on === 'hitTaken' && tr.thorns) damage(t, src, tr.thorns, {});
  if (t.kind === 'hero' && src && o.basic && !o.ranged && syn(t, 'guardia', 6)) damage(t, src, a * (syn(t, 'guardia', 9) ? 0.5 : 0.25), {});
  // remate (Sangre 5)
  if (S && !t.dead && t.hp > 0 && t.hp / t.maxHp < (syn(S, 'sangre', 9) ? 0.2 : 0.12) && syn(S, 'sangre', 6) && !isStruct && !t.boss) t.hp = 0;
  // vida baja: disparadores
  if (t.kind === 'hero' && t.hp > 0 && t.hp / t.maxHp < 0.3) trigger(t, 'lowhp');
  if (t.hp <= 0) kill(t, src);
  return a;
}
const behind = (s, t) => { const fx = Math.sin(t.face), fz = Math.cos(t.face); return ((s.x - t.x) * fx + (s.z - t.z) * fz) < 0; };
export function structVulnerable(t) {
  if (t.kind === 'tower' && (t.tier === 2 || t.tier === 3)) return !G.ents.some(e => e.kind === 'tower' && e.team === t.team && e.lane === t.lane && e.tier === t.tier - 1);
  if (t.kind === 'tower' && t.tier === 4) return !G.ents.some(e => e.kind === 'tower' && e.team === t.team && e.tier === 3) || G.ents.filter(e => e.kind === 'tower' && e.team === t.team && e.tier === 3).length < 3;
  if (t.kind === 'core') return !G.ents.some(e => e.kind === 'tower' && e.team === t.team && e.tier === 4);
  return true;
}
function trigger(h, on, ctx = {}) {
  for (const tr of h.fx.triggers) {
    if (tr.on !== on) continue;
    if (tr.cd && (h.trigCd[tr.card] || 0) > G.time) continue;
    if (tr.cd) h.trigCd[tr.card] = G.time + tr.cd;
    if (tr.explode && ctx.at) { for (const e of enemiesNear(h, ctx.at.x, ctx.at.z, 3.2)) damage(h, e, tr.explode, { ability: true, tags: CARD[tr.card].tags }); emit('boom', { x: ctx.at.x, z: ctx.at.z, r: 3.2, color: 0xf97316 }); }
    if (tr.healPct) heal(h, h.maxHp * tr.healPct);
    if (tr.heal) heal(h, tr.heal);
    if (tr.shield) { giveShield(h, tr.shield * (1 + h.healPow), 4); emit('shield', { x: h.x, z: h.z }); }
    if (tr.buff) h.buffs.push({ stats: tr.buff, t: tr.dur || 3 });
    if (tr.resetCd) for (const k in h.abil) if (k !== 'R') { h.abil[k].cd = 0; h.abil[k].charges = h.abil[k].maxCharges; }
    if (tr.invis) h.invisT = Math.max(h.invisT, tr.invis);
  }
}
function kill(t, src) {
  t.hp = 0; t.dead = true;
  const S = src && src.kind === 'hero' ? src : null;
  emit('death', { x: t.x, z: t.z, team: t.team, kind: t.kind, id: t.id, boss: !!t.boss });
  // Fuego 5: los quemados explotan
  if (t.statuses.quemar) { const b = G.byId.get(t.statuses.quemar.src); if (b && b.kind === 'hero' && syn(b, 'fuego', 6)) { for (const e of enemiesNear(b, t.x, t.z, 3.5)) damage(b, e, 70, { ability: true, tags: ['fuego'] }); emit('boom', { x: t.x, z: t.z, r: 3.5, color: 0xf97316 }); } }
  if (t.kind === 'hero') return heroDies(t, src);
  G.byId.delete(t.id); const i = G.ents.indexOf(t); if (i >= 0) G.ents.splice(i, 1);
  if (t.kind === 'minion' && t.summon) { /* invocación: sin recompensa */ }
  else if (t.kind === 'minion') {
    const D = MINIONS[t.type];
    if (S) { S.gold += Math.round(D.gold * (1 + S.fx.goldMul)); S.cs++; trigger(S, 'kill', { at: t }); emit('gold', { hero: S.id, v: D.gold, x: t.x, z: t.z }); }
    shareXp(1 - t.team, t, D.xp * (1 + G.time / 1200));
  } else if (t.kind === 'neutral') {
    if (S) { S.gold += t.boss ? 300 : t.sierpe ? 200 : 60; trigger(S, 'kill', { at: t }); }
    const team = S ? S.team : src ? src.team : -1;
    if (team >= 0) shareXp(team, t, t.boss ? 600 : t.sierpe ? 350 : 90);
    if (t.sierpe) { G.sierpe = null; G.sierpeT = P.sierpeRespawn; G.warned.sierpe = false; if (team >= 0) { G.stats.sierpe = G.stats.sierpe || [0, 0]; G.stats.sierpe[team]++; G.teams[team].sierpe++; if (G.teams[team].sierpe === P.sierpeAlma) emit('alma', { team }); for (const h of G.ents) if (h.kind === 'hero' && h.team === team && !h.dead) queueChoice(h, 'altar', t.tag, { sierpe: true }); emit('sierpeDown', { team, tag: t.tag, n: G.teams[team].sierpe }); } }
    else if (t.boss) { G.boss = null; G.bossT = P.bossRespawn; G.warned.boss = false; if (team >= 0) { G.stats.bossKills[team]++; G.teams[team].push = P.colosoPush; G.stats.push = (G.stats.push || 0) + 1; for (const h of G.ents) if (h.kind === 'hero' && h.team === team) queueChoice(h, 'boss'); emit('bossDown', { team }); } }
    else if (!t.sierpe) { const a = G.altars[t.camp]; if (a && a.guards.every(id => !G.byId.has(id))) { a.state = 'open'; emit('altarOpen', { altar: a.i }); } }
  } else if (t.kind === 'tower' || t.kind === 'core') {
    G.teams[1 - t.team].towers++;
    for (const h of G.ents) if (h.kind === 'hero' && h.team !== t.team) { h.gold += P.goldTower; }
    shareXp(1 - t.team, t, 200);
    emit('structure', { team: t.team, kind: t.kind, x: t.x, z: t.z });
    if (t.kind === 'core') { G.over = true; G.winner = 1 - t.team; emit('gameOver', { winner: G.winner }); }
  }
}
function shareXp(team, at, xp) {
  const hs = G.ents.filter(h => h.kind === 'hero' && h.team === team && !h.dead && dist(h, at) <= P.xpRange);
  if (!hs.length) return;
  const each = xp * (1 + 0.25 * (hs.length - 1)) / hs.length;
  for (const h of hs) giveXp(h, each);
}
export const xpNeed = (l) => P.xpBase + P.xpStep * (l - 1);
export function giveXp(h, v) {
  if (h.level >= P.maxLevel) return;
  h.xp += v * (1 + h.fx.xpMul);
  while (h.level < P.maxLevel && h.xp >= xpNeed(h.level)) {
    h.xp -= xpNeed(h.level); h.level++; rebuild(h); h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.1);
    emit('level', { hero: h.id, level: h.level });
    if (h.level === 6) queueChoice(h, 'ult');
    else if (h.level < 6 || h.level % 2 === 0 || !P.cardsEvenOnly) queueChoice(h, 'level');
  }
}
function heroDies(t, src) {
  t.deaths++; t.streak = 0; t.dead = true;
  // Vida 5: renace una vez cada 3 minutos
  if (syn(t, 'vida', 6) && G.time > t.reviveT) { const v9 = syn(t, 'vida', 9); t.reviveT = G.time + (v9 ? 90 : 180); t.dead = false; t.hp = t.maxHp * (v9 ? 0.8 : 0.4); emit('revive', { x: t.x, z: t.z }); return; }
  t.respawnT = (P.respawnBase + P.respawnLvl * t.level) * (G.sudden ? 1.3 : 1);
  t.statuses = {}; t.shield = 0; t.buffs = []; t.dash = null; t.order = { type: 'idle' };
  const killer = src && src.kind === 'hero' ? src : null;
  const team = src ? src.team : 1 - t.team;
  if (team < 2) G.teams[team].kills++;
  const assist = G.ents.filter(h => h.kind === 'hero' && h.team !== t.team && h !== killer && t.hitBy[h.id] && G.time - t.hitBy[h.id] < 10);
  const shutdown = t.streakKills >= 2 ? Math.min(P.bountyMax, P.bountyStep * t.streakKills) : 0;
  const bounty = P.goldKill + shutdown;
  if (shutdown && killer !== null) emit('shutdown', { team, v: shutdown, x: t.x, z: t.z, victim: t.id, by: killer ? killer.id : 0 });
  t.streakKills = 0;
  for (const x of [killer, ...assist]) if (x) { if (x.fx.souls) { x.soulN = (x.soulN || 0) + 1; rebuild(x); } for (const k in x.abil) if (x.abil[k].def.resetOnKill) { x.abil[k].charges = x.abil[k].maxCharges; x.abil[k].cd = 0; } }
  if (killer) {
    killer.kills++; killer.streak++; killer.streakKills = (killer.streakKills || 0) + 1; killer.gold += Math.round(bounty * (1 + killer.fx.goldMul));
    trigger(killer, 'kill', { at: t }); trigger(killer, 'takedown');
    if (syn(killer, 'sombra', 3)) killer.invisT = Math.max(killer.invisT, 2);
    // robo de carta
    /* botín solo si era de tu nivel o más, o si vas perdiendo */ if (P.stealOnKill && (t.level >= killer.level || teamBehind(killer.team))) { const can = t.cards.filter(id => { const c = CARD[id]; return c.rarity !== 'definitiva' && !c.evolution && !c.boss && !killer.cards.includes(id) && c.rarity !== 'forma' && c.rarity !== 'pasiva' && !(c.creacion && killer.arch !== 'creado') && !(c.fx.grant && (freeSlots(killer) === 0 || Object.values(killer.abil).some(a => a.id === c.fx.grant))) && !(c.fx.mod && c.fx.mod.slot !== 'all' && !killer.abil[c.fx.mod.slot]); }); if (can.length) { const opts = can.sort(() => rnd() - 0.5).slice(0, 2); queueChoice(killer, 'steal', null, { stealOpts: opts, victim: t.id }); } }
  }
  for (const a of assist) { a.assists++; a.gold += Math.round(bounty * 0.4); trigger(a, 'takedown'); }
  const xp = 140 + t.level * 22; shareXp(team, t, xp);
  emit('heroDeath', { id: t.id, team: t.team, by: killer ? killer.id : 0, x: t.x, z: t.z });
}

/* ---------------- Habilidades ---------------- */
export function abilReady(h, k) { const a = h.abil[k]; return a && a.charges > 0 && !h.dead && !h.statuses.aturdir && !h.statuses.silencio && !h.statuses.miedo && !h.dash; }
export function cast(h, k, x, z, target = null) {
  const a = h.abil[k]; if (!abilReady(h, k)) return false;
  const D = a.def, M = a.m;
  const st = effStats(h), dmg = ((D.dmg || 0) + (D.ratio || 0) * st.dmg) * M.dmgMul;
  const range = (D.range || 0) * M.rangeMul;
  // apuntar: limitar al alcance
  let dx = x - h.x, dz = z - h.z, l = Math.hypot(dx, dz) || 1;
  if (D.self) { x = h.x; z = h.z; }
  else if (range && l > range) { x = h.x + dx / l * range; z = h.z + dz / l * range; l = range; }
  h.face = Math.atan2(dx, dz);
  const tags = D.tags || [], status = (D.status || []).concat(M.addStatus);
  doCast(h, D, M, dmg, x, z, dx / l, dz / l, tags, status, target, 1);
  if (M.echo && (!h.fx.echoCd || h.echoT <= 0)) { if (h.fx.echoCd) h.echoT = h.fx.echoCd; const p = M.echo; G.delayed.push({ t: 0.45, f: () => { if (!h.dead) doCast(h, D, { ...M, echo: 0 }, dmg * p, x, z, dx / l, dz / l, tags, status, target, p); } }); }
  if (M.extraFire && D.id !== 'bolafuego') { const B = ABILITIES.bolafuego; doCast(h, { ...B, id: 'bolafuego' }, { pierce: false, explode: 2.6, addStatus: [], count: 0, bounce: 0, split: 0, widthMul: 1, rangeMul: 1, radiusMul: 1 }, ((B.dmg + B.ratio * st.dmg) * 0.6), x, z, dx / l, dz / l, ['fuego'], B.status, null, 0.6); }
  a.charges--; const cdr = 1 - h.cdr;
  let cd = D.cd * cdr * M.cdMul; if (D.kind === 'salto' && syn(h, 'viento', 6)) cd *= syn(h, 'viento', 9) ? 0.35 : 0.6;
  if (a.cd <= 0) a.cd = cd; a.fullCd = cd;
  if (M.shieldOnCast) giveShield(h, M.shieldOnCast * (1 + h.healPow), 3);
  if (syn(h, 'guardia', 3)) giveShield(h, 40 + h.maxHp * 0.04, 3);
  if (h.fx.spellblade) { h.bladeT = 3; h.bladePow = Math.max(h.bladePow || 0, h.fx.spellblade); }
  trigger(h, 'cast');
  h.atkAnim = 1; h.invisT = D.kind === 'invis' ? h.invisT : 0;
  emit('cast', { hero: h.id, slot: k, ab: D.id, x, z, team: h.team });
  return true;
}
function doCast(h, D, M, dmg, x, z, ux, uz, tags, status, target, power) {
  const R = (D.radius || 0) * M.radiusMul;
  const hitList = (list) => { let total = 0; for (const e of list) { total += damage(h, e, dmg, { ability: true, tags, healPct: M.heal, execMul: D.execMul }); for (const s of status) applyStatus(h, e, s[0], s[1], s[2] || 0, tags); } return total; };
  switch (D.kind) {
    case 'proyectil': {
      const n = 1 + (M.count || 0);
      for (let i = 0; i < n; i++) { const ang = (i - (n - 1) / 2) * 0.16, c = Math.cos(ang), s = Math.sin(ang); const vx = ux * c - uz * s, vz = ux * s + uz * c;
        G.shots.push({ owner: h.id, team: h.team, x: h.x + vx * 0.8, z: h.z + vz * 0.8, vx, vz, speed: D.speed, left: (D.range || 10) * M.rangeMul, width: (D.width || 0.6) * M.widthMul, dmg, pierce: M.pierce, bounce: M.bounce || 0, split: M.split || 0, explode: M.explode || 0, returns: M.returns, trail: M.trail, status, tags, hit: new Set(), ab: D.id, healPct: M.heal, power, pull: D.pull }); }
      break;
    }
    case 'area': {
      if (D.shieldSelf) giveShield(h, h.maxHp * D.shieldSelf * (1 + h.healPow), 3);
      const f = () => { const list = enemiesNear(h, x, z, R); hitList(list); if (M.explode) {} emit('boom', { x, z, r: R, color: tagColor(tags) }); };
      if (D.delay) { G.delayed.push({ t: D.delay, f }); emit('warn', { x, z, r: R, t: D.delay, team: h.team }); } else f();
      break;
    }
    case 'zona': G.zones.push({ owner: h.id, team: h.team, x, z, r: R, t: D.dur, tick: 0, dmg: dmg, status, tags, pull: D.pull, ab: D.id }); emit('zone', { x, z, r: R, color: tagColor(tags) }); break;
    case 'golpe': {
      const list = enemiesNear(h, h.x + ux * R * 0.5, h.z + uz * R * 0.5, R * 0.75);
      hitList(list); emit('slash', { x: h.x + ux * R * 0.5, z: h.z + uz * R * 0.5, r: R * 0.75, color: tagColor(tags) });
      if (M.explode) { for (const e of enemiesNear(h, h.x + ux * R, h.z + uz * R, M.explode)) damage(h, e, dmg * 0.4, { ability: true, tags }); emit('boom', { x: h.x + ux * R, z: h.z + uz * R, r: M.explode, color: tagColor(tags) }); }
      break;
    }
    case 'salto': {
      if (D.empower) { h.bladeT = 3; h.bladePow = Math.max(h.bladePow || 0, D.empower); }
      if (D.blink) { // teletransporte: busca el punto libre más lejano en la línea
        for (let f = 1; f >= 0.1; f -= 0.1) { const bx = h.x + (x - h.x) * f, bz = h.z + (z - h.z) * f; if (!blocked(bx, bz, h.radius)) { emit('invis', { x: h.x, z: h.z, color: 0xfde047 }); h.x = bx; h.z = bz; break; } }
        emit('buff', { x: h.x, z: h.z, color: 0xfde047 }); break;
      }
      let tx = x, tz = z;
      if (target && !target.dead) { tx = target.x - ux * 1.2; tz = target.z - uz * 1.2; }
      h.dash = { tx, tz, speed: 26, D, M, dmg, R, tags, status, trail: M.trail, power };
      break;
    }
    case 'escudo': {
      const v = ((D.shield || 0) + (D.hpRatio || 0) * h.maxHp) * (1 + h.healPow) * power;
      const list = D.allies ? alliesNear(h.team, h.x, h.z, R) : [h];
      for (const a of list) giveShield(a, v, D.dur); emit('shield', { x: h.x, z: h.z, r: D.allies ? R : 1.5 });
      break;
    }
    case 'buff': { if (D.hpCost) h.hp = Math.max(1, h.hp - h.maxHp * D.hpCost); h.buffs.push({ stats: D.buff, t: D.dur }); emit('buff', { x: h.x, z: h.z, color: tagColor(tags) }); break; }
    case 'cura': {
      const v = ((D.heal || 0) + (D.ratio || 0) * h.dmg) * power;
      for (const a of alliesNear(h.team, h.x, h.z, R)) heal(a, v, h); emit('heal', { x: h.x, z: h.z, r: R });
      break;
    }
    case 'cadena': {
      let cur = target && !target.dead ? target : enemiesNear(h, x, z, 4).sort((a, b) => dist(a, { x, z }) - dist(b, { x, z }))[0];
      if (!cur) { const l = enemiesNear(h, h.x, h.z, D.range * M.rangeMul).sort((a, b) => dist(a, h) - dist(b, h)); cur = l[0]; }
      const hit = new Set(); let prev = h, jumps = (D.jumps || 3) + (M.bounce || 0);
      while (cur && jumps-- > 0) { hit.add(cur.id); damage(h, cur, dmg, { ability: true, tags, healPct: M.heal }); for (const s of status) applyStatus(h, cur, s[0], s[1], s[2] || 0, tags); emit('bolt', { x1: prev.x, z1: prev.z, x2: cur.x, z2: cur.z }); prev = cur; cur = enemiesNear(h, cur.x, cur.z, 6).filter(e => !hit.has(e.id)).sort((a, b) => dist(a, prev) - dist(b, prev))[0]; }
      break;
    }
    case 'muro': { // muro perpendicular a la dirección, centrado en el punto
      const half = (D.width || 6) * M.widthMul / 2, px = -uz, pz = ux;
      const w = { x1: x + px * half, z1: z + pz * half, x2: x - px * half, z2: z - pz * half, t: D.dur, team: h.team, tags };
      G.walls.push(w);
      for (const e of G.ents) if (!e.dead && e.team !== h.team && e.kind !== 'tower' && e.kind !== 'core' && segDist(e.x, e.z, w.x1, w.z1, w.x2, w.z2) < 2.2) { if (dmg) damage(h, e, dmg, { ability: true, tags }); for (const st of status) applyStatus(h, e, st[0], st[1], st[2] || 0, tags); }
      emit('wall', { ...w });
      break;
    }
    case 'global': { // golpea a todos los héroes rivales vivos del mapa
      for (const e of G.ents) if (e.kind === 'hero' && e.team !== h.team && !e.dead) { emit('warn', { x: e.x, z: e.z, r: 2.4, t: D.delay, team: h.team }); }
      G.delayed.push({ t: D.delay, f: () => { if (h.dead) return; for (const e of G.ents) if (e.kind === 'hero' && e.team !== h.team && !e.dead) { damage(h, e, dmg, { ability: true, tags }); for (const st of status) applyStatus(h, e, st[0], st[1], st[2] || 0, tags); emit('boom', { x: e.x, z: e.z, r: 2.4, color: tagColor(tags) }); emit('bolt', { x1: e.x, z1: e.z - 6, x2: e.x, z2: e.z }); } } });
      break;
    }
    case 'invocar': {
      const U = MINIONS[D.unit], st = effStats(h), mul = 1 + P.heroHpLvl * (h.level - 1) + (D.ratio || 0) * 0.5;
      for (let i = 0; i < (D.n || 1); i++) {
        const ax = x + (i - ((D.n || 1) - 1) / 2) * 1.2, az = z;
        add({ kind: 'minion', type: D.unit, summon: true, owner: h.id, follow: !!D.follow, life: D.dur, team: h.team, lane: null, path: [[ax, az]], wp: 0, x: ax, z: az, radius: U.radius, hp: U.hp * mul, maxHp: U.hp * mul, armor: U.armor, dmg: U.dmg + (D.ratio || 0) * st.dmg * 0.5, as: U.as, range: U.range, ms: U.ms, attackCd: 0, target: null, acq: 0, anim: 0, atkAnim: 0 });
      }
      emit('buff', { x, z, color: tagColor(tags) });
      break;
    }
    case 'intocable': { h.untargT = D.dur; h.untargetable = true; if (D.buff) h.buffs.push({ stats: D.buff, t: D.dur }); emit('invis', { x: h.x, z: h.z, color: 0xc4b5fd }); break; }
    case 'trampa': {
      G.zones.push({ owner: h.id, team: h.team, x, z, r: (D.radius || 1.2), t: D.dur, tick: 0, arm: 1, trap: true, boom: (D.explode || 2) * M.radiusMul, dmg, status, tags, ab: D.id });
      const mine = G.zones.filter(zz => zz.trap && zz.owner === h.id); if (mine.length > 6) G.zones.splice(G.zones.indexOf(mine[0]), 1);
      break;
    }
    case 'invis': {
      const list = D.allies ? alliesNear(h.team, h.x, h.z, R) : [h];
      for (const a of list) { a.invisT = Math.max(a.invisT, D.dur); if (D.buff) a.buffs.push({ stats: D.buff, t: D.dur }); }
      emit('invis', { x: h.x, z: h.z });
      break;
    }
  }
}
export const tagColor = (tags) => ({ fuego: 0xf97316, hielo: 0x7dd3fc, rayo: 0xfde047, sangre: 0xdc2626, guardia: 0xcbd5e1, viento: 0xbef264, sombra: 0xa78bfa, vida: 0x4ade80 }[tags && tags[0]] || 0xe5e7eb);

function shotsTick(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i], owner = G.byId.get(s.owner);
    if (s.homing) { // ataque básico a distancia
      const t = G.byId.get(s.homing); if (!t || t.dead) { G.shots.splice(i, 1); continue; }
      const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz), st = s.speed * dt;
      if (d <= st + t.radius * 0.5) { G.shots.splice(i, 1); if (owner && !owner.dead && owner.kind === 'hero') basicHit(owner, t, true); else damage(owner && !owner.dead ? owner : null, t, s.dmg, { basic: true, ranged: true }); continue; }
      s.x += dx / d * st; s.z += dz / d * st; s.vx = dx / d; s.vz = dz / d; continue;
    }
    const st = s.speed * dt; s.x += s.vx * st; s.z += s.vz * st; s.left -= st;
    if (s.trail && owner) { s.trailD = (s.trailD || 0) + st; if (s.trailD > 1.6) { s.trailD = 0; G.zones.push({ owner: owner.id, team: s.team, x: s.x, z: s.z, r: 1, t: 2, tick: 0, dmg: 14, status: [['quemar', 1.5, 6]], tags: ['fuego'], small: true }); } }
    let done = s.left <= 0 || Math.abs(s.x) > W || Math.abs(s.z) > H;
    if (!done && owner) {
      for (const e of enemiesNear(owner, s.x, s.z, s.width)) {
        if (s.hit.has(e.id)) continue; s.hit.add(e.id);
        damage(owner, e, s.dmg, { ability: true, tags: s.tags, healPct: s.healPct });
        for (const st2 of s.status) applyStatus(owner, e, st2[0], st2[1], st2[2] || 0, s.tags);
        if (s.pull && !e.dead && e.kind !== 'tower' && e.kind !== 'core' && !e.boss) { // gancho
          const dx = owner.x - e.x, dz = owner.z - e.z, l = Math.hypot(dx, dz) || 1, d = Math.max(0, l - 1.6);
          if (s.pull === 'target') { e.knock = { x: dx / l * d / 1.2, z: dz / l * d / 1.2, t: 0.3 }; e.dash = null; }
          else if (owner.kind === 'hero') owner.dash = { tx: e.x - dx / l * 1.3, tz: e.z - dz / l * 1.3, speed: 30, D: { kind: 'salto' }, M: { heal: 0 }, dmg: 0, R: 0, tags: [], status: [], power: 1 };
          emit('bolt', { x1: owner.x, z1: owner.z, x2: e.x, z2: e.z });
          s.pierce = false; done = true; break;
        }
        if (s.split) { for (let k = 0; k < s.split; k++) { const a = Math.atan2(s.vx, s.vz) + (k - (s.split - 1) / 2) * 0.5; G.shots.push({ ...s, x: e.x, z: e.z, vx: Math.sin(a), vz: Math.cos(a), left: 5, dmg: s.dmg * 0.35, split: 0, explode: 0, bounce: 0, returns: false, hit: new Set([e.id]), width: 0.4 }); } s.split = 0; }
        if (s.bounce > 0) { const n = enemiesNear(owner, e.x, e.z, 7).filter(o => !s.hit.has(o.id)).sort((a, b) => dist(a, e) - dist(b, e))[0]; if (n) { const dx = n.x - e.x, dz = n.z - e.z, l = Math.hypot(dx, dz) || 1; s.x = e.x; s.z = e.z; s.vx = dx / l; s.vz = dz / l; s.left = 8; s.bounce--; continue; } }
        if (!s.pierce) { done = true; break; }
      }
    }
    if (done) {
      if (s.explode && owner) { for (const e of enemiesNear(owner, s.x, s.z, s.explode)) { damage(owner, e, s.dmg * 0.6, { ability: true, tags: s.tags }); for (const st2 of s.status) applyStatus(owner, e, st2[0], st2[1], st2[2] || 0, s.tags); } emit('boom', { x: s.x, z: s.z, r: s.explode, color: tagColor(s.tags) }); }
      if (s.returns && owner && !s.back) { s.back = true; s.vx = -s.vx; s.vz = -s.vz; s.left = Math.hypot(owner.x - s.x, owner.z - s.z) + 1; s.hit = new Set(); s.explode = 0; continue; }
      G.shots.splice(i, 1);
    }
  }
}
function zonesTick(dt) {
  for (let i = G.zones.length - 1; i >= 0; i--) {
    const z = G.zones[i]; z.t -= dt; z.tick -= dt; const owner = G.byId.get(z.owner);
    if (z.t <= 0 || !owner) { G.zones.splice(i, 1); continue; }
    if (z.trap) { z.arm -= dt; if (z.arm > 0) continue;
      const vict = enemiesNear(owner, z.x, z.z, z.r).filter(e => e.kind === 'hero' || e.kind === 'minion');
      if (vict.length) { for (const e of enemiesNear(owner, z.x, z.z, z.boom)) { damage(owner, e, z.dmg, { ability: true, tags: z.tags }); for (const s of z.status) applyStatus(owner, e, s[0], s[1], s[2] || 0, z.tags); } emit('boom', { x: z.x, z: z.z, r: z.boom, color: tagColor(z.tags) }); G.zones.splice(i, 1); }
      continue; }
    if (z.pull) for (const e of enemiesNear(owner, z.x, z.z, z.r)) { const dx = z.x - e.x, dz = z.z - e.z, l = Math.hypot(dx, dz) || 1; if (!e.boss && e.kind !== 'tower' && e.kind !== 'core') { e.x += dx / l * 3 * dt; e.z += dz / l * 3 * dt; } }
    if (z.tick <= 0) { z.tick = 0.5; for (const e of enemiesNear(owner, z.x, z.z, z.r)) { damage(owner, e, z.dmg * 0.5, { ability: true, tags: z.tags }); for (const s of z.status) applyStatus(owner, e, s[0], s[1], s[2] || 0, z.tags); } }
  }
  for (let i = G.delayed.length - 1; i >= 0; i--) { const d = G.delayed[i]; d.t -= dt; if (d.t <= 0) { G.delayed.splice(i, 1); d.f(); } }
}

/* ---------------- Ataques básicos ---------------- */
function basicHit(h, t, ranged = false) {
  const st = effStats(h);
  h.atkCount++;
  const tags = [...new Set(st.onHit.map(o => STATUS[o[0]] && STATUS[o[0]].tag).filter(Boolean))];
  damage(h, t, st.dmg, { basic: true, crit: st.crit, ranged, tags });
  if (h.bladeT > 0 && !t.dead) { damage(h, t, st.dmg * h.bladePow, { ability: true, tags: [] }); h.bladeT = 0; h.bladePow = 0; emit('slash', { x: t.x, z: t.z, r: 1.2, color: 0xfde047 }); }
  if (t.dead) return;
  for (const o of st.onHit) if (rnd() < (o[3] ?? 1)) applyStatus(h, t, o[0], o[1], o[2] || 0, tags);
  for (const ev of h.fx.every) if (h.atkCount % ev.n === 0) {
    if (ev.bonus && !t.dead) damage(h, t, ev.bonus + st.dmg * (ev.ratio || 0), { ability: true, tags: [] });
    if (ev.status && !t.dead) applyStatus(h, t, ev.status[0], ev.status[1], ev.status[2] || 0, [STATUS[ev.status[0]].tag]);
    if (ev.chain) chain(h, t, ev.chain * (syn(h, 'rayo', 6) ? 2 : 1), ev.dmg + st.dmg * 0.3);
  }
  if (syn(h, 'rayo', 3) && h.atkCount % (syn(h, 'rayo', 9) ? 2 : 4) === 0) chain(h, t, syn(h, 'rayo', 6) ? 4 : 2, 30 + st.dmg * 0.3);
}
function chain(h, from, n, dmg) {
  const hit = new Set([from.id]); let prev = from;
  while (n-- > 0) { const c = enemiesNear(h, prev.x, prev.z, 6).filter(e => !hit.has(e.id)).sort((a, b) => dist(a, prev) - dist(b, prev))[0]; if (!c) break; hit.add(c.id); damage(h, c, dmg, { ability: true, tags: ['rayo'] }); applyStatus(h, c, 'electrizar', 3); emit('bolt', { x1: prev.x, z1: prev.z, x2: c.x, z2: c.z }); prev = c; }
}
function tryAttack(u, t, dt) {
  const range = (u.kind === 'hero' ? u.range : u.range) + t.radius + u.radius * 0.5;
  if (dist(u, t) > range) return false;
  u.face = Math.atan2(t.x - u.x, t.z - u.z);
  if (u.attackCd > 0) return true;
  if (u.kind === 'hero') {
    const st = effStats(u); u.attackCd = 1 / st.as; u.atkAnim = 1; u.invisT = 0;
    if (u.range > 3) G.shots.push({ owner: u.id, team: u.team, x: u.x, z: u.z, homing: t.id, speed: 26, dmg: st.dmg, basic: true, tags: [] });
    else basicHit(u, t);
  } else {
    u.attackCd = 1 / u.as; u.atkAnim = 1;
    if (u.range > 3) G.shots.push({ owner: u.id, team: u.team, x: u.x, z: u.z, homing: t.id, speed: 22, dmg: u.dmg });
    else damage(u, t, u.dmg, { basic: true });
  }
  return true;
}

/* ---------------- Movimiento ---------------- */
export function steer(u, tx, tz, dt, speed, stopR = 0.2) {
  let dx = tx - u.x, dz = tz - u.z; const d = Math.hypot(dx, dz);
  if (d <= stopR) { u.vx = 0; u.vz = 0; return true; }
  dx /= d; dz /= d;
  // esquivar obstáculos que quedan por delante
  let ax = 0, az = 0;
  for (const o of G.obstacles) {
    const ox = o.x - u.x, oz = o.z - u.z, proj = ox * dx + oz * dz;
    if (proj < -o.r || proj > Math.min(d, 7) + o.r) continue;
    const px = ox - dx * proj, pz = oz - dz * proj, perp = Math.hypot(px, pz), need = o.r + u.radius + 0.5;
    if (perp < need) { let nx = -px, nz = -pz; if (perp < 1e-3) { nx = -dz; nz = dx; } const l = Math.hypot(nx, nz) || 1, k = (need - perp) / need * 2; ax += nx / l * k; az += nz / l * k; }
  }
  dx += ax; dz += az; const l = Math.hypot(dx, dz) || 1;
  u.vx = dx / l * speed; u.vz = dz / l * speed;
  return false;
}
function physics(u, dt) {
  if (u.kind === 'tower' || u.kind === 'core') return;
  if (u.knock) { u.x += u.knock.x * dt * 4; u.z += u.knock.z * dt * 4; u.knock.t -= dt; if (u.knock.t <= 0) u.knock = null; }
  const stuck = u.statuses.aturdir || u.statuses.raiz;
  if (!stuck) { const nx = u.x + u.vx * dt, nz = u.z + u.vz * dt; if (!blocked(nx, u.z, u.radius)) u.x = nx; if (!blocked(u.x, nz, u.radius)) u.z = nz; }
  if (Math.hypot(u.vx, u.vz) > 0.2) { u.face = Math.atan2(u.vx, u.vz); u.anim = (u.anim || 0) + dt * 9; }
  // separación y estructuras
  near(u.x, u.z, 1.5, (o) => { if (o === u || o.kind === 'neutral' && u.kind !== 'neutral') return; const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz), m = u.radius + o.radius; if (d < m && d > 1e-3) { const k = (m - d) / d * (o.kind === 'tower' || o.kind === 'core' ? 1 : 0.35); const nx = u.x + dx * k, nz = u.z + dz * k; if (!blocked(nx, nz, u.radius)) { u.x = nx; u.z = nz; } } });
  u.x = clamp(u.x, -W + 0.6, W - 0.6); u.z = clamp(u.z, -H + 0.6, H - 0.6);
}

/* ---------------- Súbditos, torres y neutrales ---------------- */
function spawnWave() {
  G.waveN++;
  const sc = 1 + P.minionScale * G.time / 60 + (G.sudden ? 0.3 : 0);
  for (const t of [0, 1]) for (const lane of LANE_IDS) {
    const path = t ? LANES[lane].slice().reverse() : LANES[lane];
    const types = ['melee', 'melee', 'melee', 'ranged', 'ranged'];
    if (G.waveN % 3 === 0 || G.sudden) types.push('siege');
    const pm = G.teams[t].push > 0 ? 1 + P.colosoMinion : 1;
    types.forEach((ty, i) => { const D = MINIONS[ty]; add({ kind: 'minion', type: ty, team: t, lane, path, coloso: pm > 1, wp: 1, x: path[0][0] + (path[1][0] - path[0][0] > 0 ? -1 : 1) * i * 0.5, z: path[0][1] + (path[1][1] - path[0][1] > 0 ? -1 : 1) * i * 0.5 + rand(-0.4, 0.4), radius: D.radius, hp: D.hp * sc * pm, maxHp: D.hp * sc * pm, armor: D.armor, dmg: D.dmg * sc, as: D.as, range: D.range, ms: D.ms, attackCd: 0, target: null, acq: 0, anim: 0, atkAnim: 0 }); });
  }
}
function minionTick(m, dt) {
  m.attackCd -= dt; m.atkAnim = Math.max(0, m.atkAnim - dt * 4); m.vx = m.vz = 0;
  if (m.summon) { m.life -= dt; const o = G.byId.get(m.owner); if (m.life <= 0 || !o || o.dead && m.follow) { m.hp = 0; m.dead = true; G.byId.delete(m.id); const i = G.ents.indexOf(m); if (i >= 0) G.ents.splice(i, 1); emit('death', { x: m.x, z: m.z, team: m.team, kind: 'minion', id: m.id }); return; } }
  if (m.statuses.aturdir) return;
  if (m.statuses.miedo) { const src = G.byId.get(m.statuses.miedo.src); if (src) { const dx = m.x - src.x, dz = m.z - src.z, l = Math.hypot(dx, dz) || 1; steer(m, m.x + dx / l * 4, m.z + dz / l * 4, dt, m.ms * 0.8); } return; }
  if (m.statuses.provocar) { const src = G.byId.get(m.statuses.provocar.src); if (src && !src.dead) m.target = src; }
  if (m.summon && m.follow) { const o = G.byId.get(m.owner); if (o && dist(m, o) > 9) { m.target = null; steer(m, o.x, o.z, dt, m.ms * 1.3); return; } }
  m.acq -= dt;
  if (m.acq <= 0 || !m.target || m.target.dead || !targetable(m.target)) {
    m.acq = 0.4; let best = null, bd = 1e9;
    near(m.x, m.z, 7, (e) => { if (e.team === m.team || e.team === 2 || !targetable(e)) return; if ((e.kind === 'tower' || e.kind === 'core') && !structVulnerable(e)) return; let d = dist(m, e); if (e.kind === 'hero') d += (e.lastHeroAttack && G.time - e.lastHeroAttack < 2 ? -3 : 3); if (d < bd) { bd = d; best = e; } });
    m.target = best;
  }
  if (m.target) { if (!tryAttack(m, m.target, dt)) steer(m, m.target.x, m.target.z, dt, m.ms); return; }
  if (m.summon) { const o = G.byId.get(m.owner); if (m.follow && o && dist(m, o) > 2.5) steer(m, o.x, o.z, dt, m.ms); return; }
  const wp = m.path[Math.min(m.wp, m.path.length - 1)];
  if (steer(m, wp[0], wp[1], dt, m.ms, 1.5) && m.wp < m.path.length - 1) m.wp++;
}
function structureTick(s, dt) {
  s.cd -= dt; s.hitFlash = Math.max(0, s.hitFlash - dt * 4);
  if (s.cd > 0) return;
  const range = P.towerRange + (s.kind === 'core' ? 1 : 0);
  let tgt = s.target && !s.target.dead && targetable(s.target) && dist(s, s.target) <= range + s.target.radius ? s.target : null;
  // prioridad: héroe que ataca a un héroe aliado bajo la torre
  const diver = G.ents.find(e => e.kind === 'hero' && e.team !== s.team && !e.dead && targetable(e) && dist(e, s) <= range && e.lastHeroAttack && G.time - e.lastHeroAttack < 1.5);
  if (diver) tgt = diver;
  if (!tgt) { let bd = 1e9; near(s.x, s.z, range, (e) => { if (e.team === s.team || e.team === 2 || !targetable(e)) return; const d = dist(s, e) + (e.kind === 'hero' ? 6 : 0); if (d < bd) { bd = d; tgt = e; } }); }
  if (tgt !== s.target) s.heat = 0;
  s.target = tgt;
  if (!tgt) return;
  s.cd = 1.0; const dmg = P.towerDmg * (1 + G.time / 1200) * (tgt.kind === 'hero' ? 1 + s.heat * 0.2 : tgt.kind === 'minion' ? 1.6 : 1);
  if (tgt.kind === 'hero') s.heat = Math.min(4, s.heat + 1);
  G.shots.push({ owner: s.id, team: s.team, x: s.x, z: s.z, homing: tgt.id, speed: 22, dmg, tower: true });
}
function neutralTick(n, dt) {
  n.attackCd = (n.attackCd || 0) - dt; n.vx = n.vz = 0; n.atkAnim = Math.max(0, (n.atkAnim || 0) - dt * 3);
  if (n.statuses.aturdir || n.statuses.miedo) return;
  if (n.statuses.provocar) { const src = G.byId.get(n.statuses.provocar.src); if (src && !src.dead) n.target = src; }
  const home = { x: n.hx, z: n.hz };
  if (n.target && (n.target.dead || !targetable(n.target) || dist(n.target, home) > (n.boss || n.sierpe ? 13 : 9))) { n.target = null; }
  if (!n.target) { const recent = G.ents.filter(h => h.kind === 'hero' && !h.dead && n.hitBy[h.id] && G.time - n.hitBy[h.id] < 4 && dist(h, home) < 10).sort((a, b) => dist(a, n) - dist(b, n)); n.target = recent[0] || null; }
  if (!n.target) { if (dist(n, home) > 0.5) steer(n, home.x, home.z, dt, n.ms * 1.5); else n.hp = Math.min(n.maxHp, n.hp + n.maxHp * 0.05 * dt); return; }
  if (n.boss) { // golpe en área
    if (dist(n, n.target) <= n.range + n.target.radius + 1) { n.vx = n.vz = 0; if (n.attackCd <= 0) { n.attackCd = 1 / n.as; n.atkAnim = 1; for (const e of G.ents) if (e.kind !== 'tower' && e.kind !== 'core' && e.team !== 2 && !e.dead && dist(e, n) < 4.2) damage(n, e, n.dmg, {}); emit('boom', { x: n.x, z: n.z, r: 4.2, color: 0x78716c }); } }
    else steer(n, n.target.x, n.target.z, dt, n.ms);
    return;
  }
  if (!tryAttack(n, n.target, dt)) steer(n, n.target.x, n.target.z, dt, n.ms);
}
function altarsTick(dt) {
  for (const a of G.altars) {
    if (a.state === 'cooldown') { a.t -= dt; if (!a.warned && a.t <= P.objWarn) { a.warned = true; emit('soon', { what: 'altar', altar: a.i, x: a.x, z: a.z }); } if (a.t <= 0) { a.warned = false; a.tag = pick(Object.keys(TAGS)); spawnGuards(a); emit('altarBack', { altar: a.i }); } continue; }
    if (a.state !== 'open') continue;
    // capturar: un héroe solo (sin enemigos) 1,5 s parado al lado
    const hs = G.ents.filter(h => h.kind === 'hero' && !h.dead && dist(h, a) < 2.8);
    const teams = new Set(hs.map(h => h.team));
    if (hs.length && teams.size === 1) { const h = hs.sort((x, y) => dist(x, a) - dist(y, a))[0]; if (a.cap !== h.id) { a.cap = h.id; a.capT = 0; } a.capT += dt;
      if (a.capT >= 1.5) { queueChoice(h, 'altar', a.tag); G.stats.altarCaps[h.team]++; emit('altarTaken', { altar: a.i, hero: h.id, tag: a.tag }); a.state = 'cooldown'; a.t = P.altarRespawn; a.cap = null; a.capT = 0; } }
    else { a.cap = null; a.capT = 0; }
  }
}

/* ---------------- Héroes ---------------- */
function heroTick(h, dt) {
  if (h.dead) { h.respawnT -= dt; if (h.respawnT <= 0) { const F = FOUNTAIN[h.team]; Object.assign(h, { dead: false, x: F.x + (h.team ? -2 : 2), z: F.z + rand(-3, 3), hp: h.maxHp, order: { type: 'idle' } }); emit('respawn', { hero: h.id }); } return; }
  h.attackCd -= dt; h.atkAnim = Math.max(0, h.atkAnim - dt * 4); h.hitFlash = Math.max(0, h.hitFlash - dt * 5);
  h.invisT = Math.max(0, h.invisT - dt); h.aegisT = Math.max(0, h.aegisT - dt); h.echoT = Math.max(0, h.echoT - dt);
  if (h.untargT > 0) { h.untargT -= dt; if (h.untargT <= 0) h.untargetable = false; }
  if (h.bladeT > 0) h.bladeT -= dt;
  if (h.shieldT > 0) { h.shieldT -= dt; if (h.shieldT <= 0) h.shield = 0; }
  for (let i = h.buffs.length - 1; i >= 0; i--) { h.buffs[i].t -= dt; if (h.buffs[i].t <= 0) h.buffs.splice(i, 1); }
  for (const k in h.abil) { const a = h.abil[k]; if (a.charges < a.maxCharges) { a.cd -= dt; if (a.cd <= 0) { a.charges++; a.cd = a.charges < a.maxCharges ? (a.fullCd || a.def.cd) : 0; } } }
  // regeneración y fuente
  const st = effStats(h), ooc = G.time - h.lastCombat > 5;
  heal(h, st.regen * dt * (ooc ? h.fx.oocRegen : 1), h);
  if (h.fx.drain && ooc) h.hp = Math.max(1, h.hp - h.maxHp * h.fx.drain * dt);
  if (syn(h, 'vida', 3)) for (const a of alliesNear(h.team, h.x, h.z, 6)) if (a !== h) heal(a, 4 * dt, h);
  const F = FOUNTAIN[h.team]; if (dist(h, F) < 7) { heal(h, h.maxHp * 0.1 * dt); }
  const EF = FOUNTAIN[1 - h.team]; if (dist(h, EF) < 9) damage(null, h, 400 * dt, { force: true });
  h.gold += P.goldPassive * dt;
  // salto en curso
  if (h.dash) {
    const d = h.dash, dx = d.tx - h.x, dz = d.tz - h.z, l = Math.hypot(dx, dz), stp = d.speed * dt;
    if (d.trail) { d.td = (d.td || 0) + stp; if (d.td > 1.4) { d.td = 0; G.zones.push({ owner: h.id, team: h.team, x: h.x, z: h.z, r: 1, t: 2, tick: 0, dmg: 14, status: [['quemar', 1.5, 6]], tags: ['fuego'], small: true }); } }
    if (l <= stp || blocked(h.x + dx / l * stp, h.z + dz / l * stp, h.radius)) {
      if (l <= stp) { h.x = d.tx; h.z = d.tz; }
      h.dash = null;
      if (d.R > 0) { for (const e of enemiesNear(h, h.x, h.z, d.R)) { let dm = d.dmg; if (d.D.execute && e.hp / e.maxHp < d.D.execute && !e.boss) dm = e.hp + 1; damage(h, e, dm, { ability: true, tags: d.tags, healPct: d.M.heal }); for (const s of d.status) applyStatus(h, e, s[0], s[1], s[2] || 0, d.tags); } emit('boom', { x: h.x, z: h.z, r: d.R, color: tagColor(d.tags) }); }
      if (d.M.explode) { for (const e of enemiesNear(h, h.x, h.z, d.M.explode)) damage(h, e, d.dmg * 0.4, { ability: true, tags: d.tags }); }
    } else { h.x += dx / l * stp; h.z += dz / l * stp; h.face = Math.atan2(dx, dz); }
    h.vx = h.vz = 0; return;
  }
  if (h.statuses.aturdir) { h.vx = h.vz = 0; return; }
  if (h.statuses.miedo || h.statuses.provocar) { const src = G.byId.get((h.statuses.miedo || h.statuses.provocar).src); h.vx = h.vz = 0;
    if (src && !src.dead) { if (h.statuses.miedo) { const dx = h.x - src.x, dz = h.z - src.z, l = Math.hypot(dx, dz) || 1; steer(h, h.x + dx / l * 5, h.z + dz / l * 5, dt, st.ms * 0.8); } else if (!tryAttack(h, src, dt)) steer(h, src.x, src.z, dt, st.ms); }
    return; }
  // órdenes (jugador o bot)
  const o = h.order;
  h.vx = h.vz = 0;
  if (o.type === 'move') { if (steer(h, o.x, o.z, dt, st.ms, 0.3)) h.order = { type: 'idle' }; }
  else if (o.type === 'attack') {
    const t = o.target;
    if (!t || t.dead || !targetable(t) || ((t.kind === 'tower' || t.kind === 'core') && !structVulnerable(t))) h.order = { type: 'idle' };
    else if (!tryAttack(h, t, dt)) steer(h, t.x, t.z, dt, st.ms);
  } else if (o.type === 'amove') {
    const t = autoTarget(h, h.range + 4);
    if (t) { if (!tryAttack(h, t, dt)) steer(h, t.x, t.z, dt, st.ms); }
    else if (steer(h, o.x, o.z, dt, st.ms, 0.5)) h.order = { type: 'idle' };
  } else if (o.type === 'joy') { // joystick (celular)
    const sp = st.ms * Math.min(1, Math.hypot(o.x, o.z)); h.vx = o.x / (Math.hypot(o.x, o.z) || 1) * sp; h.vz = o.z / (Math.hypot(o.x, o.z) || 1) * sp;
  } else if (o.type === 'idle' && h.isPlayer && h.autoAttack !== false) {
    const t = autoTarget(h, h.range + 0.3); if (t) tryAttack(h, t, dt);
  }
}
export function autoTarget(h, r) {
  let best = null, bd = 1e9;
  near(h.x, h.z, r + 2, (e) => { if (e.team === h.team || !targetable(e)) return; if ((e.kind === 'tower' || e.kind === 'core') && !structVulnerable(e)) return; const d = dist(h, e) - e.radius + (e.kind === 'hero' ? -0.5 : 0); if (d < bd && d <= r) { bd = d; best = e; } });
  return best;
}
function statusTick(e, dt) {
  for (const id in e.statuses) {
    const s = e.statuses[id]; s.t -= dt;
    if (id === 'quemar' || id === 'sangrar') { const src = G.byId.get(s.src); const mult = id === 'sangrar' && Math.hypot(e.vx, e.vz) > 0.3 ? 1.5 : 1; const d = damage(src || null, e, s.power * mult * dt, { dot: true, force: true }); if (src && src.fx && src.fx.burnHeal && id === 'quemar') heal(src, d * src.fx.burnHeal, src);
      if (id === 'quemar' && src && src.kind === 'hero' && syn(src, 'fuego', 3) && rnd() < dt * 0.4) { const n = enemiesNear(src, e.x, e.z, 2.5).find(o => o !== e && !o.statuses.quemar); if (n) applyStatus(src, n, 'quemar', 2, s.power); } }
    if (e.dead) return;
    if (s.t <= 0) delete e.statuses[id];
  }
}

/* ---------------- Paso de simulación ---------------- */
export const heroes = () => G.ents.filter(e => e.kind === 'hero');
export function step(dt) {
  if (G.over) return;
  G.time += dt;
  if (!G.sudden && G.time >= P.suddenDeath) { G.sudden = true; emit('sudden', {}); }
  G.waveT -= dt; if (G.waveT <= 0) { G.waveT = P.waveEvery; spawnWave(); }
  for (const T of G.teams) if (T.push > 0) { T.push -= dt; if (T.push <= 0) { T.push = 0; emit('pushEnd', { team: T.team }); } }
  // avisos: 15 s antes de que aparezcan
  if (!G.boss && !G.warned.boss && Math.max(G.bossT, P.bossAt - G.time) <= P.objWarn) { G.warned.boss = true; emit('soon', { what: 'boss', x: PITS.coloso.x, z: PITS.coloso.z }); }
  if (!G.sierpe && !G.warned.sierpe && Math.max(G.sierpeT, P.sierpeAt - G.time) <= P.objWarn) { G.warned.sierpe = true; emit('soon', { what: 'sierpe', x: PITS.sierpe.x, z: PITS.sierpe.z }); }
  G.bossT -= dt; if (!G.boss && G.bossT <= 0 && G.time >= P.bossAt) spawnBoss();
  G.sierpeT -= dt; if (!G.sierpe && G.sierpeT <= 0 && G.time >= P.sierpeAt) spawnSierpe();
  for (let i = G.walls.length - 1; i >= 0; i--) { G.walls[i].t -= dt; if (G.walls[i].t <= 0) G.walls.splice(i, 1); }
  hashBuild();
  const list = G.ents.slice();
  for (const e of list) { if (e.dead && e.kind !== 'hero') continue; if (e.kind !== 'hero' || !e.dead) statusTick(e, dt); }
  for (const e of list) {
    if (e.dead && e.kind !== 'hero') continue;
    if (e.kind === 'hero') heroTick(e, dt);
    else if (e.kind === 'minion') minionTick(e, dt);
    else if (e.kind === 'tower' || e.kind === 'core') structureTick(e, dt);
    else if (e.kind === 'neutral') neutralTick(e, dt);
    e.hitFlash = Math.max(0, (e.hitFlash || 0) - dt * 5);
  }
  for (const e of G.ents) if (!e.dead) physics(e, dt);
  shotsTick(dt); zonesTick(dt); altarsTick(dt);
  if (G.time - (G.stats.lastT || 0) >= 15) { G.stats.lastT = G.time; G.stats.samples.push({ t: Math.round(G.time), kills: G.teams.map(t => t.kills), towers: G.teams.map(t => t.towers), levels: [0, 1].map(t => heroes().filter(h => h.team === t).reduce((a, h) => a + h.level, 0)), gold: [0, 1].map(t => Math.round(heroes().filter(h => h.team === t).reduce((a, h) => a + h.gold, 0))) }); }
}
// órdenes del jugador
export function orderMove(h, x, z) { h.order = { type: 'move', x, z }; }
export function orderAttack(h, t) { h.order = { type: 'attack', target: t }; }
export function orderAMove(h, x, z) { h.order = { type: 'amove', x, z }; }
export function orderStop(h) { h.order = { type: 'idle' }; }
// bots: resolver elecciones al instante
let aiResolve = (h) => { while (h.pending.length) { currentChoice(h); choose(h, 0); } };
export function setAIResolver(f) { aiResolve = f; }
