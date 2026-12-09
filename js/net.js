// Arena de Cartas · juego online con amigos (etapa 1: sin servidor propio)
// El navegador del anfitrión corre la partida; los amigos mandan sus órdenes y reciben lo que pasa ~10 veces por segundo.
// Conexión: PeerJS (navegador a navegador). Para pruebas locales: ?local=1 usa BroadcastChannel (pestañas del mismo navegador).
import { MINIONS } from './data.js';
import * as S from './sim.js';
const { G } = S;

export const NET = { role: null, code: '', name: '', peers: new Map(), conn: null, ready: false, onMsg: null, onStatus: null, snapT: 0, snapN: 0, evBuf: [], feedbacks: [], drafting: new Map() };
const LOCAL = typeof location !== 'undefined' && /[?&]local=1/.test(location.search);
const WORDS = ['TIGRE', 'PUMA', 'COLOSO', 'SIERPE', 'RAYO', 'FUEGO', 'HIELO', 'LOBO', 'HALCON', 'ROCA', 'TORRE', 'ARENA'];
export const newCode = () => WORDS[(Math.random() * WORDS.length) | 0] + (10 + ((Math.random() * 89) | 0));
const pid = (code) => 'arenacartas-' + code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const status = (t, bad) => NET.onStatus && NET.onStatus(t, bad);
// identificador de este dispositivo: sirve para volver a entrar a la partida si se corta la conexión
NET.token = (() => { let t = ''; try { t = localStorage.getItem('arenaCartas.token') || ''; } catch (e) {} if (!t) { t = Math.random().toString(36).slice(2, 12); try { localStorage.setItem('arenaCartas.token', t); } catch (e) {} } return t; })();
NET.lost = new Map();

/* ---------------- Transporte ---------------- */
function localHost(code, onConn) {
  const bc = new BroadcastChannel(pid(code)), conns = new Map();
  bc.onmessage = (ev) => { const m = ev.data; if (m.to !== 'host') return;
    let c = conns.get(m.from); if (!c) { c = mkLocalConn(bc, 'host', m.from); conns.set(m.from, c); onConn(c); }
    if (m.bye) { c._close(); conns.delete(m.from); return; } c._data(m.data); };
  return { destroy() { for (const c of conns.values()) c.send({ t: 'bye', msg: 'El anfitrión cerró la sala' }); bc.close(); } };
}
function mkLocalConn(bc, me, other) { const h = {}; const c = { peer: other, open: true, send: (d) => bc.postMessage({ from: me, to: other, data: d }), on: (ev, f) => { h[ev] = f; if (ev === 'open') setTimeout(f, 0); }, close: () => { bc.postMessage({ from: me, to: other, bye: true }); }, _data: (d) => h.data && h.data(d), _close: () => h.close && h.close() }; return c; }
function localJoin(code) { const bc = new BroadcastChannel(pid(code)), me = 'c' + Math.random().toString(36).slice(2, 8); const c = mkLocalConn(bc, me, 'host'); bc.onmessage = (ev) => { const m = ev.data; if (m.to !== me) return; if (m.bye) return c._close(); c._data(m.data); }; return c; }

