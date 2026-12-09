// Arena de Cartas · bots (aliados y rivales). Usan las mismas reglas que el jugador.
import { P, ARCHETYPES, LANES, LANE_IDS, PITS } from './data.js';
import { CARD } from './cards.js';
import { G, dist, cast, abilReady, orderMove, orderAttack, orderAMove, effStats, structVulnerable, buyOffer, offerCostOf, FOUNTAIN, currentChoice, choose, setAIResolver, heroes, rand, autoTarget, freeSlots } from './sim.js';

const RVAL = { comun: 1, rara: 2, epica: 3, legendaria: 6, maldita: 1.5, definitiva: 3 };
// Elegir carta según personalidad, arquetipo y lo que ya tiene
export function scoreCard(h, id) {
  const c = CARD[id], pref = h.form ? CARD[h.form].tags : ARCHETYPES[h.arch].pref, tn = h.tagN || {};
  let s = RVAL[c.rarity] || 1;
  if (c.evolution) s += 12;
  for (const t of c.tags) { if (pref.includes(t)) s += 1.5; s += Math.min(tn[t] || 0, 6) * (h.personality === 'coleccionista' ? 0.9 : 0.45); if ([2, 5, 8].includes(tn[t] || 0)) s += 2; }
  if (!c.tags.length && !c.fx.grant && c.rarity !== 'legendaria') s += 1.6; // comodines sin etiqueta
  if (c.rarity === 'maldita') s += h.personality === 'loco' ? 4 : h.personality === 'agresivo' ? 1 : -1.5;
  if (c.fx.grant && c.rarity !== 'definitiva') s += h.arch === 'creado' && freeSlots(h) > 0 ? 5 : 1.2;
  if (c.team) s += h.arch === 'guardian' ? 2 : 0.3;
  if (c.fx.goldMul || c.fx.xpMul) s += G.time < 300 ? 0.8 : c.fx.stats ? 0 : -1; // oro y experiencia valen menos tarde, salvo que la carta dé algo más
  return s + Math.random() * 0.8;
}
setAIResolver((h) => {
  while (h.pending.length) {
    const e = currentChoice(h); if (!e.options || !e.options.length) { h.pending.shift(); continue; }
    let bi = 0, bs = -1e9; e.options.forEach((id, i) => { const s = scoreCard(h, id); if (s > bs) { bs = s; bi = i; } });
    choose(h, bi);
  }
});

const THINK = 0.2;
function laneFront(h, lane) {
  // el súbdito propio más avanzado del carril (según su recorrido)
  let best = null, bp = -1e9;
  for (const m of G.ents) if (m.kind === 'minion' && !m.summon && m.team === h.team && m.lane === lane && !m.dead) { const wp = m.path[Math.min(m.wp, m.path.length - 1)], p = m.wp * 1000 - Math.hypot(wp[0] - m.x, wp[1] - m.z); if (p > bp) { bp = p; best = m; } }
  const path = h.team ? LANES[lane].slice().reverse() : LANES[lane];
  if (best) { const wp = best.path[Math.max(0, best.wp - 1)], dx = wp[0] - best.x, dz = wp[1] - best.z, l = Math.hypot(dx, dz) || 1; return { x: best.x + dx / l * 3, z: best.z + dz / l * 3, minion: best }; }
  const tws = G.ents.filter(t => t.kind === 'tower' && t.team === h.team && t.lane === lane).sort((a, b) => a.tier - b.tier);
  if (tws[0]) { const tw = tws[0]; return { x: tw.x + (FOUNTAIN[h.team].x - tw.x) * 0.06, z: tw.z + (FOUNTAIN[h.team].z - tw.z) * 0.06 }; }
  return { x: path[1][0], z: path[1][1] };
}
const power = (list) => list.reduce((a, h) => a + h.hp * effStats(h).dmg * (h.level + 3), 0);
function underEnemyTower(h, x, z) { for (const t of G.ents) if ((t.kind === 'tower' || t.kind === 'core') && t.team !== h.team && Math.hypot(t.x - x, t.z - z) < P.towerRange + 1.5) return t; return null; }

