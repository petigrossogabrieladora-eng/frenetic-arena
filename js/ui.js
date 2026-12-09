// Arena de Cartas · interfaz y controles (PC y celular)
import { P, W, H, LANES, TAGS, TEAM_CSS, RARITY, ARCHETYPES, STATUS, PITS } from './data.js';
import { CARD, EVOLUTIONS } from './cards.js';
import { G, dist, cast, abilReady, orderMove, orderAttack, orderAMove, orderStop, currentChoice, choose, reroll, rerollCost, buyOffer, offerCostOf, FOUNTAIN, xpNeed, effStats, heroes, enemiesNear, autoTarget, structVulnerable, skipChoice } from './sim.js';
import { R, toScreen, toGround, addParticles, addFx, addBolt, tagHex } from './render.js';
import { preview, cardInfo, abilityText, statusText } from './explain.js';
import { ACT, isClient } from './net.js';

export const UI = { me: null, aim: null, mouse: { x: 0, y: 0 }, paused: true, touch: matchMedia('(pointer: coarse)').matches, aMode: false, msgs: [], book: loadBook() };
const $ = (id) => document.getElementById(id);
export const hIcon = (h) => h.form ? CARD[h.form].icon : ARCHETYPES[h.arch].icon;
export const hName = (h) => h.form ? CARD[h.form].name.replace('Cuerpo ', '') : ARCHETYPES[h.arch].name;
function loadBook() { try { return new Set(JSON.parse(localStorage.getItem('arenaCartas.libro') || '[]')); } catch (e) { return new Set(); } }
function saveBook() { try { localStorage.setItem('arenaCartas.libro', JSON.stringify([...UI.book])); } catch (e) {} }

/* ---------------- Sonido ---------------- */
export const Snd = { ctx: null, on: true,
  init() { if (!this.ctx) try { this.ctx = new AudioContext(); } catch (e) {} },
  tone(f, d = 0.1, type = 'triangle', v = 0.05, f2 = null, delay = 0) { if (!this.on || !this.ctx) return; const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + 0.02); },
  card() { this.tone(660, 0.08); this.tone(880, 0.1, 'triangle', 0.05, null, 0.07); },
  epic() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.06, null, i * 0.08)); },
  hit: (() => { let l = 0; return function () { const n = performance.now(); if (n - l < 60) return; l = n; this.tone(150 + Math.random() * 50, 0.05, 'square', 0.02, 90); }; })(),
  no() { this.tone(160, 0.12, 'square', 0.04, 110); },
};
export function say(text, cls = '', t = 2.6) { const d = document.createElement('div'); d.className = 'msg ' + cls; d.innerHTML = text; $('msgs').appendChild(d); setTimeout(() => d.classList.add('out'), t * 1000); setTimeout(() => d.remove(), t * 1000 + 500); while ($('msgs').children.length > 4) $('msgs').firstChild.remove(); }

/* ---------------- Apuntar y lanzar ---------------- */
function enemyUnder(sx, sy) {
  let best = null, bd = UI.touch ? 40 : 28;
  for (const e of G.ents) { if (e.dead || e.team === UI.me.team || (e.kind === 'hero' && e.invisT > 0)) continue; const [x, y] = toScreen(e.x, e.kind === 'core' ? 2 : 1, e.z); const d = Math.hypot(x - sx, y - sy) - (e.radius || 0.5) * 12; if (d < bd) { bd = d; best = e; } }
  return best;
}
function aimInfo(k) { const a = UI.me && UI.me.abil[k]; if (!a) return null; const D = a.def; return { range: (D.range || D.radius || 2) * a.m.rangeMul, radius: (D.kind === 'area' || D.kind === 'zona') && !D.self ? D.radius * a.m.radiusMul : 0, width: (D.width || 0.8) * a.m.widthMul, self: D.self || ['escudo', 'buff', 'cura', 'invis'].includes(D.kind) }; }
export function castAt(k, x, z, target) {
  const h = UI.me; if (!h || h.dead) return;
  const a = h.abil[k]; if (!a) { say(k === 'R' ? 'La definitiva se elige en el nivel 6' : 'Este espacio se llena con una carta de habilidad', '', 1.6); Snd.no(); return; }
  if (!abilReady(h, k)) { Snd.no(); return; }
  if (!target && (a.def.kind === 'cadena' || a.def.kind === 'salto')) target = enemiesNear(h, x, z, 3).sort((p, q) => dist(p, { x, z }) - dist(q, { x, z }))[0] || null;
  if (ACT.cast(h, k, x, z, target)) { Snd.tone(420 + 'QWER'.indexOf(k) * 80, 0.07); }
}
// Celular: apuntado automático al héroe enemigo más cercano en alcance (o lo más cercano)
function autoAim(k) {
  const h = UI.me, ai = aimInfo(k); if (!h || !ai) return [h.x, h.z, null];
  if (ai.self) return [h.x, h.z, null];
  const r = ai.range + (ai.radius || 0) + 1;
  const hs = heroes().filter(e => e.team !== h.team && !e.dead && e.invisT <= 0 && dist(e, h) <= r).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  const t = hs[0] || autoTarget(h, r);
  if (t) return [t.x, t.z, t];
  return [h.x + Math.sin(h.face) * ai.range, h.z + Math.cos(h.face) * ai.range, null];
}

/* ---------------- Ayuda flotante ---------------- */
export function showTip(html, el) { const t = $('tip'); t.innerHTML = html; t.style.display = 'block'; const r = el.getBoundingClientRect(), w = t.offsetWidth, hh = t.offsetHeight; t.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; t.style.top = Math.max(6, r.top - hh - 8) + 'px'; }
export function hideTip() { $('tip').style.display = 'none'; }
function abilTip(k) {
  const h = UI.me, a = h && h.abil[k];
  if (!a) return k === 'R' ? '<b>R · Definitiva</b><br>Se elige en el nivel 6 entre 3 definitivas.' : `<b>${k} · vacío</b><br>Una carta «Habilidad nueva» lo llena.`;
  const t = abilityText(h, a);
  return `<b>${k} · ${a.def.icon} ${a.def.name}</b><br>${t.main}${t.status.length ? '<div class="cgl">' + [...new Set(t.status.map(statusText))].join('<br>') + '</div>' : ''}`;
}