function peerOpts() { return { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } }; }
export function hostRoom(code, name) {
  NET.role = 'host'; NET.code = code; NET.name = name; NET.peers.clear();
  const onConn = (c) => {
    c.on('data', (d) => hostData(c, d));
    c.on('close', () => { const p = NET.peers.get(c.peer); NET.peers.delete(c.peer); if (p) { if (p.hero) { const h = G.byId.get(p.hero); if (h) { h.isPlayer = false; h.remote = null; } if (G.started && !G.over && p.token) NET.lost.set(p.token, { hero: p.hero, name: p.name }); } NET.onMsg && NET.onMsg({ t: 'left', name: p.name }); lobbyBroadcast(); } });
  };
  if (LOCAL) { NET.tr = localHost(code, onConn); status('Sala abierta (modo prueba local)'); return; }
  if (!window.Peer) { status('No se cargó la librería de conexión', true); return; }
  const peer = new window.Peer(pid(code), peerOpts()); NET.tr = peer;
  peer.on('open', () => status('Sala abierta. Pasales el código a tus amigos.'));
  peer.on('connection', (c) => { c.on('open', () => onConn(c)); });
  peer.on('error', (e) => status(e.type === 'unavailable-id' ? 'Ese código ya está en uso: probá crear otra sala' : 'Error de conexión: ' + (e.type || e.message), true));
}
export function joinRoom(code, name) {
  NET.role = 'client'; NET.code = code; NET.name = name;
  const wire = (c) => { NET.conn = c; NET.gotBye = false; c.on('open', () => { c.send({ t: 'hello', name, token: NET.token }); status(NET.rejoining ? 'Reconectado, volviendo a la partida…' : 'Conectado. Esperando que el anfitrión empiece…'); }); c.on('data', (d) => { if (d.t === 'bye') NET.gotBye = true; NET.onMsg && NET.onMsg(d); }); c.on('close', () => { if (NET.conn !== c || NET.leaving) return; NET.onMsg && NET.onMsg(NET.gotBye || !G.started ? { t: 'bye', msg: 'Se cortó la conexión con el anfitrión' } : { t: 'lost' }); }); };
  if (LOCAL) { wire(localJoin(code)); return; }
  if (!window.Peer) { status('No se cargó la librería de conexión', true); return; }
  const peer = new window.Peer(peerOpts()); NET.tr = peer;
  peer.on('open', () => { status('Buscando la sala…'); const c = peer.connect(pid(code), { reliable: true, serialization: 'json' }); wire(c); setTimeout(() => { if (!c.open) status('No encuentro la sala. Revisá el código o que el anfitrión siga conectado.', true); }, 9000); });
  peer.on('error', (e) => status(e.type === 'peer-unavailable' ? 'No existe una sala con ese código' : 'Error de conexión: ' + (e.type || e.message), true));
}
// reintentar la conexión con la misma sala (hasta ~30 s)
export function rejoin(onFail) {
  if (NET.role !== 'client') return; NET.rejoining = (NET.rejoining || 0) + 1;
  if (NET.rejoining > 10) { NET.rejoining = 0; onFail && onFail(); return; }
  try { if (NET.tr && NET.tr.destroy) NET.tr.destroy(); } catch (e) {}
  joinRoom(NET.code, NET.name);
}
export function leave() { NET.leaving = true; setTimeout(() => { NET.leaving = false; }, 500); try { if (NET.role === 'client' && NET.conn) NET.conn.close(); if (NET.tr && NET.tr.destroy) NET.tr.destroy(); } catch (e) {} NET.role = null; NET.peers.clear(); NET.conn = null; }
const sendTo = (c, d) => { try { if (c.open !== false) { c.send(d); if (d.t === 'snap') { NET.bytes = (NET.bytes || 0) + JSON.stringify(d).length; NET.snaps = (NET.snaps || 0) + 1; } } } catch (e) {} };
export const isClient = () => NET.role === 'client';
export const isHost = () => NET.role === 'host';