export const AIK = { engage: 0.55, engageW: 0.6, retreat: 0.65, regroup: 0.55, focus: 0.2, peel: 0.3, inertia: 0.08, groupAt: 1e9 }; // groupAt: caminar todos juntos desde ese segundo (probado: no mejoró, apagado) // ajustes de los bots
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
// a quién pegarle: el que se puede matar, el que más daño hace, el que ya están golpeando mis aliados
// y el que está atacando a un aliado herido (proteger); lejos o bajo torre rival resta
function pickTarget(h, foes, allies) {
  const maxDmg = Math.max(...foes.map(f => effStats(f).dmg), 1);
  let best = null, bs = -1e9;
  for (const f of foes) {
    const hpf = f.hp / f.maxHp, focus = allies.filter(a => a !== h && a.ai && a.ai.target === f.id).length / Math.max(1, allies.length - 1);
    const victim = f.order && f.order.type === 'attack' && f.order.target, peel = victim && victim.team === h.team && victim.kind === 'hero' && victim.hp / victim.maxHp < 0.45 ? 1 : 0;
    const tw = underEnemyTower(h, f.x, f.z), towerBad = tw && hpf > 0.25 && !G.ents.some(m => m.kind === 'minion' && m.team === h.team && dist(m, tw) < P.towerRange) ? 1 : 0;
    const s = 0.35 * (1 - hpf) + 0.25 * (f.hp < h.dmg * 4 + 80 ? 1 : 0) + 0.15 * effStats(f).dmg / maxDmg + AIK.focus * focus + AIK.peel * peel
      - 0.25 * clamp01(dist(f, h) / 12) - 0.4 * towerBad + (h.ai.target === f.id ? 0.1 : 0);
    if (s > bs) { bs = s; best = f; }
  }
  return best;
}
// escudos y curas para aliados en apuros
function supportAllies(h, allies) {
  for (const k of ['W', 'E', 'R', 'Q']) {
    if (!abilReady(h, k)) continue; const D = h.abil[k].def;
    if (!(D.kind === 'escudo' && D.allies) && D.kind !== 'cura') continue;
    const r = D.radius || 6, hurt = allies.filter(a => a !== h && dist(a, h) < r && a.hp / a.maxHp < 0.5 && a.lastCombat > G.time - 2);
    if (hurt.length >= (D.ult ? 2 : 1)) { cast(h, k, h.x, h.z); return true; }
  }
  return false;
}
// escapar: muro entre vos y el que te persigue, trampa a tus pies, salto hacia la base
function retreatTricks(h, foes) {
  const chaser = foes.filter(f => dist(f, h) < 7).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (!chaser) return;
  for (const k of ['W', 'E', 'Q', 'R']) {
    if (!abilReady(h, k)) continue; const D = h.abil[k].def, F = FOUNTAIN[h.team];
    if (D.kind === 'muro' && !D.ult) { cast(h, k, (h.x + chaser.x) / 2, (h.z + chaser.z) / 2); return; }
    if (D.kind === 'trampa') { cast(h, k, h.x, h.z); return; }
    if (D.kind === 'salto' && !D.ult) { cast(h, k, h.x + (F.x - h.x) * 0.3, h.z + (F.z - h.z) * 0.3); return; }
    if ((D.kind === 'escudo' || D.kind === 'invis' || D.kind === 'intocable') && !D.ult) { cast(h, k, h.x, h.z); return; }
    if (D.status && D.status.some(st => ['aturdir', 'raiz', 'frio', 'congelar', 'miedo'].includes(st[0])) && dist(chaser, h) < (D.range || 4)) { cast(h, k, chaser.x, chaser.z, chaser); return; }
  }
}