/* ---------------- Cartas ---------------- */
let cardKey = '';
export function cardHTML(id, i, extra = '', owned = false) {
  const c = CARD[id], r = RARITY[c.rarity];
  const H = UI.me || UI.draftHero; // online: en el armado inicial el amigo ve los números con un personaje de vista previa
  let pv = null; if (H) try { pv = owned ? cardInfo(H, id) : preview(H, id); } catch (e) { pv = null; }
  const det = pv ? `<div class="ctype">${pv.type}</div>` + (pv.warn ? `<div class="cwarn">${pv.warn}</div>` : '') + (pv.lines.length ? `<div class="cdiff">${pv.lines.join('<br>')}</div>` : '') + (pv.gloss.length ? `<div class="cgl">${pv.gloss.join('<br>')}</div>` : '') : '';
  const tags = c.tags.map(t => `<span class="tg" style="background:${TAGS[t].color}">${TAGS[t].icon} ${TAGS[t].name}</span>`).join('');
  const evo = c.evolution ? `<div class="evo">EVOLUCIÓN de ${c.evolution.map(n => CARD[n].name).join(' + ')}</div>` : '';
  const prog = H ? c.tags.map(t => { const n = ((H.tagN || {})[t] || 0) + 1; return [3, 6, 9].includes(n) ? `<div class="syn">¡${TAGS[t].icon} ${n} cartas: ${TAGS[t]['s' + n]}!</div>` : ''; }).join('') : '';
  const hint = UI.me ? EVOLUTIONS.filter(e => e.needs.includes(id) && !UI.me.cards.includes(e.id) && e.needs.some(n => n !== id && UI.me.cards.includes(n))).map(e => `<div class="syn">✨ Con esta se desbloquea ${UI.book.has(e.id) ? CARD[e.id].name : 'una evolución'}</div>`).join('') : '';
  return `<div class="card r-${c.rarity}" data-i="${i}" style="--rc:${r.color}"><div class="ck">${i + 1}</div><div class="ci">${c.icon}</div><div class="cn">${c.name}</div><div class="cr">${r.name}${c.team ? ' · Equipo' : ''}</div><div class="cd">${c.desc}</div>${det}${evo}${prog}${hint}<div class="tgs">${tags}</div>${extra}</div>`;
}
const KIND_TITLE = { level: (h) => `Nivel ${h.level}: elegí una carta`, ult: () => '¡Nivel 6! Elegí tu DEFINITIVA (R)', altar: (h, e) => e.sierpe ? `🐉 Sierpe de ${TAGS[e.tag].icon} ${TAGS[e.tag].name}: carta rara para todo el equipo` : `Altar de ${TAGS[e.tag].icon} ${TAGS[e.tag].name}: carta rara`, boss: () => '🗿 Bendición del Coloso para todo el equipo', steal: (h, e) => { const v = G.byId.get(e.victim); return `💰 Botín: copiá una carta de ${v ? hName(v) : 'tu víctima'} (él no la pierde)`; }, offer: () => 'Ofrenda: carta rara o mejor' };
function updateCards() {
  const h = UI.me, el = $('cards');
  if (!h || !h.pending.length) { if (cardKey || el.classList.contains('show')) { el.classList.remove('show'); el.innerHTML = ''; cardKey = ''; } return; }
  const e = currentChoice(h);
  const key = e.options.join(',') + h.pending.length + Math.floor(h.gold / 5);
  if (key === cardKey) return; cardKey = key;
  const rc = rerollCost(h), canR = e.kind !== 'steal' && e.kind !== 'boss';
  el.innerHTML = `<div class="ctitle">${KIND_TITLE[e.kind](h, e)}${h.pending.length > 1 ? ` <span class="more">+${h.pending.length - 1} más</span>` : ''}</div><div class="crow">${e.options.map((id, i) => cardHTML(id, i)).join('')}</div><div class="cbtns">${canR ? `<button id="rerollBtn" class="${h.gold >= rc ? '' : 'dis'}">🎲 Otras 3 (${rc} 🪙) <kbd>T</kbd></button>` : ''}${e.kind === 'steal' ? '<button id="skipBtn">No copiar</button>' : ''}<button id="hideBtn">Ocultar <kbd>Espacio</kbd></button></div>`;
  const wasEmpty = !el.classList.contains('show'), ok2 = e.options.join(',') + h.pending.length, newOpts = ok2 !== UI.optKey; UI.optKey = ok2; el.classList.add('show'); if (!UI.touch) { if (newOpts) el.classList.remove('min'); } else if (wasEmpty) el.classList.add('min');
}
function pickCard(i) {
  const h = UI.me; if (!h || !h.pending.length) return;
  const id = ACT.choose(h, i); if (!id) return;
  const c = CARD[id];
  if (c.evolution || c.rarity === 'legendaria') { Snd.epic(); if (c.evolution && !UI.book.has(id)) { UI.book.add(id); saveBook(); say(`✨ ¡EVOLUCIÓN DESCUBIERTA! ${c.icon} <b>${c.name}</b>`, 'gold', 4); } } else Snd.card();
  for (const t of c.tags) { const n = h.tagN[t]; if ([3, 6, 9].includes(n)) say(`${TAGS[t].icon} <b>${TAGS[t].name} ${n}</b>: ${TAGS[t]['s' + n]}`, 'syn', 4); }
  addParticles(h.x, 1.5, h.z, 18, [tagHex(c.tags[0]), 0xffffff], { speed: 3, up: 5, life: 0.8, size: 0.12 });
  cardKey = ''; refreshDeck();
  if (UI.touch) $('cards').classList.add('min');
}