/* ---------------- Anfitrión ---------------- */
export function lobbyPlayers() { return [{ name: NET.name + ' (anfitrión)' }, ...[...NET.peers.values()].map(p => ({ name: p.name }))]; }
function lobbyBroadcast() { const list = lobbyPlayers(); for (const p of NET.peers.values()) sendTo(p.c, { t: 'lobby', players: list }); NET.onMsg && NET.onMsg({ t: 'lobby', players: list }); }
function hostData(c, d) {
  if (d.t === 'hello' && G.started && d.token && NET.lost.has(d.token)) { // vuelve un amigo que se había caído
    const L = NET.lost.get(d.token); NET.lost.delete(d.token); const h = G.byId.get(L.hero);
    if (h && !G.over) { h.isPlayer = true; h.remote = c.peer; NET.peers.set(c.peer, { c, name: L.name, hero: h.id, token: d.token }); sendTo(c, { t: 'start', mode: G.mode, seed: G.seed, hero: h.id, rejoin: 1 }); NET.snapN = 0; NET.onMsg && NET.onMsg({ t: 'back', name: L.name }); lobbyBroadcast(); return; } }
  if (d.t === 'hello') { if (NET.peers.size >= 9 || G.started) { sendTo(c, { t: 'bye', msg: G.started ? 'La partida ya empezó' : 'La sala está llena' }); return; } NET.peers.set(c.peer, { c, name: String(d.name || 'Amigo').slice(0, 16), hero: null, token: d.token || '' }); lobbyBroadcast(); return; }
  const p = NET.peers.get(c.peer); if (!p) return;
  if (d.t === 'fb') { NET.feedbacks.push({ name: p.name, ...d.fb }); NET.onMsg && NET.onMsg({ t: 'fb', n: NET.feedbacks.length }); return; }
  if (d.t !== 'cmd' || !p.hero) return;
  const h = G.byId.get(p.hero); if (!h || h.kind !== 'hero') return;
  applyCmd(h, d.c, p);
}
function applyCmd(h, c, p) {
  const T = (id) => (id ? G.byId.get(id) : null);
  switch (c.a) {
    case 'move': S.orderMove(h, +c.x, +c.z); break;
    case 'amove': S.orderAMove(h, +c.x, +c.z); break;
    case 'attack': { const t = T(c.id); if (t) S.orderAttack(h, t); break; }
    case 'stop': S.orderStop(h); break;
    case 'joy': h.order = { type: 'joy', x: +c.x, z: +c.z }; break;
    case 'cast': S.cast(h, c.k, +c.x, +c.z, T(c.t)); break;
    case 'choose': S.choose(h, c.i | 0); break;
    case 'reroll': S.reroll(h); break;
    case 'skip': S.skipChoice(h); break;
    case 'offer': S.buyOffer(h); break;
    case 'draft': { const st = NET.drafting.get(h.id); if (st == null || !st.opts.includes(c.id)) break; S.draftPick(h, c.id); st.step++; if (st.step >= 3) { NET.drafting.delete(h.id); NET.onMsg && NET.onMsg({ t: 'drafted' }); } else { st.opts = S.draftOptions(h, st.step); sendTo(p.c, { t: 'draft', step: st.step, options: st.opts }); } break; }
  }
}
// Reparte a los jugadores en héroes. mixed: equipos mezclados; si no, todos juntos contra bots
export function assignHeroes(meHero, mixed) {
  const list = [...NET.peers.values()];
  const free = [0, 1].map(t => S.heroes().filter(h => h.team === t && h !== meHero));
  list.forEach((p, i) => { const team = mixed ? (i % 2 === 0 ? 1 : 0) : 0; const pool = free[team].length ? free[team] : free[1 - team]; const h = pool.shift(); if (!h) return; h.isPlayer = true; h.remote = p.c.peer; h.pname = p.name; h.cards = []; h.pending = []; S.rebuild(h); h.hp = h.maxHp; p.hero = h.id; });
  meHero.pname = NET.name;
}
export function startClients(mode, seed, withDraft) {
  NET.lastEnt = new Map(); NET.snapN = 0;
  for (const p of NET.peers.values()) {
    if (!p.hero) continue; sendTo(p.c, { t: 'start', mode, seed, hero: p.hero });
    const h = G.byId.get(p.hero);
    if (withDraft) { const opts = S.draftOptions(h, 0); NET.drafting.set(h.id, { step: 0, opts, p }); sendTo(p.c, { t: 'draft', step: 0, options: opts }); }
  }
}
export function autoDraftPending() { for (const [id, st] of NET.drafting) { const h = G.byId.get(id); if (h) { while (st.step < 3) { S.draftPick(h, st.opts[0]); st.step++; if (st.step < 3) st.opts = S.draftOptions(h, st.step); } sendTo(st.p.c, { t: 'draft', step: 3, options: [] }); } } NET.drafting.clear(); }

