// Arena de Cartas · arranque y bucle principal
import { P, ARCHETYPES } from './data.js';
import { G, newGame, step, heroes } from './sim.js';
import * as SIM from './sim.js';
import { aiTick } from './ai.js';
import { R, initRender, render, resetWorld, toScreen } from './render.js';
import { UI, initInput, uiTick, handleEvents, resetUI, Snd, cardHTML, say, FEEL, feel } from './ui.js';
import { initLab, labTick, teleStart, TELE } from './lab.js';
import * as LABM from './lab.js';
import { CARDS } from './cards.js';
import * as NETM from './net.js';
import qrcode from '../lib/qrcode.mjs';
const { NET } = NETM;

export const VERSION = 'A-010';
const $ = (id) => document.getElementById(id);
let acc = 0, last = performance.now(), chosen = 'guerrero', diff = 'normal', demo = true, mode = 'creacion', draftStep = -1, draftOpts = [];
const STEP = 1 / 30;
const DIFF = { facil: { aiAim: 0.55, aiAggro: 0.8 }, normal: { aiAim: 0.8, aiAggro: 1 }, dificil: { aiAim: 0.95, aiAggro: 1.25 } };

if (UI.touch) document.body.classList.add('touch');
initRender($('game'));
initInput({ menu: togglePause });
initLab({ me: () => UI.me, beforeSim: () => { UI.paused = true; demo = false; $('start').classList.remove('show'); $('pause').classList.remove('show'); }, afterSim: () => { startDemo(); $('start').classList.add('show'); } });

// Pantalla de inicio: elegir arquetipo
$('archs').innerHTML = Object.entries(ARCHETYPES).filter(([k]) => k !== 'creado').map(([k, a]) => `<button class="arch ${k === chosen ? 'on' : ''}" data-a="${k}"><span class="ai">${a.icon}</span><b>${a.name}</b><small>${a.desc}</small></button>`).join('');
$('archs').addEventListener('click', (e) => { const b = e.target.closest('.arch'); if (!b) return; chosen = b.dataset.a; for (const x of $('archs').children) x.classList.toggle('on', x === b); });
$('modes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; for (const x of $('modes').children) x.classList.toggle('on', x === b); $('archs').style.display = mode === 'clasico' ? '' : 'none'; $('creaInfo').style.display = mode === 'creacion' ? '' : 'none'; });
$('archs').style.display = 'none';
$('diff').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; diff = b.dataset.d; for (const x of $('diff').children) x.classList.toggle('on', x === b); });
$('cardCount').textContent = CARDS.length; $('verTxt').textContent = VERSION; $('ver').textContent = 'versión ' + VERSION;