/* ---------------- HUD ---------------- */
// estado de los objetivos: empujón del Coloso y bendiciones de la Sierpe de cada equipo
function objBadges(my) {
  let out = '';
  for (const T of G.teams) {
    const mine = T.team === my, col = TEAM_CSS[T.team];
    if (T.push > 0) out += ` <span class="ob" style="border-color:${col}" title="${mine ? 'Tu equipo' : 'El rival'} tiene el empujón del Coloso: súbditos +${Math.round(P.colosoMinion * 100)} % y +${Math.round(P.colosoStruct * 100)} % de daño a torres">🗿 ${Math.ceil(T.push)}s</span>`;
    if (T.sierpe > 0) out += ` <span class="ob${T.sierpe >= P.sierpeAlma ? ' alma' : ''}" style="border-color:${col}" title="${mine ? 'Tu equipo' : 'El rival'}: ${T.sierpe} bendición(es) de la Sierpe = +${Math.round(T.sierpe * P.sierpeDmg * 100)} % daño${T.sierpe >= P.sierpeAlma ? ` · Alma de la Sierpe: habilidades +${Math.round(P.almaPow * 100)} % y velocidad +${Math.round(P.almaMs * 100)} %` : ` · con ${P.sierpeAlma} ganan el Alma`}">🐉${T.sierpe >= P.sierpeAlma ? '✦' : '×' + T.sierpe}</span>`;
  }
  return out;
}
let hudKey = '', deckKey = '';
function updateHUD() {
  const h = UI.me; if (!h) return;
  const t = Math.floor(G.time);
  $('score').innerHTML = `<b style="color:${TEAM_CSS[0]}">${G.teams[0].kills}</b> ⚔ <b style="color:${TEAM_CSS[1]}">${G.teams[1].kills}</b> <span class="clock">${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</span>${G.sudden ? ' <span class="sd">MUERTE SÚBITA</span>' : ''}${objBadges(h.team)}`;
  const st = h.netSt || effStats(h);
  $('hpFill').style.width = (h.hp / h.maxHp * 100) + '%'; $('hpTxt').textContent = `${Math.ceil(h.hp)} / ${h.maxHp}`;
  $('shFill').style.width = Math.min(100, h.shield / h.maxHp * 100) + '%';
  $('xpFill').style.width = (h.level >= P.maxLevel ? 100 : h.xp / xpNeed(h.level) * 100) + '%';
  $('lvl').textContent = h.level; $('gold').textContent = Math.floor(h.gold);
  $('stats').textContent = `⚔ ${Math.round(st.dmg)} · ⚡ ${st.as.toFixed(2)} · 🛡 ${Math.round(st.armor)} · 👟 ${st.ms.toFixed(1)}${h.crit ? ' · 🎯 ' + Math.round(st.crit * 100) + '%' : ''}${st.ls ? ' · 🩸 ' + Math.round(st.ls * 100) + '%' : ''}`;
  for (const k of ['Q', 'W', 'E', 'R']) {
    const a = h.abil[k], b = $('ab' + k);
    if (!a) { b.classList.add('empty'); b.querySelector('.ai').textContent = k === 'R' ? '🔒' : '＋'; b.querySelector('.cdv').textContent = ''; b.querySelector('.cdo').style.height = '0%'; b.title = k === 'R' ? 'Definitiva: se elige en el nivel 6' : 'Vacío: una carta de habilidad lo llena'; continue; }
    b.classList.remove('empty'); b.querySelector('.ai').textContent = a.def.icon; b.title = `${a.def.name}`;
    const ready = a.charges > 0, frac = ready ? 0 : a.cd / (a.fullCd || a.def.cd);
    b.querySelector('.cdo').style.height = (frac * 100) + '%'; b.querySelector('.cdv').textContent = ready ? (a.maxCharges > 1 ? a.charges : '') : Math.ceil(a.cd);
    b.classList.toggle('ready', ready && !h.dead);
  }
  const atF = dist(h, FOUNTAIN[h.team]) < 9 && !h.dead;
  const oc = offerCostOf(h), sinOf = (h.offers || 0) >= P.offerMax; $('offerBtn').style.display = atF ? 'block' : 'none'; $('offerBtn').classList.toggle('dis', h.gold < oc || sinOf); const ok = sinOf ? 'x' : oc; if ($('offerBtn').dataset.c != ok) { $('offerBtn').dataset.c = ok; $('offerBtn').innerHTML = sinOf ? '🛐 Ya usaste tus 2 ofrendas' : `🛐 Ofrenda ${(h.offers || 0) + 1}/${P.offerMax} (${oc} 🪙) <kbd>B</kbd>`; }
  $('dead').style.display = h.dead ? 'block' : 'none'; if (h.dead) $('dead').textContent = `Revivís en ${Math.ceil(h.respawnT)} s`;
  // sinergias
  const tn = h.tagN || {}, sk = JSON.stringify(tn);
  if (sk !== hudKey) { hudKey = sk; $('syns').innerHTML = Object.keys(TAGS).filter(t => tn[t]).sort((a, b) => tn[b] - tn[a]).map(t => `<span class="sy ${tn[t] >= 9 ? 'l5 l9' : tn[t] >= 6 ? 'l5' : tn[t] >= 3 ? 'l3' : ''}" data-t="${t}" style="--c:${TAGS[t].color}">${TAGS[t].icon}${tn[t]}</span>`).join(''); }
  $('deckBtn').textContent = `🃏 Mazo (${h.cards.length})`;
  // equipos (arriba)
  const tk = heroes().map(e => e.level + ':' + (e.dead ? Math.ceil(e.respawnT) : 'v') + ':' + e.cards.length).join('|');
  if (tk !== deckKey) { deckKey = tk; $('teams').innerHTML = [0, 1].map(t => `<div class="tm t${t}">${heroes().filter(e => e.team === t).map(e => `<span class="hp ${e.dead ? 'dead' : ''} ${e === h ? 'me' : ''}" title="${hName(e)} · ${e.cards.length} cartas">${hIcon(e)}<i>${e.dead ? Math.ceil(e.respawnT) : e.level}</i></span>`).join('')}</div>`).join(''); }
}
export function refreshDeck() {
  const h = UI.me; if (!h || !$('deck').classList.contains('show')) return;
  const tn = h.tagN || {};
  $('deckBody').innerHTML = `<div class="dsyn">${Object.keys(TAGS).map(t => `<div class="dsr ${tn[t] >= 3 ? 'on' : ''}"><b style="color:${TAGS[t].color}">${TAGS[t].icon} ${TAGS[t].name} ${tn[t] || 0}</b> <span class="${tn[t] >= 3 ? 'ok' : ''}">3: ${TAGS[t].s3}</span> · <span class="${tn[t] >= 6 ? 'ok' : ''}">6: ${TAGS[t].s6}</span> · <span class="${tn[t] >= 9 ? 'ok' : ''}">9: ${TAGS[t].s9}</span></div>`).join('')}</div>`
    + `<h3>Tus cartas (${h.cards.length})</h3><div class="dgrid">${h.cards.map((id, i) => cardHTML(id, i, '', true).replace('<div class="ck">' + (i + 1) + '</div>', '')).join('') || '<i>Todavía ninguna</i>'}</div>`
    + `<h3>Libro de evoluciones (${UI.book.size}/${EVOLUTIONS.length})</h3><div class="book">${EVOLUTIONS.map(e => UI.book.has(e.id) ? `<span class="bk on">${CARD[e.id].icon} ${CARD[e.id].name} = ${e.needs.map(n => CARD[n].name).join(' + ')}</span>` : `<span class="bk">❓ ??? = ${e.needs.map(n => h.cards.includes(n) ? CARD[n].name : '?').join(' + ')}</span>`).join('')}</div>`;
}