function useAbilities(h, t, poke = false) {
  const order = ['R', 'Q', 'W', 'E'];
  for (const k of order) {
    if (!abilReady(h, k)) continue;
    const D = h.abil[k].def, range = (D.range || 4) * h.abil[k].m.rangeMul, d = dist(h, t), hpf = h.hp / h.maxHp;
    if (D.kind === 'escudo' || D.kind === 'buff') { if (h.lastCombat > G.time - 2 && (hpf < 0.75 || D.kind === 'buff')) { cast(h, k, h.x, h.z); return; } continue; }
    if (D.kind === 'cura') { const hurt = heroes().filter(a => a.team === h.team && !a.dead && dist(a, h) < (D.radius || 6) && a.hp / a.maxHp < 0.6).length; if (hurt) { cast(h, k, h.x, h.z); return; } continue; }
    if (D.kind === 'invis') { if (hpf < 0.35 || D.ult) { cast(h, k, h.x, h.z); return; } continue; }
    if (D.kind === 'intocable') { if (hpf < 0.4 && h.lastCombat > G.time - 1.5) { cast(h, k, h.x, h.z); return; } continue; }
    if (D.kind === 'global') { const low = heroes().filter(e => e.team !== h.team && !e.dead && e.hp / e.maxHp < 0.35).length; if (low >= 1) { cast(h, k, h.x, h.z); return; } continue; }
    if (D.kind === 'invocar') { if (d < 9) { cast(h, k, h.x + (t.x - h.x) * 0.3, h.z + (t.z - h.z) * 0.3); return; } continue; }
    if (D.kind === 'trampa') { if (d < range + 2) { cast(h, k, t.x, t.z); return; } continue; }
    if (D.kind === 'muro') { if (d < range && t.kind === 'hero') { cast(h, k, t.x + t.vx * 0.4, t.z + t.vz * 0.4); return; } continue; }
    if (D.kind === 'salto' && !D.dmg && !D.ult) { if (d > h.range + 2 && d < range + 2) { cast(h, k, t.x, t.z); return; } continue; }
    if (D.ult && t.kind === 'hero' && t.hp / t.maxHp > 0.85 && d > 6) continue; // la definitiva para peleas de verdad
    if (poke && (D.ult || D.kind === 'salto' || D.pull)) continue; // reagrupando: solo hostigar de lejos
    if (D.pull && t.kind === 'hero' && heroes().filter(e => e.team !== h.team && !e.dead && dist(e, t) < 7).length > heroes().filter(a => a.team === h.team && !a.dead && dist(a, h) < 9).length) continue; // no traer a uno que viene con su equipo
    const reach = D.self ? (D.radius || 4) : range + (D.radius || 0);
    if (d <= reach) {
      const err = (1 - P.aiAim) * 2.5, lead = D.kind === 'proyectil' ? d / (D.speed || 20) : (D.delay || 0);
      cast(h, k, t.x + t.vx * lead + rand(-err, err), t.z + t.vz * lead + rand(-err, err), t);
      return;
    }
  }
}

// carril del grupo: el que tiene la torre rival más débil (se recalcula cada 30 s)
const TL = [{ t: -1, lane: 'mid' }, { t: -1, lane: 'mid' }];
function teamLane(team) {
  const T = TL[team]; if (G.time >= T.t && G.time - T.t < 30 && T.t >= 0) return T.lane;
  let best = 'mid', bs = 1e9;
  for (const l of LANE_IDS) { const tw = G.ents.filter(t => t.kind === 'tower' && t.team !== team && t.lane === l && !t.dead).sort((a, b) => a.tier - b.tier)[0]; const s = tw ? tw.tier * 1000 + tw.hp : 0; if (s < bs) { bs = s; best = l; } }
  T.t = G.time; T.lane = best; return best;
}