const DRAFT_T = ['1 de 3 · Tu primera habilidad (Q)', '2 de 3 · Tu pasiva (siempre activa)', '3 de 3 · La forma de tu cuerpo'];
function showDraft(opts) {
  draftOpts = opts || SIM.draftOptions(UI.me, draftStep);
  $('draftTitle').textContent = DRAFT_T[draftStep];
  $('draftCards').innerHTML = draftOpts.map((id, i) => cardHTML(id, i)).join('');
  $('draftMine').innerHTML = UI.me && UI.me.cards.length ? 'Ya elegiste: ' + UI.me.cards.map(id => SIM.CARD_REF[id].icon + ' ' + SIM.CARD_REF[id].name).join(' · ') : '';
  $('draft').classList.add('show');
}
function draftPick(i) {
  if (draftStep < 0 || !draftOpts[i]) return;
  if (NETM.isClient()) { // online: la elección la aplica el anfitrión, que manda las próximas opciones
    const id = draftOpts[i]; NETM.send({ t: 'cmd', c: { a: 'draft', id } }); Snd.card(); draftStep++; draftOpts = []; if (UI.draftHero) try { SIM.draftPick(UI.draftHero, id); } catch (e) {}
    $('draftCards').innerHTML = draftStep >= 3 ? '<p>✅ ¡Listo! Esperando a los demás jugadores…</p>' : '<p>…</p>';
    return;
  }
  SIM.draftPick(UI.me, draftOpts[i]); Snd.card(); draftStep++;
  if (draftStep >= 3) {
    draftStep = -1;
    if (NETM.isHost() && NET.drafting.size) { $('draftTitle').textContent = 'Esperando a que tus amigos terminen de armar…'; $('draftCards').innerHTML = '<p>Si tardan más de 40 s, se les arma solo.</p>'; $('draftMine').innerHTML = ''; waitT = 40; return; }
    $('draft').classList.remove('show'); UI.paused = false; say('✨ ¡Listo! Cada nivel vas a sumar más cartas: habilidades W, E y la definitiva R en el nivel 6', 'gold', 5); return;
  }
  showDraft();
}
let waitT = 0;
function allDrafted() { if (draftStep < 0 && NETM.isHost() && $('draft').classList.contains('show') && !NET.drafting.size) { $('draft').classList.remove('show'); UI.paused = false; say('✨ ¡Todos listos! A jugar', 'gold', 4); } }
$('draftCards').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) draftPick(+c.dataset.i); });
addEventListener('keydown', (e) => { if (draftStep >= 0 && /^Digit[123]$/.test(e.code)) { e.stopImmediatePropagation(); draftPick(+e.code.slice(-1) - 1); } }, true);
function start(online = null) {
  keepAwake(); phoneScreen();
  Object.assign(P, DIFF[diff]);
  if (online) mode = 'creacion';
  const seed = (Math.random() * 1e9) | 0;
  newGame(mode === 'creacion' ? { mode: 'creacion', human: true, seed } : { player: chosen, seed });
  resetWorld(); resetUI();
  UI.me = heroes().find(h => h.isPlayer); UI.me.isMe = true; demo = false; R.revealAll = false; G.started = true;
  if (online) { NETM.assignHeroes(UI.me, online.mixed); NETM.startClients('creacion', seed, true); $('lobby').classList.remove('show'); }
  R.cam.x = UI.me.x; R.cam.z = UI.me.z; R.cam.zoom = UI.touch ? 1.15 : 1.25;
  $('start').classList.remove('show'); $('pause').classList.remove('show'); $('end').classList.remove('show');
  UI.paused = false; acc = 0; teleStart({ version: VERSION, arch: mode === 'creacion' ? 'creacion' : chosen, mode, diff });
  if (mode === 'creacion') { UI.paused = true; draftStep = 0; showDraft(); }
}
function startDemo() { newGame({ seed: 7, mode: 'creacion' }); draftStep = -1; $('draft').classList.remove('show'); resetWorld(); resetUI(); UI.me = null; demo = true; R.revealAll = true; R.cam.zoom = 1.4; }
function togglePause() { if (draftStep >= 0 || NET.role) return; if ($('start').classList.contains('show') || $('end').classList.contains('show')) return; UI.paused = !UI.paused; $('pause').classList.toggle('show', UI.paused); }
$('playBtn').onclick = () => { Snd.init(); start(); };
$('againBtn').onclick = () => { if (NET.role) NETM.leave(); fbScore = 0; $('fbSend').textContent = 'Enviar opinión'; $('fbSend').disabled = false; $('fbText').value = ''; for (const x of $('fbFace').children) x.classList.remove('on'); $('end').classList.remove('show'); $('start').classList.add('show'); startDemo(); };
$('resumeBtn').onclick = togglePause;
$('restartBtn').onclick = () => { $('pause').classList.remove('show'); $('start').classList.add('show'); startDemo(); UI.paused = true; };
$('shakeBtn').textContent = 'Temblor de pantalla: ' + (FEEL.strength ? 'sí' : 'no');
$('shakeBtn').onclick = () => { FEEL.strength = FEEL.strength ? 0 : 1; try { localStorage.setItem('arenaCartas.temblor', String(FEEL.strength)); } catch (e) {} $('shakeBtn').textContent = 'Temblor de pantalla: ' + (FEEL.strength ? 'sí' : 'no'); };
$('soundBtn').onclick = () => { Snd.on = !Snd.on; $('soundBtn').textContent = 'Sonido: ' + (Snd.on ? 'sí' : 'no'); };
startDemo();