/* ---------------- Minimapa ---------------- */
function drawMini() {
  const c = $('mini'), g = c.getContext('2d'), w = c.width, hh = c.height, kx = w / (2 * W), kz = hh / (2 * H);
  g.fillStyle = '#2f4f2a'; g.fillRect(0, 0, w, hh); g.strokeStyle = 'rgba(56,130,190,.8)'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, hh); g.stroke();
  g.strokeStyle = '#8b6b45'; g.lineWidth = 4; for (const L of Object.values(LANES)) { g.beginPath(); L.forEach(([x, z], i) => i ? g.lineTo((x + W) * kx, (z + H) * kz) : g.moveTo((x + W) * kx, (z + H) * kz)); g.stroke(); }
  for (const e of G.ents) {
    if (e.dead) continue;
    if (e.kind === 'hero' && e.invisT > 0 && e.team !== UI.me.team) continue;
    const x = (e.x + W) * kx, y = (e.z + H) * kz;
    g.fillStyle = e.team === 2 ? (e.boss ? '#fbbf24' : '#a78bfa') : TEAM_CSS[e.team];
    if (e.kind === 'tower' || e.kind === 'core') { g.fillRect(x - 4, y - 4, 8, 8); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(x - 4, y - 4, 8, 8); }
    else if (e.kind === 'hero') { g.beginPath(); g.arc(x, y, e === UI.me ? 6 : 4.5, 0, 7); g.fill(); g.strokeStyle = e === UI.me ? '#4ade80' : '#fff'; g.lineWidth = e === UI.me ? 2.5 : 1; g.stroke(); }
    else if (e.kind === 'neutral') { if (e.sierpe) g.fillStyle = TAGS[e.tag].color; g.beginPath(); g.arc(x, y, e.boss || e.sierpe ? 6 : 2.5, 0, 7); g.fill(); }
    else g.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
  }
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 150);
  const ring = (x, z, col) => { g.strokeStyle = col; g.globalAlpha = 0.4 + 0.6 * pulse; g.lineWidth = 2; g.beginPath(); g.arc((x + W) * kx, (z + H) * kz, 7 + 3 * pulse, 0, 7); g.stroke(); g.globalAlpha = 1; };
  if (G.warned && G.warned.boss && !G.boss) ring(PITS.coloso.x, PITS.coloso.z, '#fbbf24');
  if (G.warned && G.warned.sierpe && !G.sierpe) ring(PITS.sierpe.x, PITS.sierpe.z, '#c084fc');
  for (const a of G.altars) if (a.state === 'cooldown' && a.warned) ring(a.x, a.z, '#fff');
  for (const a of G.altars) { g.fillStyle = a.state === 'open' ? TAGS[a.tag].color : a.state === 'guarded' ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo((a.x + W) * kx, (a.z + H) * kz - 5); g.lineTo((a.x + W) * kx + 4, (a.z + H) * kz); g.lineTo((a.x + W) * kx, (a.z + H) * kz + 5); g.lineTo((a.x + W) * kx - 4, (a.z + H) * kz); g.fill(); }
}
function miniToWorld(ev) { const c = $('mini'), r = c.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * 2 * W - W, (ev.clientY - r.top) / r.height * 2 * H - H]; }

/* ---------------- Barras de vida y textos flotantes ---------------- */
const floats = [];
function floatText(x, z, t, c, big = false, v = 0) { floats.push({ x: x + (Math.random() - 0.5) * 0.8, z, t, c, big, sz: v ? Math.min(26, 12 + Math.sqrt(v) * 0.55) + (big ? 4 : 0) : (big ? 18 : 13), life: 0 }); if (floats.length > 60) floats.shift(); }
function drawOverlay(dt) {
  const ctx = $('overlay').getContext('2d'), d = Math.min(devicePixelRatio, 2);
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
  const me = UI.me;
  for (const e of G.ents) {
    if (e.dead || (e.kind === 'hero' && e.invisT > 0 && me && e.team !== me.team)) continue;
    const hgt = e.kind === 'hero' ? 2.3 : e.kind === 'tower' ? 6.8 : e.kind === 'core' ? 5.2 : e.boss ? 4.6 : 1.5;
    if (e.kind === 'minion' && e.hp >= e.maxHp) continue;
    const [x, y, z] = toScreen(e.x, hgt, e.z); if (z > 1 || x < -60 || x > innerWidth + 60 || y < -40 || y > innerHeight) continue;
    const w = e.kind === 'hero' ? 62 : e.kind === 'minion' ? 26 : e.boss ? 110 : 70, f = Math.max(0, e.hp / e.maxHp), hb = e.kind === 'hero' ? 7 : 4;
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, hb + 2);
    ctx.fillStyle = e.team === 2 ? '#c4b5fd' : me && e.team === me.team ? (e === me ? '#4ade80' : '#60a5fa') : '#f87171'; ctx.fillRect(x - w / 2, y, w * f, hb);
    if (e.shield > 1) { ctx.fillStyle = 'rgba(226,232,240,.9)'; ctx.fillRect(x - w / 2 + w * f, y, Math.min(w * (1 - f), w * e.shield / e.maxHp), hb); }
    if (e.kind === 'hero') { ctx.fillStyle = '#111827'; ctx.fillRect(x - w / 2 - 16, y - 2, 15, hb + 4); ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(e.level, x - w / 2 - 8.5, y + hb); ctx.font = '13px system-ui'; ctx.fillText(hIcon(e), x, y - 4); if (e.pname && (e.human || e.isPlayer) && e !== me) { ctx.font = 'bold 11px system-ui'; ctx.fillStyle = '#fde047'; ctx.fillText(e.pname, x, y - 18); ctx.fillStyle = '#fde68a'; }
      const sts = Object.keys(e.statuses).filter(s => STATUS[s]).slice(0, 4); if (sts.length) { ctx.font = '11px system-ui'; ctx.fillText(sts.map(s => ({ quemar: '🔥', frio: '🥶', congelar: '🧊', electrizar: '⚡', sangrar: '🩸', aturdir: '💫', raiz: '🌱', marca: '🎯', empuje: '💨', silencio: '🤐', miedo: '😱', provocar: '📣' })[s]).join(''), x, y + hb + 12); } ctx.textAlign = 'left'; }
    if ((e.kind === 'tower' || e.kind === 'core') && !structVulnerable(e)) { ctx.font = '12px system-ui'; ctx.fillText('🔒', x + w / 2 + 3, y + 5); }
  }
  // textos flotantes
  ctx.textAlign = 'center';
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.life += dt; if (f.life > 1.1) { floats.splice(i, 1); continue; } const [x, y, z] = toScreen(f.x, 2.4 + f.life * 1.4, f.z); if (z > 1) continue; ctx.globalAlpha = 1 - f.life / 1.1; const pop = f.life < 0.12 ? 1 + (0.12 - f.life) * 4 : 1; ctx.font = `900 ${Math.round(f.sz * pop)}px system-ui`; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineWidth = 3; ctx.strokeText(f.t, x, y); ctx.fillStyle = f.c; ctx.fillText(f.t, x, y); }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
  if (FEEL.flash) { ctx.globalAlpha = Math.max(0, FEEL.flash.a); const g = ctx.createRadialGradient(innerWidth / 2, innerHeight / 2, innerHeight * 0.25, innerWidth / 2, innerHeight / 2, innerHeight * 0.85); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, FEEL.flash.c); ctx.fillStyle = g; ctx.fillRect(0, 0, innerWidth, innerHeight); ctx.globalAlpha = 1; }
  // indicador del joystick
  if (joy.on) { ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(joy.x0, joy.y0, 55, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(joy.x0 + joy.dx * 55, joy.y0 + joy.dy * 55, 24, 0, 7); ctx.fill(); }
}


/* ---------------- Sensación de los golpes (solo visual: nunca toca la simulación) ----------------
   Cada evento tiene un nivel: chico (temblor leve), medio (temblor + micro pausa visual), grande (más temblor, pausa, destello). */
