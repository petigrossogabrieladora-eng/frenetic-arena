// Arena de Cartas · LABORATORIO (F2): números en vivo, trucos, telemetría y simulación bot contra bot
import { P, TAGS, ARCHETYPES } from './data.js';
import { CARDS, CARD, EVOLUTIONS } from './cards.js';
import { G, newGame, step, heroes, addCard, giveXp, xpNeed, queueChoice, damage } from './sim.js';
import { aiTick } from './ai.js';

const STORE = 'arenaCartas.lab';
const $ = (id) => document.getElementById(id);
const clone = (o) => JSON.parse(JSON.stringify(o));
const DEF = clone(P);
const FIELDS = {
  ritmo: [['Velocidad del juego ×', 'gameSpeed', 0.25, 4, 0.25], ['Seg. entre oleadas', 'waveEvery', 10, 60, 1], ['Súbditos: +% por minuto', 'minionScale', 0, 0.2, 0.005], ['Muerte súbita (seg.)', 'suddenDeath', 120, 1800, 30], ['Sierpe aparece (seg.)', 'sierpeAt', 30, 900, 15], ['Sierpe reaparece (seg.)', 'sierpeRespawn', 30, 600, 15], ['Coloso aparece (seg.)', 'bossAt', 30, 900, 15], ['Coloso reaparece (seg.)', 'bossRespawn', 30, 600, 15], ['Altares reaparecen (seg.)', 'altarRespawn', 20, 400, 10], ['Aviso de objetivos (seg.)', 'objWarn', 0, 60, 5], ['Coloso: empujón (seg.)', 'colosoPush', 0, 240, 10], ['Empujón: súbditos +%', 'colosoMinion', 0, 1, 0.05], ['Empujón: daño a torres +%', 'colosoStruct', 0, 1, 0.05], ['Sierpe: daño +% por bendición', 'sierpeDmg', 0, 0.15, 0.01], ['Sierpe: bendiciones para el Alma', 'sierpeAlma', 1, 6, 1], ['Alma: poder de habilidades +%', 'almaPow', 0, 0.5, 0.05], ['Alma: velocidad +%', 'almaMs', 0, 0.3, 0.02], ['Revivir: base (seg.)', 'respawnBase', 0, 30, 1], ['Revivir: + por nivel', 'respawnLvl', 0, 5, 0.1]],
  heroes: [['Vida por nivel', 'heroHpLvl', 0, 0.3, 0.005], ['Daño por nivel', 'heroDmgLvl', 0, 0.3, 0.005], ['Exp. nivel 2', 'xpBase', 20, 400, 5], ['Exp. extra por nivel', 'xpStep', 0, 200, 5], ['Nivel máximo', 'maxLevel', 6, 30, 1], ['Distancia para exp.', 'xpRange', 5, 30, 1], ['Oro por segundo', 'goldPassive', 0, 10, 0.1], ['Oro por matar héroe', 'goldKill', 0, 800, 10], ['Racha cortada: oro por cada muerte de la racha', 'bountyStep', 0, 400, 10], ['Racha cortada: máximo', 'bountyMax', 0, 2000, 50]],
  estructuras: [['Daño de torre', 'towerDmg', 0, 300, 5], ['Alcance de torre', 'towerRange', 4, 14, 0.5], ['Vida de torre (nueva partida)', 'towerHp', 300, 6000, 100], ['Vida del núcleo (nueva partida)', 'coreHp', 500, 9000, 100], ['Oro por torre', 'goldTower', 0, 600, 10]],
  cartas: [['Rara: probabilidad', 'rarity.rara', 0, 1, 0.01], ['Épica: probabilidad', 'rarity.epica', 0, 1, 0.01], ['Maldita: probabilidad', 'rarity.maldita', 0, 1, 0.01], ['Tirar de nuevo: costo', 'rerollCost', 0, 500, 5], ['Tirar de nuevo: +por vez', 'rerollStep', 0, 200, 5], ['Ofrenda: costo', 'offerCost', 0, 2000, 25], ['Ofrenda: +por cada compra', 'offerStep', 0, 1000, 25], ['Ofrendas por partida (máx.)', 'offerMax', 0, 10, 1], ['Combos: espera por enemigo (s)', 'reactCd', 0, 20, 0.5], ['Cartas de tu etiqueta principal: probabilidad', 'tagBias', 0, 1, 0.05], ['Después del nivel 6, carta solo en niveles pares (1/0)', 'cardsEvenOnly', 0, 1, 1], ['Pista de evolución: probabilidad', 'evoHint', 0, 1, 0.05], ['Sinergias (1/0)', 'synergy', 0, 1, 1], ['Reacciones (1/0)', 'reactions', 0, 1, 1], ['Botín: copiar carta al matar (1/0)', 'stealOnKill', 0, 1, 1], ['Electrizar: +% daño de Rayo', 'electroBonus', 0, 1, 0.05], ['Remontada (1/0)', 'comeback', 0, 1, 1]],
  bots: [['Puntería de los bots', 'aiAim', 0, 1, 0.05], ['Agresividad de los bots', 'aiAggro', 0.3, 2, 0.05]],
};
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const set = (o, p, v) => { const ks = p.split('.'); const l = ks.pop(); ks.reduce((a, k) => a[k], o)[l] = v; };
function diff(c, d) { const o = {}; for (const k in c) { if (typeof c[k] === 'object') { const x = diff(c[k], d[k] || {}); if (Object.keys(x).length) o[k] = x; } else if (c[k] !== d[k]) o[k] = c[k]; } return o; }
export const changes = () => diff(P, DEF);
function deep(dst, src) { for (const k in src) { if (typeof src[k] === 'object' && dst[k]) deep(dst[k], src[k]); else dst[k] = src[k]; } }
function save() { try { localStorage.setItem(STORE, JSON.stringify(changes())); } catch (e) {} badge(); }
try { deep(P, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) {}

export const TELE = { run: null };
export function teleStart(meta) { TELE.run = { ...meta, start: new Date().toISOString(), params: changes() }; }
export function teleSummary(me) {
  if (!G.stats) return '';
  const picks = G.stats.picks, mine = picks.filter(p => p.player);
  const counts = {}; for (const p of picks) counts[p.id] = (counts[p.id] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => `${CARD[id].icon}${CARD[id].name} ×${n}`).join(', ');
  return `Tiempo ${Math.floor(G.time / 60)}:${String(Math.floor(G.time % 60)).padStart(2, '0')} · muertes ${G.teams[0].kills}–${G.teams[1].kills} · torres ${G.teams[0].towers}–${G.teams[1].towers}<br>`
    + `Cartas elegidas: vos ${mine.length} · todos ${picks.length} · malditas ${G.stats.curses} · copiadas ${G.stats.steals}<br>`
    + `Evoluciones: ${G.stats.evolutions.map(e => (e.player ? '⭐' : '') + CARD[e.id].name).join(', ') || 'ninguna'}<br>`
    + `Reacciones: ${Object.entries(G.stats.reactions).map(([k, v]) => `${k} ×${v}`).join(', ') || 'ninguna'}<br>`
    + `Altares azul/rojo ${G.stats.altarCaps.join('/')} · Coloso ${G.stats.bossKills.join('/')}<br>`
    + `Más elegidas: ${top || '—'}`;
}
export function downloadTele() {
  const data = { ...(TELE.run || {}), time: Math.round(G.time), winner: G.winner, teams: G.teams, stats: G.stats, heroes: heroes().map(h => ({ arch: h.arch, team: h.team, player: h.isPlayer, personality: h.personality, level: h.level, kda: [h.kills, h.deaths, h.assists], cs: h.cs, cards: h.cards, tags: h.tagN })) };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })); a.download = `arena-telemetria-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`; a.click();
}