const KC = { hero: 0, minion: 1, tower: 2, core: 3, neutral: 4 };
const r1 = (v) => Math.round(v * 10) / 10;
function entSnap(e, full) {
  const a = [e.id, KC[e.kind], e.team, r1(e.x), r1(e.z), Math.round((e.face || 0) * 100) / 100, Math.round(e.hp), Math.round(e.maxHp), Math.round(e.shield || 0)];
  const st = Object.keys(e.statuses || {});
  if (e.kind === 'hero') a.push({ lv: e.level, d: e.dead ? 1 : 0, rt: e.dead ? Math.ceil(e.respawnT) : 0, inv: e.invisT > 0 ? 1 : 0, un: e.untargetable ? 1 : 0, st, ar: e.arch, fo: e.form, tg: e.tagN, k: e.kills, dd: e.deaths, as: e.assists, n: e.pname || '', h: e.isPlayer ? 1 : 0, cs: e.cs, ...(full ? { c: e.cards } : {}) });
  else if (e.kind === 'minion') a.push({ ty: e.type, sm: e.summon ? 1 : 0, st: st.length ? st : undefined });
  else if (e.kind === 'tower') a.push({ ti: e.tier, ln: e.lane });
  else if (e.kind === 'neutral') a.push({ b: e.boss ? 1 : 0, sp: e.sierpe ? 1 : 0, tg: e.tag, st: st.length ? st : undefined });
  return a;
}
function meSnap(h) {
  const e = h.pending[0]; let pend = null;
  if (e) { S.currentChoice(h); pend = { kind: e.kind, options: e.options, tag: e.tag, victim: e.victim, sierpe: e.sierpe }; }
  const st = S.effStats(h), ab = {};
  for (const k in h.abil) { const A = h.abil[k]; ab[k] = [r1(A.cd), A.charges, A.maxCharges, r1(A.fullCd || A.def.cd)]; }
  return { lv: h.level, xp: Math.round(h.xp), gold: Math.floor(h.gold), cards: h.cards, pend, pn: h.pending.length, ab, st: [r1(st.dmg), Math.round(st.as * 100) / 100, Math.round(st.armor), r1(st.ms), Math.round(st.crit * 100) / 100, Math.round(st.ls * 100) / 100], rr: h.rerolls, of: h.offers || 0 };
}
export function hostTick(dt) {
  if (!isHost() || !G.started) return;
  NET.evBuf.push(...G.events.filter(ev => ev.type !== 'death' || ev.kind !== 'minion' || Math.random() < 0.5));
  NET.snapT -= dt; if (NET.snapT > 0) return; NET.snapT = 0.1; NET.snapN++;
  const full = NET.snapN % 10 === 1;
  // solo mandamos lo que cambió desde la última vez; cada 1 s va todo completo
  const E = [], seen = new Set(), last = NET.lastEnt || (NET.lastEnt = new Map());
  for (const e of G.ents) { if (e.dead && e.kind !== 'hero') continue; const a = entSnap(e, full), k = JSON.stringify(a), kx = JSON.stringify(a[9]); seen.add(e.id);
    const prev = last.get(e.id); if (full || !prev || prev.k !== k) { if (!full && prev && prev.kx === kx) a.length = 9; E.push(a); } last.set(e.id, { k, kx }); } // sin cambios en los datos extra: no se repiten
  const R = []; for (const id of last.keys()) if (!seen.has(id)) { R.push(id); last.delete(id); }
  const base = { t: 'snap', time: r1(G.time), sudden: G.sudden ? 1 : 0, over: G.over ? 1 : 0, win: G.winner, teams: G.teams.map(t => [t.kills, t.towers, Math.ceil(t.push), t.sierpe]), W: [G.warned.boss ? 1 : 0, G.warned.sierpe ? 1 : 0],
    E, R, d: full ? 0 : 1,
    S: G.shots.slice(0, 120).map(s => [r1(s.x), r1(s.z), s.tower ? 2 : s.homing ? 1 : 0, s.width || 0.6, s.tags && s.tags[0] || '']),
    Z: G.zones.slice(0, 60).map(z => [r1(z.x), r1(z.z), r1(z.r), z.team, z.trap ? 1 : 0, z.tags && z.tags[0] || '']),
    W: (G.walls || []).map(w => [r1(w.x1), r1(w.z1), r1(w.x2), r1(w.z2), r1(w.t), w.tags && w.tags[0] || '']),
    A: G.altars.map(a => [a.state, a.tag, a.warned ? 1 : 0]), ev: NET.evBuf.splice(0), ...(G.over ? { stats: { evolutions: G.stats.evolutions, reactions: G.stats.reactions, steals: G.stats.steals } } : {}) };
  for (const p of NET.peers.values()) { if (!p.hero) continue; const h = G.byId.get(p.hero); if (h) sendTo(p.c, { ...base, me: meSnap(h) }); }
}