function simulate(dt) {
  acc += dt * P.gameSpeed; let n = 0;
  while (acc >= STEP && n++ < 10) { step(STEP); for (const h of heroes()) if (!h.isPlayer) aiTick(h, STEP); acc -= STEP; }
  if (n >= 10) acc = 0;
  NETM.hostTick(dt);
}
/* ---------------- Celular y navegador ---------------- */
// Si el anfitrión cambia de pestaña o de app, el navegador frena el dibujo a 1 cuadro por segundo.
// Un temporizador en un Worker sigue marcando el ritmo y la partida no se frena para los amigos.
let bgLast = 0;
try {
  const wk = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })));
  wk.onmessage = () => { const now = performance.now(), dt = Math.min(0.1, (now - (bgLast || now)) / 1000); bgLast = now;
    if ((document.hidden || now - last > 250) && NETM.isHost() && G.started && !G.over && !UI.paused && UI.me) { simulate(dt); G.events.length = 0; } };
} catch (e) {}
// Pantalla siempre encendida mientras jugás (si el navegador lo permite)
let wake = null;
async function keepAwake() { try { if (navigator.wakeLock && !wake && document.visibilityState === 'visible') { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (!NET.role && UI.me && !UI.paused && !G.over && draftStep < 0) togglePause(); } // contra bots: se pausa sola
  else if (UI.me && !G.over) keepAwake();
});
// Celular: pantalla completa y horizontal al empezar
async function phoneScreen() { if (!UI.touch) return; try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) {} try { await screen.orientation.lock('landscape'); } catch (e) {} }
// Si la placa de video se reinicia, avisamos y three.js recupera los gráficos
$('game').addEventListener('webglcontextlost', () => say('⚠ Se reinició la placa de video: recuperando los gráficos…', 'bad', 4));
$('game').addEventListener('webglcontextrestored', () => say('✅ Gráficos recuperados', 'good', 2));

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (NETM.isClient()) { if (UI.me) { NETM.clientSmooth(dt); handleEvents(); } }
  else if (!UI.paused && UI.me) { simulate(dt); handleEvents(); } else if (NETM.isHost() && G.started && G.over) { NETM.hostTick(dt); } else if (demo && $('start').classList.contains('show')) {
    step(STEP); for (const h of heroes()) aiTick(h, STEP); G.events.length = 0; if (G.over) startDemo();
    const hs = heroes().filter(h => !h.dead); const c = hs.length ? hs[Math.floor(now / 6000) % hs.length] : null;
    if (c) { R.cam.x += (c.x - R.cam.x) * 0.02; R.cam.z += (c.z - R.cam.z) * 0.02; }
  }
  if (waitT > 0) { waitT -= dt; if (waitT <= 0 && NET.drafting.size) NETM.autoDraftPending(); allDrafted(); }
  uiTick(UI.paused && !NETM.isClient() ? 0 : dt, dt); labTick(UI.me);
  render(dt * (UI.renderScale ?? 1), UI);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------------- Jugar con amigos ---------------- */