/* Simulación bot contra bot */
let busy = false;
export function simulate(n, onDone, onProg, mode = 'creacion') {
  if (busy) return; busy = true; const res = []; let k = 0;
  const one = () => {
    newGame({ seed: 5000 + k * 31, mode });
    const chunk = () => { const t0 = performance.now(); while (performance.now() - t0 < 25 && !G.over && G.time < 1800) { step(1 / 20); for (const h of heroes()) aiTick(h, 1 / 20); G.events.length = 0; }
      if (!G.over && G.time < 1800) { onProg && onProg(k, G.time); setTimeout(chunk, 0); return; }
      res.push({ t: Math.round(G.time), winner: G.winner, kills: G.teams.map(t => t.kills), evo: G.stats.evolutions.length, reac: Object.values(G.stats.reactions).reduce((a, b) => a + b, 0), steals: G.stats.steals, cards: Math.round(heroes().reduce((a, h) => a + h.cards.length, 0) / 10), picks: G.stats.picks.slice() });
      k++; if (k < n) setTimeout(one, 0); else { busy = false; onDone(res); } };
    chunk();
  };
  one();
}

let hooks = {};
const open = new Set(['cartas']);
function row(l, p, a, b, s) { const v = get(P, p); return `<label class="lr"><span>${l}</span><input type="range" min="${a}" max="${b}" step="${s}" value="${v}" data-p="${p}"><input type="number" min="${a}" max="${b}" step="${s}" value="${v}" data-p="${p}"></label>`; }
function sec(t, id, body) { return `<details ${open.has(id) ? 'open' : ''} data-s="${id}"><summary>${t}</summary>${body}</details>`; }
export function buildLab() {
  const el = $('labBody'); if (!el) return;
  el.innerHTML = sec('🃏 Cartas y combos', 'cartas', FIELDS.cartas.map(f => row(...f)).join('') + `<div class="lnote">${CARDS.length} cartas · ${EVOLUTIONS.length} evoluciones · ${Object.keys(TAGS).length} etiquetas</div>`)
    + sec('⏱ Ritmo de la partida', 'ritmo', FIELDS.ritmo.map(f => row(...f)).join(''))
    + sec('🧙 Héroes', 'heroes', FIELDS.heroes.map(f => row(...f)).join(''))
    + sec('🏰 Torres y núcleo', 'estructuras', FIELDS.estructuras.map(f => row(...f)).join(''))
    + sec('🤖 Bots', 'bots', FIELDS.bots.map(f => row(...f)).join(''))
    + sec('🧪 Trucos', 'trucos', `<div class="lbtns"><button data-c="lvl">+1 nivel</button><button data-c="gold">+1000 🪙</button><button data-c="pick">+1 elección de carta</button><button data-c="ult">Elegir definitiva</button><button data-c="boss">Coloso ya</button><button data-c="win">Ganar</button><button data-c="lose">Perder</button></div><select id="labCard">${CARDS.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${c.id}">${c.icon} ${c.name} (${c.rarity})</option>`).join('')}</select><div class="lbtns"><button data-c="give">Darme esta carta</button><button data-c="evos">Darme todo para una evolución</button></div>`)
    + sec('📈 Telemetría', 'tele', `<div id="labTele" class="lnote"></div><div class="lbtns"><button data-c="tele">Descargar JSON</button></div>`)
    + sec('🤖⚔🤖 Simular bot contra bot', 'sim', `<div class="lnote">10 bots juegan partidas completas a toda velocidad con los valores actuales. Termina la partida en curso.</div><div class="lbtns"><select id="simMode"><option value="creacion">Creación</option><option value="clasico">Clásico</option></select><select id="simN"><option>3</option><option selected>5</option><option>10</option></select><button data-c="sim">Simular</button></div><div id="simOut" class="lnote"></div>`)
    + sec('💾 Configuración', 'cfg', `<div class="lbtns"><button data-c="copy">Copiar cambios (JSON)</button><button data-c="paste">Pegar configuración</button><button data-c="reset">Restaurar valores</button></div><textarea id="labJson" placeholder="Pegá un JSON y tocá «Pegar configuración»"></textarea><div id="labCh" class="lnote"></div>`);
  $('labCh').textContent = Object.keys(changes()).length ? 'Cambios: ' + JSON.stringify(changes()) : 'Valores originales.';
}
function badge() { const n = (JSON.stringify(changes()).match(/:-?[0-9.]+/g) || []).length; $('labBtn').textContent = n ? `LAB · ${n}` : 'LAB'; }
export function initLab(h) {
  hooks = h; const panel = $('lab');
  const toggle = () => { panel.classList.toggle('open'); if (panel.classList.contains('open')) buildLab(); };
  $('labBtn').onclick = toggle; $('labClose').onclick = toggle;
  addEventListener('keydown', (e) => { if (e.code === 'F2') { e.preventDefault(); toggle(); } }, true);
  panel.addEventListener('input', (e) => { const t = e.target; if (!t.dataset.p) return; set(P, t.dataset.p, +t.value); for (const o of t.parentElement.querySelectorAll('input')) if (o !== t) o.value = t.value; save(); $('labCh').textContent = 'Cambios: ' + JSON.stringify(changes()); });
  panel.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.s) d.open ? open.add(d.dataset.s) : open.delete(d.dataset.s); }, true);
  panel.addEventListener('click', (e) => {
    const c = e.target.dataset && e.target.dataset.c; if (!c) return; const me = hooks.me();
    if (c === 'lvl' && me) giveXp(me, xpNeed(me.level) - me.xp + 1);
    else if (c === 'gold' && me) me.gold += 1000;
    else if (c === 'pick' && me) queueChoice(me, 'level');
    else if (c === 'ult' && me) queueChoice(me, 'ult');
    else if (c === 'boss') { P.bossAt = Math.min(P.bossAt, G.time); G.bossT = 0; }
    else if (c === 'win') { const core = G.ents.find(x => x.kind === 'core' && x.team === 1); for (const t of G.ents.filter(x => x.kind === 'tower' && x.team === 1)) damage(null, t, 1e9, { force: true }); if (core) damage(null, core, 1e9, { force: true }); }
    else if (c === 'lose') { const core = G.ents.find(x => x.kind === 'core' && x.team === 0); for (const t of G.ents.filter(x => x.kind === 'tower' && x.team === 0)) damage(null, t, 1e9, { force: true }); if (core) damage(null, core, 1e9, { force: true }); }
    else if (c === 'give' && me) addCard(me, $('labCard').value, 'truco');
    else if (c === 'evos' && me) { const id = $('labCard').value; const e = EVOLUTIONS.find(x => x.id === id || x.needs.includes(id)) || EVOLUTIONS[0]; for (const n of e.needs) addCard(me, n, 'truco'); queueChoice(me, 'level'); }
    else if (c === 'tele') downloadTele();
    else if (c === 'copy') { const j = JSON.stringify(changes(), null, 1); $('labJson').value = j; try { navigator.clipboard.writeText(j); } catch (er) {} }
    else if (c === 'paste') { try { deep(P, JSON.parse($('labJson').value)); save(); buildLab(); } catch (er) { $('labJson').value = 'JSON inválido: ' + er.message; } }
    else if (c === 'reset') { deep(P, clone(DEF)); try { localStorage.removeItem(STORE); } catch (er) {} buildLab(); badge(); }
    else if (c === 'sim') { const n = +$('simN').value, out = $('simOut'); hooks.beforeSim(); out.textContent = 'Simulando…';
      simulate(n, (res) => { const avg = Math.round(res.reduce((a, r) => a + r.t, 0) / res.length); const cnt = {}; for (const r of res) for (const p of r.picks) cnt[p.id] = (cnt[p.id] || 0) + 1; const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, v]) => `${CARD[id].icon}${CARD[id].name} ${v}`).join(', ');
        out.innerHTML = `<b>${res.length} partidas</b> · duración media ${Math.floor(avg / 60)}:${String(avg % 60).padStart(2, '0')} · azul ${res.filter(r => r.winner === 0).length} · rojo ${res.filter(r => r.winner === 1).length} · sin terminar ${res.filter(r => r.winner < 0).length}<br>` + res.map((r, i) => `#${i + 1}: ${Math.floor(r.t / 60)}:${String(r.t % 60).padStart(2, '0')} ${r.winner < 0 ? '—' : r.winner ? 'rojo' : 'azul'} · muertes ${r.kills.join('-')} · evoluciones ${r.evo} · reacciones ${r.reac} · copias ${r.steals} · cartas por héroe ${r.cards}`).join('<br>') + `<br>Cartas más elegidas: ${top}`; hooks.afterSim(); },
      (k, t) => { out.textContent = `Simulando ${k + 1} de ${n}… ${Math.floor(t / 60)} min`; }, $('simMode').value); }
  });
  buildLab(); badge();
}
export function labTick(me) { const el = $('labTele'); if (el && $('lab').classList.contains('open')) { const h = teleSummary(me); if (el.innerHTML !== h) el.innerHTML = h; } }