/* ---------------- Cliente ---------------- */
const KN = ['hero', 'minion', 'tower', 'core', 'neutral'];
export function clientApply(m, me) {
  G.time = m.time; G.sudden = !!m.sudden; G.teams = m.teams.map((t, i) => ({ team: i, kills: t[0], towers: t[1], push: t[2] || 0, sierpe: t[3] || 0 })); if (m.W) G.warned = { boss: !!m.W[0], sierpe: !!m.W[1] };
  const seen = new Set(), list = [];
  for (const a of m.E) {
    const [id, kc, team, x, z, face, hp, maxHp, shield] = a, hasX = a.length > 9, x2 = a[9] || {}; seen.add(id);
    let e = G.byId.get(id);
    if (!e) { e = { id, kind: KN[kc], team, x, z, tx: x, tz: z, vx: 0, vz: 0, face, statuses: {}, hitFlash: 0, anim: 0, atkAnim: 0, cards: [], tagN: {} }; G.byId.set(id, e); }
    if (e.hp > hp + 1) e.hitFlash = 1;
    Object.assign(e, { team, tx: x, tz: z, face, hp, maxHp, shield });
    if (!hasX) { list.push(e); continue; }
    e.statuses = {}; for (const s of x2.st || []) e.statuses[s] = { t: 1 };
    if (e.kind === 'hero') { Object.assign(e, { level: x2.lv, dead: !!x2.d, respawnT: x2.rt, invisT: x2.inv ? 1 : 0, untargetable: !!x2.un, arch: x2.ar, form: x2.fo, tagN: x2.tg || {}, kills: x2.k, deaths: x2.dd, assists: x2.as, pname: x2.n, human: !!x2.h, cs: x2.cs, radius: 0.6 }); if (x2.c) e.cards = x2.c; }
    else if (e.kind === 'minion') { e.type = x2.ty; e.summon = !!x2.sm; e.radius = (MINIONS[e.type] || {}).radius || 0.45; }
    else if (e.kind === 'tower') { e.tier = x2.ti; e.lane = x2.ln; e.radius = 1.3; }
    else if (e.kind === 'core') e.radius = 2.6;
    else if (e.kind === 'neutral') { e.boss = !!x2.b; e.sierpe = !!x2.sp; e.tag = x2.tg; e.radius = e.boss ? 1.8 : e.sierpe ? 1.4 : 0.7; }
    list.push(e);
  }
  if (m.d) { for (const id of m.R || []) G.byId.delete(id); G.ents.length = 0; for (const e of G.byId.values()) if (e.kind) G.ents.push(e); }
  else { for (const [id] of G.byId) if (!seen.has(id)) G.byId.delete(id); G.ents.length = 0; G.ents.push(...list); }
  G.shots = m.S.map(s => ({ x: s[0], z: s[1], tower: s[2] === 2, homing: s[2] === 1 ? 1 : 0, width: s[3], tags: s[4] ? [s[4]] : [] }));
  G.zones = m.Z.map(z => ({ x: z[0], z: z[1], r: z[2], team: z[3], trap: !!z[4], tags: z[5] ? [z[5]] : [] }));
  G.walls = m.W.map(w => ({ x1: w[0], z1: w[1], x2: w[2], z2: w[3], t: w[4], tags: w[5] ? [w[5]] : [] }));
  m.A.forEach((a, i) => { if (G.altars[i]) { G.altars[i].state = a[0]; G.altars[i].tag = a[1]; G.altars[i].warned = !!a[2]; } });
  G.events.push(...m.ev);
  if (m.over) { G.over = true; G.winner = m.win; if (m.stats) G.stats = { ...G.stats, ...m.stats }; }
  // mi héroe: datos privados
  const h = G.byId.get(me.id); if (!h) return null;
  const P = m.me, rebuildNeeded = !h._built || h.level !== P.lv || (h.cards || []).length !== P.cards.length;
  Object.assign(h, { level: P.lv, xp: P.xp, gold: P.gold, cards: P.cards, rerolls: P.rr, offers: P.of, netSt: { dmg: P.st[0], as: P.st[1], armor: P.st[2], ms: P.st[3], crit: P.st[4], ls: P.st[5] } });
  if (rebuildNeeded) { const hp = h.hp; h.abil = h.abil || {}; h.buffs = []; S.rebuild(h); h.hp = hp; h._built = true; }
  for (const k in P.ab) { const A = h.abil[k]; if (A) [A.cd, A.charges, A.maxCharges, A.fullCd] = P.ab[k]; }
  h.pending = P.pend ? [P.pend, ...Array(Math.max(0, P.pn - 1)).fill(0).map(() => ({ kind: 'level', options: [] }))] : [];
  return h;
}
export function clientSmooth(dt) {
  const k = Math.min(1, dt * 12);
  for (const e of G.ents) { if (e.tx === undefined) continue; const dx = e.tx - e.x, dz = e.tz - e.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) { e.x = e.tx; e.z = e.tz; } else { e.x += dx * k; e.z += dz * k; } e.vx = dx * 6; e.vz = dz * 6; if (Math.hypot(e.vx, e.vz) > 0.3) e.anim = (e.anim || 0) + dt * 9; e.hitFlash = Math.max(0, (e.hitFlash || 0) - dt * 5); }
  S.hashBuild();
}
export function send(d) { if (NET.conn) sendTo(NET.conn, d); }