const lob = (t, bad) => { $('lobStatus').textContent = t; $('lobStatus').className = bad ? 'bad' : ''; };
NET.onStatus = lob;
let mixed = true;
function lobbyList(players) { $('lobPlayers').innerHTML = players.map((p, i) => `<li>${i === 0 ? '👑' : '🙂'} ${p.name.replace(/</g, '')}</li>`).join('') + `<li class="small">Los lugares que falten los ocupan bots (10 en total).</li>`; }
$('friendsBtn').onclick = () => { $('start').classList.remove('show'); $('lobby').classList.add('show'); try { $('lobName').value = localStorage.getItem('arenaCartas.nombre') || ''; } catch (e) {} };
$('lobBack').onclick = () => { NETM.leave(); $('lobby').classList.remove('show'); $('start').classList.add('show'); $('lobHost').style.display = 'none'; $('lobJoinBox').style.display = 'none'; $('lobMain').style.display = ''; lob(''); };
const myName = () => { const n = ($('lobName').value || '').trim().slice(0, 16) || 'Jugador'; try { localStorage.setItem('arenaCartas.nombre', n); } catch (e) {} return n; };
async function roomLink(code) { // link para unirse: en tu PC usa la dirección del wifi; publicado en internet usa la dirección de la página
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  let base = location.origin + location.pathname.replace(/index\.html$/, '');
  if (local) { try { const r = await (await fetch('/ip', { cache: 'no-store' })).json(); if (r.ip && r.ip !== '127.0.0.1') base = `http://${r.ip}:${r.port}/`; } catch (e) {} }
  return base + '?sala=' + code + (/[?&]local=1/.test(location.search) ? '&local=1' : '');
}
async function showQR(code) {
  const url = await roomLink(code); $('lobLink').value = url;
  try { const q = qrcode(0, 'M'); q.addData(url); q.make(); $('lobQR').innerHTML = q.createSvgTag({ cellSize: 5, margin: 2 }); } catch (e) { $('lobQR').textContent = ''; }
}
$('lobCopy').onclick = async () => { try { await navigator.clipboard.writeText($('lobLink').value); $('lobCopy').textContent = '¡Copiado!'; } catch (e) { $('lobLink').select(); } };
$('lobCreate').onclick = () => { Snd.init(); const code = NETM.newCode(); NETM.hostRoom(code, myName()); $('lobCode').textContent = code; $('lobMain').style.display = 'none'; $('lobHost').style.display = ''; lobbyList(NETM.lobbyPlayers()); showQR(code); };
$('lobJoin').onclick = () => { $('lobMain').style.display = 'none'; $('lobJoinBox').style.display = ''; };
$('lobGo').onclick = () => { Snd.init(); phoneScreen(); const code = ($('lobCodeIn').value || '').trim().toUpperCase(); if (!code) return lob('Escribí el código de la sala', true); NETM.joinRoom(code, myName()); };
$('lobMixed').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; mixed = b.dataset.x === '1'; for (const x of $('lobMixed').children) x.classList.toggle('on', x === b); };
$('lobStart').onclick = () => { start({ mixed }); };
NET.onMsg = (m) => {
  if (m.t === 'lobby') { lobbyList(m.players); if (NETM.isClient()) lob(`En la sala con ${m.players.length - 1} amigo(s). Esperando que el anfitrión empiece…`); }
  else if (m.t === 'left') say(`👋 ${m.name} se desconectó (su personaje sigue como bot)`, 'bad', 4);
  else if (m.t === 'drafted') allDrafted();
  else if (m.t === 'fb') { $('fbCount').textContent = `Opiniones recibidas: ${m.n}`; }
  else if (m.t === 'bye') { NET.rejoining = 0; say('⚠ ' + m.msg, 'bad', 6); lob(m.msg, true); if (UI.me) { UI.paused = true; } }
  else if (m.t === 'back') say(`🔌 ${m.name} volvió a la partida`, 'good', 3);
  else if (m.t === 'lost') { // se cortó: reintentamos solos cada 3 s
    UI.paused = true; say(`📡 Se cortó la conexión. Reconectando… (intento ${(NET.rejoining || 0) + 1} de 10)`, 'bad', 3.2);
    setTimeout(() => NETM.rejoin(() => { say('⚠ No pude volver a conectar con el anfitrión', 'bad', 6); lob('No pude volver a conectar con el anfitrión', true); }), 3000); }
  else if (m.t === 'start' && m.rejoin && NET.myHero === m.hero && G.started) { // volvimos a la misma partida: seguimos donde estábamos
    NET.rejoining = 0; keepAwake(); say('🔌 ¡Volviste a la partida!', 'good', 3); }
  else if (m.t === 'start') { // cliente
    NET.rejoining = 0; keepAwake(); demo = false; newGame({ mode: m.mode, seed: m.seed }); UI.draftHero = G.byId.get(m.hero) || null; G.ents.length = 0; G.byId.clear(); resetWorld(); resetUI();
    NET.myHero = m.hero; UI.me = null; G.started = true; G.over = false;
    $('lobby').classList.remove('show'); $('start').classList.remove('show'); draftStep = 0;
  }
  else if (m.t === 'draft') { draftStep = m.step; if (m.step >= 3) { $('draft').classList.remove('show'); draftStep = -1; return; } showDraft(m.options); }
  else if (m.t === 'snap') {
    const me = NETM.clientApply(m, { id: NET.myHero });
    if (me && !UI.me) { UI.draftHero = null; UI.me = me; me.isMe = true; R.cam.x = me.x; R.cam.z = me.z; R.cam.zoom = UI.touch ? 1.15 : 1.25; R.revealAll = false; }
    if (draftStep >= 0 || $('draft').classList.contains('show')) { draftStep = -1; $('draft').classList.remove('show'); }
    if (UI.me) UI.paused = false;
  }
};
// opinión al final de cada partida
let fbScore = 0;
$('fbFace').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; fbScore = +b.dataset.v; for (const x of $('fbFace').children) x.classList.toggle('on', x === b); });
$('fbSend').onclick = () => {
  const fb = { fun: fbScore, text: ($('fbText').value || '').slice(0, 500), name: NET.name || 'yo', time: Math.round(G.time), cards: UI.me ? UI.me.cards : [] };
  if (NETM.isClient()) NETM.send({ t: 'fb', fb }); else NET.feedbacks.push(fb);
  if (TELE.run) TELE.run.feedbacks = NET.feedbacks;
  $('fbSend').textContent = '¡Gracias!'; $('fbSend').disabled = true;
};
$('fbDownload').onclick = () => { if (TELE.run) TELE.run.feedbacks = NET.feedbacks; LABM.downloadTele(); };