export const FEEL = { trauma: 0, stop: 0, flash: null, t: 0, strength: (() => { try { return localStorage.getItem('arenaCartas.temblor') === '0' ? 0 : 1; } catch (e) { return 1; } })() };
const TIERS = { chico: [0.15, 0], medio: [0.38, 0.05], grande: [0.75, 0.11] };
export function feel(tier, flashColor) { const [tr, st] = TIERS[tier]; FEEL.trauma = Math.min(1, FEEL.trauma + tr); FEEL.stop = Math.max(FEEL.stop, st); if (flashColor) FEEL.flash = { c: flashColor, a: tier === 'grande' ? 0.32 : 0.18 }; }
function feelTick(dt) { // tiempo real: el temblor y el destello se apagan aunque haya pausa visual
  FEEL.trauma = Math.max(0, FEEL.trauma - 1.4 * dt); FEEL.t += dt * 30;
  const k = FEEL.trauma * FEEL.trauma * FEEL.strength * 0.9;
  UI.shake = { x: k * Math.sin(FEEL.t * 1.7), z: k * Math.sin(FEEL.t * 2.3) };
  UI.renderScale = FEEL.stop > 0 ? 0.08 : 1; FEEL.stop = Math.max(0, FEEL.stop - dt);
  if (FEEL.flash) { FEEL.flash.a -= dt * 0.9; if (FEEL.flash.a <= 0) FEEL.flash = null; }
}

/* ---------------- Eventos de la simulación ---------------- */
export function handleEvents() {
  const me = UI.me;
  for (const ev of G.events) {
    switch (ev.type) {
      case 'boom': addFx('ring', { x: ev.x, z: ev.z, r: ev.r, color: ev.color, life: 0.4 }); addParticles(ev.x, 0.6, ev.z, 10, [ev.color, 0xffffff], { speed: ev.r * 1.5, up: 3, life: 0.5, size: 0.15 }); break;
      case 'slash': addFx('ring', { x: ev.x, z: ev.z, r: ev.r, color: ev.color, life: 0.25 }); break;
      case 'warn': addFx('warn', { x: ev.x, z: ev.z, r: ev.r, life: ev.t, team: ev.team }); break;
      case 'zone': addFx('ring', { x: ev.x, z: ev.z, r: ev.r, color: ev.color, life: 0.5 }); break;
      case 'bolt': addBolt(ev.x1, ev.z1, ev.x2, ev.z2); break;
      case 'heal': addParticles(ev.x, 1, ev.z, 16, [0x4ade80, 0xbbf7d0], { speed: ev.r * 0.8, up: 3, life: 0.7, size: 0.12, g: -1 }); addFx('ring', { x: ev.x, z: ev.z, r: ev.r, color: 0x4ade80, life: 0.5 }); break;
      case 'shield': addFx('ring', { x: ev.x, z: ev.z, r: ev.r || 1.5, color: 0xe2e8f0, life: 0.5 }); break;
      case 'buff': case 'invis': addParticles(ev.x, 1, ev.z, 14, [ev.color || 0xa78bfa, 0xffffff], { speed: 1.5, up: 3, life: 0.6, size: 0.1 }); break;
      case 'status': floatText(ev.x, ev.z, ev.id === 'aturdir' ? '💫' : '🧊', '#fff'); break;
      case 'reaction': floatText(ev.x, ev.z, ev.name + '!', '#fde047', true); if (me && ev.team === me.team && dist(ev, me) < 25) { Snd.tone(880, 0.12, 'sawtooth', 0.04, 1320); if (dist(ev, me) < 12) feel('chico'); } break;
      case 'crit': if (me && dist(ev, me) < 25) { floatText(ev.x, ev.z, ev.v + '!', '#fde047', true, ev.v); if (ev.s === me.id) { feel('medio'); Snd.tone(220, 0.08, 'square', 0.05, 110); } } break;
      case 'dmg': if (me) { if (ev.s === me.id) { floatText(ev.x, ev.z, '' + ev.v, ev.ab ? '#7dd3fc' : '#f8fafc', false, ev.v); if (ev.ab && ev.v > 120) feel('chico'); }
        else if (ev.t === me.id) { floatText(ev.x, ev.z, '-' + ev.v, '#f87171', false, ev.v); const big = ev.v > me.maxHp * 0.12; if (big) { feel('medio', '#ef4444'); } else if (ev.ab) feel('chico'); } } break;
      case 'gold': if (me && ev.hero === me.id) floatText(ev.x, ev.z, '+' + ev.v + '🪙', '#fde047'); break;
      case 'death': addParticles(ev.x, 0.8, ev.z, ev.kind === 'minion' ? 6 : 24, [TEAM_CSS[ev.team] ? (ev.team ? 0xef4444 : 0x3b82f6) : 0xa78bfa, 0xffffff], { speed: 3, up: 4, life: 0.6, size: 0.14 }); break;
      case 'heroDeath': { const v = G.byId.get(ev.id), k = G.byId.get(ev.by); if (v && me) { if (v === me) { say(`💀 Te mataron${k ? ' (' + hName(k) + ')' : ''}`, 'bad'); feel('grande', '#7f1d1d'); } else if (k === me) { say(`⚔ ¡Mataste a ${hName(v)}!`, 'good'); Snd.epic(); feel('grande', '#facc15'); } else if (dist(v, me) < 14) feel('chico'); else say(`${v.team === me.team ? '💀 Cayó un aliado' : '⚔ Cayó un rival'}: ${hIcon(v)}`, v.team === me.team ? 'bad' : 'good', 1.8); } break; }
      case 'level': if (me && ev.hero === me.id) { say(`⬆ Nivel ${ev.level}${ev.level === 6 ? ': ¡elegí tu definitiva!' : ''}`, 'gold'); Snd.tone(523, 0.1); Snd.tone(784, 0.14, 'triangle', 0.05, null, 0.1); addFx('ring', { x: me.x, z: me.z, r: 2.5, color: 0xfde047, life: 0.6 }); } break;
      case 'evolution': { const h = G.byId.get(ev.hero); if (h && me && h.team !== me.team) say(`⚠ Un rival armó una evolución: ${CARD[ev.card].icon} ${CARD[ev.card].name}`, 'bad', 3); break; }
      case 'stolen': { const by = G.byId.get(ev.by), from = G.byId.get(ev.from); if (me && from === me) say(`💰 Te copiaron ${CARD[ev.card].icon} ${CARD[ev.card].name}`, '', 2.5); else if (me && by === me) say(`💰 Copiaste ${CARD[ev.card].icon} ${CARD[ev.card].name}`, 'good'); break; }
      case 'shutdown': if (me) { const v = G.byId.get(ev.victim); say(`🏆 ¡Racha cortada! ${v ? hIcon(v) : ''} valía +${ev.v} 🪙${ev.team === me.team ? '' : ' para el rival'}`, ev.team === me.team ? 'gold' : 'bad', 3); } break;
      case 'altarOpen': if (me) say(`💎 Un altar de ${TAGS[G.altars[ev.altar].tag].icon} ${TAGS[G.altars[ev.altar].tag].name} quedó libre: pisalo para tomar su carta`, '', 3); break;
      case 'altarTaken': { const h = G.byId.get(ev.hero); if (me && h) say(h === me ? `💎 ¡Tomaste el altar de ${TAGS[ev.tag].icon}!` : `💎 ${h.team === me.team ? 'Un aliado' : 'Un rival'} tomó el altar de ${TAGS[ev.tag].icon}`, h.team === me.team ? 'good' : 'bad'); break; }
      case 'sierpe': say(`🐉 Apareció la Sierpe de ${TAGS[ev.tag].icon} ${TAGS[ev.tag].name} en el río de abajo: carta rara para todo el equipo que la mate`, 'gold', 4); break;
      case 'sierpeDown': say(ev.team === (me ? me.team : 0) ? `🐉 ¡Tu equipo mató a la Sierpe! Carta de ${TAGS[ev.tag].icon} para todos y bendición ${ev.n || 1}/${P.sierpeAlma} (+${Math.round(P.sierpeDmg * 100)} % daño)` : `🐉 El rival mató a la Sierpe (${ev.n || 1}/${P.sierpeAlma})`, ev.team === (me ? me.team : 0) ? 'gold' : 'bad', 3.5); break;
      case 'soon': if (me) { const what = ev.what === 'boss' ? '🗿 El Coloso aparece' : ev.what === 'sierpe' ? '🐉 La Sierpe aparece' : '💎 Un altar vuelve'; say(`⏳ ${what} en ${P.objWarn} segundos (mirá el minimapa)`, '', 3); Snd.tone(660, 0.12, 'triangle', 0.04); } break;
      case 'alma': say(ev.team === (me ? me.team : 0) ? `🐉✦ ¡ALMA DE LA SIERPE! Tu equipo gana +${Math.round(P.almaPow * 100)} % de poder de habilidades y +${Math.round(P.almaMs * 100)} % de velocidad para siempre` : '🐉✦ El rival consiguió el Alma de la Sierpe', ev.team === (me ? me.team : 0) ? 'gold' : 'bad', 4.5); break;
      case 'pushEnd': if (me) say(ev.team === me.team ? '🗿 Terminó el empujón del Coloso' : '🗿 Terminó el empujón del rival', '', 2); break;
      case 'cast': if (me && ev.hero === me.id && ev.slot === 'R') feel('chico'); break;
      case 'wall': addParticles((ev.x1 + ev.x2) / 2, 1, (ev.z1 + ev.z2) / 2, 14, [0xcbd5e1, 0xffffff], { speed: 3, up: 3, life: 0.5, size: 0.2 }); break;
      case 'boss': feel('medio'); say('🗿 ¡Apareció el COLOSO en el río de arriba! Quien lo mate gana cartas legendarias y un empujón', 'gold', 4); Snd.tone(110, 0.6, 'sawtooth', 0.06, 70); break;
      case 'bossDown': say(ev.team === (me ? me.team : 0) ? `🗿 ¡Tu equipo derrotó al Coloso! Carta legendaria y EMPUJÓN por ${P.colosoPush} s: súbditos más fuertes y torres rivales más frágiles` : `🗿 El rival derrotó al Coloso: tiene ${P.colosoPush} s de empujón, defendé las torres`, ev.team === (me ? me.team : 0) ? 'gold' : 'bad', 4); break;
      case 'structure': if (me && dist(ev, me) < 26) feel(ev.kind === 'core' ? 'grande' : 'medio'); say(`${ev.kind === 'core' ? '💥 ¡NÚCLEO DESTRUIDO!' : `🏰 Cayó una torre ${ev.team === (me ? me.team : 0) ? 'tuya' : 'rival'}`}`, ev.team === (me ? me.team : 0) ? 'bad' : 'good'); addParticles(ev.x, 3, ev.z, 50, [0x9ca3af, 0x6b7280, ev.team ? 0xef4444 : 0x3b82f6], { speed: 7, up: 8, life: 1.2, size: 0.3 }); break;
      case 'sudden': say('⏰ MUERTE SÚBITA: las torres y núcleos reciben más daño y las oleadas crecen', 'bad', 4); break;
      case 'revive': floatText(ev.x, ev.z, '🌸 ¡Renació!', '#86efac', true); break;
      case 'block': floatText(ev.x, ev.z, '🔰 Bloqueado', '#e2e8f0'); break;
      case 'offer': if (me && ev.hero === me.id) Snd.card(); break;
      case 'gameOver': endScreen(ev.winner === (me ? me.team : 0)); break;
    }
  }
  G.events.length = 0;
}