// Acciones del jugador: en el cliente se mandan al anfitrión; si no, van directo a la partida
export const ACT = {
  cast: (h, k, x, z, t) => { if (isClient()) { send({ t: 'cmd', c: { a: 'cast', k, x, z, t: t && t.id } }); const A = h.abil[k]; if (A) A.charges = Math.max(0, A.charges - 1); return true; } return S.cast(h, k, x, z, t); },
  move: (h, x, z) => isClient() ? send({ t: 'cmd', c: { a: 'move', x, z } }) : S.orderMove(h, x, z),
  amove: (h, x, z) => isClient() ? send({ t: 'cmd', c: { a: 'amove', x, z } }) : S.orderAMove(h, x, z),
  attack: (h, t) => isClient() ? send({ t: 'cmd', c: { a: 'attack', id: t.id } }) : S.orderAttack(h, t),
  stop: (h) => isClient() ? send({ t: 'cmd', c: { a: 'stop' } }) : S.orderStop(h),
  joy: (h, x, z) => { if (isClient()) { const now = performance.now(); if (now - (ACT._jt || 0) > 90) { ACT._jt = now; send({ t: 'cmd', c: { a: 'joy', x, z } }); } } else h.order = { type: 'joy', x, z }; },
  choose: (h, i) => { if (isClient()) { const e = h.pending[0]; const id = e && e.options[i]; if (!id) return null; send({ t: 'cmd', c: { a: 'choose', i } }); h.pending.shift(); return id; } return S.choose(h, i); },
  reroll: (h) => { if (isClient()) { send({ t: 'cmd', c: { a: 'reroll' } }); return true; } return S.reroll(h); },
  skip: (h) => isClient() ? (send({ t: 'cmd', c: { a: 'skip' } }), h.pending.shift()) : S.skipChoice(h),
  offer: (h) => { if (isClient()) { if (Math.hypot(h.x - S.FOUNTAIN[h.team].x, h.z - S.FOUNTAIN[h.team].z) > 9 || h.gold < S.offerCostOf(h)) return false; send({ t: 'cmd', c: { a: 'offer' } }); return true; } return S.buyOffer(h); },
};