// entrar directo desde el QR o el link: ?sala=CODIGO
{ const m = location.search.match(/[?&]sala=([A-Za-z0-9]+)/); if (m) { $('start').classList.remove('show'); $('lobby').classList.add('show'); $('lobMain').style.display = 'none'; $('lobJoinBox').style.display = ''; $('lobCodeIn').value = m[1].toUpperCase();
  let n = ''; try { n = localStorage.getItem('arenaCartas.nombre') || ''; } catch (e) {} $('lobName').value = n || 'Amigo ' + (10 + ((Math.random() * 89) | 0));
  lob('Tocá «Entrar» para unirte a la sala ' + m[1].toUpperCase()); } }
// instalar como app (pantalla de inicio del celular o escritorio de la PC)
{ let deferred = null;
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {});
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; if (!standalone) $('installBtn').style.display = 'block'; });
  $('installBtn').onclick = async () => { if (!deferred) return; deferred.prompt(); const r = await deferred.userChoice; if (r.outcome === 'accepted') $('installBtn').style.display = 'none'; deferred = null; };
  if (!standalone && /iPhone|iPad/.test(navigator.userAgent)) { const h = $('installHelp'); h.style.display = 'block'; h.textContent = '📲 Para instalarlo en el iPhone: tocá Compartir (el cuadrado con la flecha) y después «Agregar a inicio».'; }
  if (!standalone && location.protocol === 'http:' && location.hostname !== 'localhost' && /Android/.test(navigator.userAgent)) { const h = $('installHelp'); h.style.display = 'block'; h.textContent = '📲 Para instalarlo como app, abrí el juego desde su dirección publicada en internet (https).'; }
}
window.__net = NETM;
window.__sim = SIM;
window.__arena = { G, UI, FEEL, feel, R, P, VERSION, start, setMode: (m) => { mode = m; }, draftPick, draftState: () => draftStep, toScreen, aiTick, stopDemo: () => { demo = false; }, setArch: (a) => { chosen = a; }, TELE };