/* ---------------- Fin de partida ---------------- */
function endScreen(win) {
  UI.paused = true; const me = UI.me, t = Math.floor(G.time);
  $('endTitle').textContent = win ? '¡VICTORIA!' : 'DERROTA'; $('endTitle').className = win ? 'win' : 'lose';
  const mvp = heroes().slice().sort((a, b) => (b.kills * 2 + b.assists - b.deaths) - (a.kills * 2 + a.assists - a.deaths))[0];
  $('endBody').innerHTML = `<p>Duración ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · Muertes ${G.teams[0].kills} a ${G.teams[1].kills}</p>`
    + (me ? `<p>Vos (${hName(me)}): ${me.kills}/${me.deaths}/${me.assists} · nivel ${me.level} · ${me.cs} súbditos · ${me.cards.length} cartas</p><div class="dgrid small">${me.cards.map(id => `<span class="mini r-${CARD[id].rarity}" style="--rc:${RARITY[CARD[id].rarity].color}" title="${CARD[id].desc}">${CARD[id].icon} ${CARD[id].name}</span>`).join('')}</div>` : '')
    + `<p>Evoluciones en la partida: ${G.stats.evolutions.map(e => CARD[e.id].icon + ' ' + CARD[e.id].name).join(', ') || 'ninguna'}</p>`
    + `<p>Reacciones: ${Object.entries(G.stats.reactions).map(([k, v]) => `${k} ×${v}`).join(', ') || 'ninguna'} · Cartas copiadas: ${G.stats.steals}</p>`
    + `<h3>Los mazos de todos</h3><table class="decks">${heroes().map(e => `<tr class="t${e.team}"><td>${hIcon(e)}${e === me ? ' <b>vos</b>' : ' ' + (e.personality || '')}</td><td>${e.kills}/${e.deaths}/${e.assists}</td><td>${Object.entries(e.tagN || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => TAGS[k].icon + v).join(' ')}</td><td>${e.cards.filter(id => CARD[id].evolution || CARD[id].rarity === 'definitiva').map(id => CARD[id].icon + CARD[id].name).join(', ')}</td></tr>`).join('')}</table>`
    + `<p class="small">MVP: ${hIcon(mvp)} ${hName(mvp)} ${mvp.team === 0 ? 'azul' : 'rojo'}${mvp === me ? ' (¡vos!)' : ''}</p>`;
  $('end').classList.add('show');
}