export function aiTick(h, dt) {
  if (h.isPlayer || h.dead || G.over) return;
  h.ai = h.ai || { t: Math.random() * THINK, mode: 'carril' };
  const A = h.ai; A.t -= dt; if (A.t > 0) return; A.t = THINK;
  const hpf = h.hp / h.maxHp, F = FOUNTAIN[h.team];
  const thr = { cauto: 0.42, agresivo: 0.2, loco: 0.18 }[h.personality] ?? 0.3;
  const allies = heroes().filter(a => a.team === h.team && !a.dead && dist(a, h) < 13);
  const foes = heroes().filter(e => e.team !== h.team && !e.dead && e.invisT <= 0 && dist(e, h) < 12);
  // 1) Volver a la fuente
  if (A.mode === 'retirada') {
    if (dist(h, F) < 6) { buyOffer(h) || (h.gold >= offerCostOf(h) + 150 && buyOffer(h)); if (hpf > 0.92) A.mode = 'carril'; else { orderMove(h, F.x, F.z); return; } }
    else { const e = foes.find(f => dist(f, h) < 4 && f.hp / f.maxHp < 0.15); if (e) { orderAttack(h, e); return; } orderMove(h, F.x, F.z); if (foes.length) for (const k of ['W', 'E', 'Q']) if (abilReady(h, k) && h.abil[k].def.kind === 'salto') { cast(h, k, F.x, F.z); break; } else if (abilReady(h, k) && (h.abil[k].def.kind === 'escudo' || h.abil[k].def.kind === 'invis')) { cast(h, k, h.x, h.z); break; } return; }
  }
  // ofrenda si está en la base con mucho oro
  if (dist(h, F) < 8 && h.gold >= offerCostOf(h) + 200) buyOffer(h);
  // 2) Pelea en equipo: cada opción tiene un puntaje de 0 a 1 y gana la más alta (con un poco de inercia para no dudar)
  if (foes.length || hpf < thr) {
    const pers = h.personality === 'agresivo' ? 1.3 : h.personality === 'cauto' ? 0.8 : 1;
    const mine = power(allies.length ? allies : [h]) * P.aiAggro * pers, theirs = power(foes) || 1, ratio = mine / theirs;
    const coming = heroes().filter(a => a.team === h.team && !a.dead && a !== h && dist(a, h) >= 13 && dist(a, h) < 24);
    const sc = {
      retirada: Math.max(hpf < thr ? 1 : 0, clamp01((AIK.retreat - ratio) / 0.35), foes.length > allies.length + 1 && hpf < 0.55 ? 0.8 : 0),
      pelea: foes.length ? clamp01((ratio - AIK.engage) / AIK.engageW) * clamp01((hpf - thr) / 0.25) : 0,
      reagrupar: foes.length && coming.length && ratio < 1.1 && ratio > 0.45 ? AIK.regroup : 0,
    };
    // un rival casi muerto al alcance vale la pena aunque estemos parejos
    const kill = foes.find(f => f.hp < h.dmg * 3 + 60 && dist(f, h) < h.range + 3);
    if (kill) sc.pelea = Math.max(sc.pelea, 0.75);
    if (sc[A.fight]) sc[A.fight] += AIK.inertia; // inercia
    const pick = Object.keys(sc).sort((x, y) => sc[y] - sc[x])[0];
    if (sc[pick] > 0.3) {
      A.fight = pick;
      if (pick === 'retirada') { A.mode = 'retirada'; retreatTricks(h, foes); orderMove(h, F.x, F.z); return; }
      if (pick === 'reagrupar') { A.mode = 'reagrupar'; const c = coming.sort((x, y) => dist(x, h) - dist(y, h))[0]; useAbilities(h, foes[0], true); orderMove(h, h.x + (c.x - h.x) * 0.6, h.z + (c.z - h.z) * 0.6); return; }
      const t = pickTarget(h, foes, allies);
      if (t) { A.mode = 'pelea'; A.target = t.id; supportAllies(h, allies) || useAbilities(h, t); orderAttack(h, t); return; }
    } else A.fight = null;
  }
  // 3) Objetivos neutrales: la Sierpe y el Coloso
  for (const obj of [G.sierpe, G.boss]) if (obj && !obj.dead) {
    const myAlive = heroes().filter(a => a.team === h.team && !a.dead).length, theirAlive = heroes().filter(a => a.team !== h.team && !a.dead).length;
    const goers = heroes().filter(a => a.team === h.team && !a.dead && !a.isPlayer).sort((a, b) => dist(a, obj) - dist(b, obj)).slice(0, obj.boss ? 3 : 2);
    const enemyBaseOpen = G.ents.some(t => (t.kind === 'tower' && t.tier >= 3 || t.kind === 'core') && t.team !== h.team && structVulnerable(t));
    const avgLvl = heroes().filter(a => a.team === h.team).reduce((s, a) => s + a.level, 0) / 5;
    const ready = obj.boss ? (myAlive > theirAlive || myAlive >= 4 && avgLvl >= 7) : (myAlive > theirAlive || myAlive >= 4 || h.role === 'jungla');
    if ((obj.boss || !enemyBaseOpen) && myAlive >= theirAlive && goers.includes(h) && ready) { A.mode = obj.boss ? 'coloso' : 'sierpe'; useAbilities(h, obj); orderAttack(h, obj); return; }
  }
  // 3a) Aviso: el objetivo aparece pronto, los más cercanos se acomodan en el foso
  for (const [what, pit] of [['sierpe', PITS.sierpe], ['boss', PITS.coloso]]) {
    const alive = what === 'boss' ? G.boss : G.sierpe, T = what === 'boss' ? Math.max(G.bossT, P.bossAt - G.time) : Math.max(G.sierpeT, P.sierpeAt - G.time);
    if (alive || T > P.objWarn || hpf < 0.5) continue;
    const goers = heroes().filter(a => a.team === h.team && !a.dead && !a.isPlayer).sort((a, b) => dist(a, pit) - dist(b, pit)).slice(0, what === 'boss' ? 3 : 2);
    if (goers.includes(h) && dist(h, pit) > 6) { A.mode = 'esperar ' + (what === 'boss' ? 'coloso' : 'sierpe'); orderMove(h, pit.x + (FOUNTAIN[h.team].x - pit.x) * 0.12, pit.z + (FOUNTAIN[h.team].z - pit.z) * 0.12); return; }
  }
  // 3c) Empujón del Coloso: aprovecharlo para tirar torres
  if (G.teams[h.team].push > 0 && hpf > 0.4) {
    const tgt = G.ents.filter(t => (t.kind === 'tower' || t.kind === 'core') && t.team !== h.team && !t.dead && structVulnerable(t)).sort((a, b) => dist(a, h) - dist(b, h))[0];
    if (tgt) { A.mode = 'empujón'; const mins = G.ents.some(m => m.kind === 'minion' && m.team === h.team && dist(m, tgt) < P.towerRange + 1);
      if (mins) { orderAttack(h, tgt); return; } }
  }
  if (false) {
    const myAlive = heroes().filter(a => a.team === h.team && !a.dead).length, theirAlive = heroes().filter(a => a.team !== h.team && !a.dead).length;
    const goers = heroes().filter(a => a.team === h.team && !a.dead && !a.isPlayer).sort((a, b) => dist(a, G.boss) - dist(b, G.boss)).slice(0, 3);
    if (myAlive >= theirAlive && goers.includes(h) && (h.role === 'jungla' || myAlive > theirAlive || G.time > P.bossAt + 120)) { A.mode = 'coloso'; useAbilities(h, G.boss); orderAttack(h, G.boss); return; }
  }
  // 3b) Asedio: si la base rival está abierta y no estamos en desventaja, vamos todos a cerrarla
  { const myAlive = heroes().filter(a => a.team === h.team && !a.dead).length, theirAlive = heroes().filter(a => a.team !== h.team && !a.dead).length;
    const tgt = G.ents.filter(t => (t.kind === 'tower' && t.tier >= 3 || t.kind === 'core') && t.team !== h.team && structVulnerable(t)).sort((a, b) => (a.kind === 'core' ? -100 : 0) + dist(a, h) - ((b.kind === 'core' ? -100 : 0) + dist(b, h)))[0];
    if (tgt && myAlive >= theirAlive && hpf > 0.45) {
      const mins = G.ents.some(m => m.kind === 'minion' && m.team === h.team && dist(m, tgt) < P.towerRange + 2);
      const defenders = heroes().filter(e => e.team !== h.team && !e.dead && dist(e, tgt) < 14).length;
      A.mode = 'asedio';
      if (mins || myAlive - defenders >= 3 || G.sudden) { orderAttack(h, tgt); return; }
      orderMove(h, tgt.x + (FOUNTAIN[h.team].x - tgt.x) * 0.15, tgt.z + (FOUNTAIN[h.team].z - tgt.z) * 0.15); return;
    } }
  // 4) Jungla: altares
  if (h.role === 'jungla') {
    const alt = G.altars.filter(a => a.state !== 'cooldown' || a.t <= P.objWarn * 0.6).sort((a, b) => dist(a, h) - dist(b, h))[0];
    if (alt) {
      A.mode = 'altar';
      const guard = alt.guards.map(id => G.byId.get(id)).find(g => g && !g.dead);
      if (guard) { if (h.level >= 2 || hpf > 0.8) { useAbilities(h, guard); orderAttack(h, guard); return; } }
      else if (alt.state === 'open' || alt.state === 'cooldown') { orderMove(h, alt.x, alt.z); return; }
    }
  }
  // 5) Carril: farmear detrás de los súbditos, empujar torres. Desde la mitad de la partida, el equipo camina junto al mismo carril
  let lane = h.role === 'jungla' ? LANE_IDS[h.level % 3] : h.role === 'libre' ? 'mid' : h.role;
  if (G.time >= AIK.groupAt) lane = teamLane(h.team);
  const fr = laneFront(h, lane);
  A.mode = 'carril';
  const targets = G.ents.filter(m => m.kind === 'minion' && m.team !== h.team && !m.dead && dist(m, h) < h.range + 6);
  if (targets.length) {
    const t = targets.sort((a, b) => a.hp - b.hp)[0];
    const tw = underEnemyTower(h, t.x, t.z);
    if (!tw || G.ents.some(m => m.kind === 'minion' && m.team === h.team && dist(m, tw) < P.towerRange)) { orderAttack(h, t); if (targets.length >= 3 && Math.random() < 0.15) useAbilities(h, t); return; }
  }
  // torre enemiga con súbditos propios cerca
  const tw = G.ents.find(t => (t.kind === 'tower' || t.kind === 'core') && t.team !== h.team && structVulnerable(t) && dist(t, h) < 14 && G.ents.some(m => m.kind === 'minion' && m.team === h.team && dist(m, t) < P.towerRange));
  if (tw && !foes.length) { orderAttack(h, tw); return; }
  for (const k of ['Q', 'W', 'E']) if (abilReady(h, k) && h.abil[k].def.kind === 'trampa' && h.abil[k].charges >= h.abil[k].maxCharges && Math.random() < 0.2) { cast(h, k, fr.x + rand(-4, 4), fr.z + rand(-4, 4)); break; }
  orderMove(h, fr.x + rand(-1.5, 1.5), fr.z + rand(-1.5, 1.5));
}