/* ---------------- Entrada ---------------- */
const joy = { on: false, id: null, x0: 0, y0: 0, dx: 0, dy: 0 };
let aimKey = null;
export function initInput(hooks) {
  PAD.hooks = hooks;
  const cv = $('game');
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { UI.mouse.x = e.clientX; UI.mouse.y = e.clientY; updateAimPreview(); } });
  addEventListener('keydown', (e) => {
    Snd.init(); if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.code === 'Escape') { if ($('deck').classList.contains('show')) { $('deck').classList.remove('show'); return; } hooks.menu(); return; }
    if (UI.paused || !UI.me) return;
    const k = { KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R' }[e.code];
    if (k) { e.preventDefault(); aimKey = k; updateAimPreview(); return; }
    if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') { pickCard(+e.code.slice(-1) - 1); return; }
    if (e.code === 'KeyT') { if (ACT.reroll(UI.me)) { cardKey = ''; Snd.card(); } else Snd.no(); return; }
    if (e.code === 'Space') { e.preventDefault(); $('cards').classList.toggle('min'); return; }
    if (e.code === 'KeyA') { UI.aMode = true; document.body.classList.add('targeting'); return; }
    if (e.code === 'KeyS') { ACT.stop(UI.me); return; }
    if (e.code === 'KeyC' || e.code === 'Tab') { e.preventDefault(); toggleDeck(); return; }
    if (e.code === 'KeyB') { if (!ACT.offer(UI.me)) { say('La ofrenda se compra en tu fuente', '', 1.5); Snd.no(); } return; }
  });
  addEventListener('keyup', (e) => {
    const k = { KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R' }[e.code];
    if (k && aimKey === k && UI.me && !UI.paused) { const g = toGround(UI.mouse.x, UI.mouse.y); const t = enemyUnder(UI.mouse.x, UI.mouse.y); if (g) castAt(k, g[0], g[1], t); aimKey = null; UI.aim = null; }
  });
  // Mouse
  cv.addEventListener('pointerdown', (e) => {
    Snd.init(); if (e.pointerType !== 'mouse' || UI.paused || !UI.me) return;
    const g = toGround(e.clientX, e.clientY); if (!g) return;
    const t = enemyUnder(e.clientX, e.clientY);
    if (e.button === 2) { if (t) ACT.attack(UI.me, t); else { ACT.move(UI.me, g[0], g[1]); addFx('ring', { x: g[0], z: g[1], r: 0.8, color: 0x4ade80, life: 0.35 }); } UI.aMode = false; document.body.classList.remove('targeting'); return; }
    if (e.button === 0 && UI.aMode) { if (t) ACT.attack(UI.me, t); else ACT.amove(UI.me, g[0], g[1]); addFx('ring', { x: g[0], z: g[1], r: 0.8, color: 0xef4444, life: 0.35 }); UI.aMode = false; document.body.classList.remove('targeting'); }
  });
  cv.addEventListener('wheel', (e) => { R.cam.zoom = Math.max(0.6, Math.min(1.9, R.cam.zoom * (e.deltaY > 0 ? 1.08 : 0.92))); e.preventDefault(); }, { passive: false });
  // Táctil: joystick a la izquierda
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || UI.paused || !UI.me) return;
    if (e.clientX < innerWidth * 0.5 && !joy.on) { joy.on = true; joy.id = e.pointerId; joy.x0 = e.clientX; joy.y0 = e.clientY; joy.dx = joy.dy = 0; cv.setPointerCapture(e.pointerId); }
    else { const t = enemyUnder(e.clientX, e.clientY); if (t) ACT.attack(UI.me, t); }
  });
  cv.addEventListener('pointermove', (e) => { if (!joy.on || e.pointerId !== joy.id) return; let dx = (e.clientX - joy.x0) / 55, dy = (e.clientY - joy.y0) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.dx = dx; joy.dy = dy; if (l > 0.15) { ACT.joy(UI.me, dx, dy); UI.joyOn = true; } });
  const jend = (e) => { if (joy.on && e.pointerId === joy.id) { joy.on = false; if (UI.me && (UI.joyOn || (UI.me.order && UI.me.order.type === 'joy'))) { UI.joyOn = false; ACT.stop(UI.me); }; } };
  cv.addEventListener('pointerup', jend); cv.addEventListener('pointercancel', jend);
  // Botones de habilidades (toque = apuntado automático; arrastrar = apuntar)
  for (const k of ['Q', 'W', 'E', 'R']) {
    const b = $('ab' + k); let drag = null;
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && UI.me) showTip(abilTip(k), b); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideTip(); });
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Snd.init(); if (!UI.me || UI.paused) return; drag = { x: e.clientX, y: e.clientY, k, id: e.pointerId, moved: false, tip: false }; b.setPointerCapture(e.pointerId);
      if (e.pointerType !== 'mouse') { const d0 = drag; d0.timer = setTimeout(() => { if (drag === d0 && !d0.moved) { d0.tip = true; showTip(abilTip(k), b); } }, 450); } });
    b.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 18) { drag.moved = true; const ai = aimInfo(k), l = Math.min(1, Math.hypot(dx, dy) / 110), ang = Math.atan2(dx, dy); if (ai && UI.me) UI.aim = { ...ai, x: UI.me.x + Math.sin(ang) * ai.range * l, z: UI.me.z + Math.cos(ang) * ai.range * l }; } });
    b.addEventListener('pointerup', (e) => { if (!drag) return; const d = drag; drag = null; clearTimeout(d.timer); if (d.tip) { hideTip(); return; } if (d.moved && UI.aim) castAt(k, UI.aim.x, UI.aim.z); else { const [x, z, t] = autoAim(k); castAt(k, x, z, t); } UI.aim = null; });
    b.addEventListener('pointercancel', () => { if (drag) clearTimeout(drag.timer); drag = null; UI.aim = null; hideTip(); });
  }
  $('atkBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); if (!UI.me || UI.paused) return; const hs = heroes().filter(x => x.team !== UI.me.team && !x.dead && x.invisT <= 0 && dist(x, UI.me) < UI.me.range + 5).sort((a, b) => a.hp - b.hp); const t = hs[0] || autoTarget(UI.me, UI.me.range + 6); if (t) ACT.attack(UI.me, t); });
  $('cards').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) { pickCard(+c.dataset.i); return; } if (e.target.closest('#rerollBtn')) { if (ACT.reroll(UI.me)) { cardKey = ''; Snd.card(); } else Snd.no(); } if (e.target.closest('#skipBtn')) { ACT.skip(UI.me); cardKey = ''; } if (e.target.closest('#hideBtn')) $('cards').classList.toggle('min'); });
  $('cardsMin').onclick = () => $('cards').classList.remove('min');
  $('deckBtn').onclick = toggleDeck; $('deckClose').onclick = toggleDeck;
  const synTip = (e) => { const el = e.target.closest('.sy'); if (!el) return; const t = el.dataset.t, n = (UI.me.tagN || {})[t] || 0; showTip(`<b>${TAGS[t].icon} ${TAGS[t].name}: ${n} carta${n === 1 ? '' : 's'}</b><br><span class="${n >= 3 ? 'ok' : 'off'}">Con 3: ${TAGS[t].s3}</span><br><span class="${n >= 6 ? 'ok' : 'off'}">Con 6: ${TAGS[t].s6}</span><br><span class="${n >= 9 ? 'ok' : 'off'}">Con 9: ${TAGS[t].s9}</span>`, el); };
  $('syns').addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') synTip(e); });
  $('syns').addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse') hideTip(); });
  $('syns').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { synTip(e); setTimeout(hideTip, 2500); } });
  $('offerBtn').onclick = () => { if (!ACT.offer(UI.me)) Snd.no(); };
  $('menuBtn').onclick = () => hooks.menu();
  $('mini').addEventListener('pointerdown', (e) => { e.stopPropagation(); if (!UI.me || UI.paused) return; const [x, z] = miniToWorld(e); ACT.move(UI.me, x, z); addFx('ring', { x, z, r: 1, color: 0x4ade80, life: 0.4 }); });
}

/* ---------------- Joystick (Gamepad API) ----------------
   Stick izq: mover · Stick der: apuntar · X/Y/B/RB: Q/W/E/R (mantener + stick der = apuntar; soltar = lanzar)
   A: atacar al más cercano · LT: frenar · RT: ofrenda · LB: mostrar/ocultar cartas
   Cruceta ←↑→: elegir carta 1/2/3 · ↓: cambiar cartas · Start: menú · Select: mazo */
const PAD = { on: false, prev: [], moving: false, hold: null, hooks: null };
const DEAD = 0.25, PADMAP = { 2: 'Q', 3: 'W', 1: 'E', 5: 'R' };
export const padState = () => ({ on: PAD.on, moving: PAD.moving, hold: PAD.hold });
addEventListener('gamepadconnected', (e) => { PAD.on = true; document.body.classList.add('pad'); say(`🎮 Joystick conectado: stick izquierdo para moverte, X Y B RB para Q W E R, A para atacar, cruceta para elegir cartas`, 'good', 5); });
addEventListener('gamepaddisconnected', () => { PAD.on = [...(navigator.getGamepads ? navigator.getGamepads() : [])].some(Boolean); if (!PAD.on) document.body.classList.remove('pad'); say('🎮 Joystick desconectado', '', 2); });
function padTick() {
  if (!navigator.getGamepads) return;
  const gp = [...navigator.getGamepads()].find(g => g && g.connected); if (!gp) return;
  const btn = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
  const down = (i) => btn(i) && !PAD.prev[i];
  const up = (i) => !btn(i) && PAD.prev[i];
  const ax = (i) => { const v = gp.axes[i] || 0; return Math.abs(v) < DEAD ? 0 : v; };
  if (down(9) && PAD.hooks) PAD.hooks.menu();
  const me = UI.me, live = me && !UI.paused;
  // armado inicial y pantallas: la cruceta elige igual que las teclas 1 2 3; A toca el botón principal visible
  if ($('draft') && $('draft').classList.contains('show')) { [[14, 'Digit1'], [12, 'Digit2'], [15, 'Digit3']].forEach(([b, code]) => { if (down(b)) dispatchEvent(new KeyboardEvent('keydown', { code })); }); }
  else if (down(0) && (!me || UI.paused)) { const b = ['playBtn', 'resumeBtn', 'againBtn'].map(id => $(id)).find(el => el && el.offsetParent); if (b) b.click(); }
  if (live) {
    // mover
    const lx = ax(0), ly = ax(1), l = Math.hypot(lx, ly);
    if (l > 0) { const k = Math.min(1, l) / l; ACT.joy(me, lx * k, ly * k); PAD.moving = true; UI.joyOn = true; }
    else if (PAD.moving) { PAD.moving = false; UI.joyOn = false; ACT.stop(me); }
    // apuntar con el stick derecho mientras se mantiene una habilidad
    const rx = ax(2), ry = ax(3), rl = Math.min(1, Math.hypot(rx, ry));
    for (const b in PADMAP) {
      const k = PADMAP[b];
      if (down(+b)) PAD.hold = k;
      if (PAD.hold === k) { const ai = aimInfo(k); if (ai && rl > 0) { const ang = Math.atan2(rx, ry); UI.aim = { ...ai, x: ai.self ? me.x : me.x + Math.sin(ang) * ai.range * rl, z: ai.self ? me.z : me.z + Math.cos(ang) * ai.range * rl }; } else UI.aim = null; }
      if (up(+b) && PAD.hold === k) { PAD.hold = null; if (UI.aim) castAt(k, UI.aim.x, UI.aim.z); else { const [x, z, t] = autoAim(k); castAt(k, x, z, t); } UI.aim = null; }
    }
    if (down(0)) { const hs = heroes().filter(x => x.team !== me.team && !x.dead && x.invisT <= 0 && dist(x, me) < me.range + 5).sort((a, b) => a.hp - b.hp); const t = hs[0] || autoTarget(me, me.range + 6); if (t) ACT.attack(me, t); }
    if (down(6)) ACT.stop(me);
    if (down(7) && !ACT.offer(me)) { say('La ofrenda se compra en tu fuente', '', 1.5); Snd.no(); }
    if (down(4)) $('cards').classList.toggle('min');
    if (down(14)) pickCard(0); if (down(12)) pickCard(1); if (down(15)) pickCard(2);
    if (down(13)) { if (ACT.reroll(me)) { cardKey = ''; Snd.card(); } else Snd.no(); }
    if (down(8)) toggleDeck();
  }
  PAD.prev = gp.buttons.map((_, i) => btn(i));
}
function toggleDeck() { hideTip(); $('deck').classList.toggle('show'); refreshDeck(); }
function updateAimPreview() { if (!aimKey || !UI.me) return; const ai = aimInfo(aimKey); const g = toGround(UI.mouse.x, UI.mouse.y); if (ai && g) UI.aim = { ...ai, x: ai.self ? UI.me.x : g[0], z: ai.self ? UI.me.z : g[1] }; }

export function uiTick(dt, realDt = dt) {
  padTick(); feelTick(realDt);
  if (UI.me) {
    const h = UI.me, tgt = h.dead ? FOUNTAIN[h.team] : h;
    R.cam.x += (tgt.x - R.cam.x) * Math.min(1, dt * 6); R.cam.z += (tgt.z + 2 - R.cam.z) * Math.min(1, dt * 6); R.cam.x = Math.max(-W + 13, Math.min(W - 13, R.cam.x)); R.cam.z = Math.max(-H + 6, Math.min(H - 9, R.cam.z));
    updateHUD(); updateCards();
    $('cardsMin').style.display = h.pending.length && $('cards').classList.contains('min') ? 'block' : 'none';
    $('cardsMin').textContent = `🃏 ${h.pending.length} carta${h.pending.length > 1 ? 's' : ''} para elegir`;
  }
  drawOverlay(dt);
  UI.mmT = (UI.mmT || 0) - dt; if (UI.mmT <= 0 && UI.me) { UI.mmT = 0.15; drawMini(); }
  if ($('deck').classList.contains('show')) { UI.dkT = (UI.dkT || 0) - dt; if (UI.dkT <= 0) { UI.dkT = 1; refreshDeck(); } }
}
export function resetUI() { cardKey = ''; hudKey = ''; deckKey = ''; floats.length = 0; $('end').classList.remove('show'); $('deck').classList.remove('show'); $('cards').classList.remove('show'); $('msgs').innerHTML = ''; UI.aim = null; aimKey = null; }
