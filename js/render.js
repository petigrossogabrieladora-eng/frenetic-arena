// Arena de Cartas · gráficos (Three.js, primitivas)
import * as THREE from 'three';
import { W, H, LANES, TEAM_COLORS, TAGS, PITS, CORE_POS, ARCHETYPES } from './data.js';
import { CARD } from './cards.js';
import { G, FOUNTAIN } from './sim.js';

export const R = { cam: { x: -45, z: 45, zoom: 1 }, revealAll: false };
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
function setI(m, i, x, y, z, yaw, sx, sy = sx, sz = sx) { tmpE.set(0, yaw, 0); tmpQ.setFromEuler(tmpE); tmpP.set(x, y, z); tmpS.set(sx, sy, sz); tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(i, tmpM); }
function inst(geo, mat, n, shadow = true) { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); R.scene.add(m); return m; }
function fin(m, n) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
const basic = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, ...o });

export function initRender(canvas) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1c2a3a); scene.fog = new THREE.Fog(0x1c2a3a, 60, 130);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 300);
  Object.assign(R, { renderer, scene, camera, coarse });
  scene.add(new THREE.HemisphereLight(0xe0f2ff, 0x2e4a2a, 1.1));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.0); sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 120 }); sun.shadow.bias = -0.0006; scene.add(sun, sun.target); R.sun = sun;
  // Suelo: césped, carriles de tierra, bases
  const tc = document.createElement('canvas'); tc.width = 1024; tc.height = Math.round(1024 * H / W); tc.width = 1536; tc.height = 1536; const g = tc.getContext('2d'), sx = tc.width / (2 * W), sz = tc.height / (2 * H);
  g.fillStyle = '#3f6b33'; g.fillRect(0, 0, tc.width, tc.height);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `hsla(${90 + Math.random() * 30},${30 + Math.random() * 25}%,${22 + Math.random() * 16}%,.35)`; g.fillRect(Math.random() * tc.width, Math.random() * tc.height, 2, 2); }
  const P2 = (x, z) => [(x + W) * sx, (z + H) * sz];
  // río en diagonal (de arriba a la izquierda hacia abajo a la derecha)
  g.strokeStyle = 'rgba(56,120,170,.75)'; g.lineWidth = 9 * sx; g.lineCap = 'round'; g.beginPath(); g.moveTo(...P2(-W, -H)); g.lineTo(...P2(W, H)); g.stroke();
  g.strokeStyle = 'rgba(147,197,253,.25)'; g.lineWidth = 3 * sx; g.beginPath(); g.moveTo(...P2(-W, -H)); g.lineTo(...P2(W, H)); g.stroke();
  // fosos de la Sierpe y el Coloso
  for (const [p, c] of [[PITS.sierpe, 'rgba(34,197,94,.25)'], [PITS.coloso, 'rgba(168,85,247,.25)']]) { g.fillStyle = c; g.beginPath(); g.arc(...P2(p.x, p.z), 6.5 * sx, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.stroke(); }
  g.strokeStyle = '#8b6b45'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 7 * sx;
  for (const L of Object.values(LANES)) { g.beginPath(); L.forEach(([x, z], i) => { const [px, pz] = P2(x, z); i ? g.lineTo(px, pz) : g.moveTo(px, pz); }); g.stroke(); }
  for (const [t, c] of [[0, 'rgba(59,130,246,.35)'], [1, 'rgba(239,68,68,.35)']]) { g.fillStyle = c; g.beginPath(); g.arc(...P2(CORE_POS[t].x, CORE_POS[t].z), 16 * sx, 0, 7); g.fill(); }
  const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, 2 * H), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 80, 2 * H + 80), new THREE.MeshStandardMaterial({ color: 0x14202c, roughness: 1 })); rim.rotation.x = -Math.PI / 2; rim.position.y = -0.05; scene.add(rim);
  // Instancias
  R.rock = inst(new THREE.DodecahedronGeometry(1, 0), std(0xffffff), 260);
  R.tree = inst(new THREE.ConeGeometry(1, 2.6, 7), std(0x24502b), 640);
  R.wall = inst(new THREE.BoxGeometry(1, 1, 1), std(0xffffff, { transparent: true, opacity: 0.85 }), 40);
  R.minBody = inst(new THREE.CapsuleGeometry(0.32, 0.35, 3, 8), std(0xffffff), 300);
  R.minHead = inst(new THREE.SphereGeometry(0.2, 8, 6), std(0xffffff), 300, false);
  R.shot = inst(new THREE.SphereGeometry(0.22, 8, 6), basic(0xffffff, { opacity: 1, transparent: false }), 400, false);
  R.part = inst(new THREE.BoxGeometry(1, 1, 1), basic(0xffffff, { transparent: false }), 1200, false);
  R.ring = inst(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), basic(0xffffff, { opacity: 0.75 }), 120, false);
  R.disc = inst(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), basic(0xffffff, { opacity: 0.22 }), 80, false);
  R.bolt = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xfde047 })); R.bolt.frustumCulled = false; scene.add(R.bolt);
  R.parts = []; R.fx = []; R.bolts = [];
  R.heroMesh = new Map(); R.structMesh = new Map(); R.neutralMesh = new Map(); R.altarMesh = [];
  R.aim = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2), basic(0x93c5fd, { opacity: 0.5 })); R.aim.visible = false; scene.add(R.aim);
  R.aimLine = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basic(0x93c5fd, { opacity: 0.35 })); R.aimLine.visible = false; scene.add(R.aimLine);
  resize(); addEventListener('resize', resize);
}
export function resize() {
  const w = innerWidth, h = innerHeight; R.renderer.setSize(w, h, false); R.camera.aspect = w / h; R.camera.updateProjectionMatrix();
  const o = document.getElementById('overlay'); if (o) { const d = Math.min(devicePixelRatio, 2); o.width = w * d; o.height = h * d; o.style.width = w + 'px'; o.style.height = h + 'px'; }
}
export function resetWorld() {
  for (const m of [...R.heroMesh.values(), ...R.structMesh.values(), ...R.neutralMesh.values(), ...R.altarMesh]) R.scene.remove(m);
  R.heroMesh.clear(); R.structMesh.clear(); R.neutralMesh.clear(); R.altarMesh = []; R.parts.length = 0; R.fx.length = 0; R.bolts.length = 0;
  // obstáculos: rocas y árboles
  let nr = 0, nt = 0;
  for (const o of G.obstacles) { if (Math.abs(Math.round(o.x * 3 + o.z * 5)) % 4 !== 0) { for (let k = 0; k < 3; k++) { const a = k * 2.1 + o.x; setI(R.tree, nt, o.x + Math.cos(a) * o.r * 0.5, 1.3, o.z + Math.sin(a) * o.r * 0.5, a, o.r * 0.55, o.r * 0.7, o.r * 0.55); tmpC.setHSL(0.33, 0.45, 0.2 + k * 0.03); R.tree.setColorAt(nt++, tmpC); } } else { setI(R.rock, nr, o.x, o.r * 0.45, o.z, o.x, o.r, o.r * 0.7, o.r); tmpC.setHex(0x9a9083); R.rock.setColorAt(nr++, tmpC); } }
  // bosque en el borde
  for (let x = -W; x <= W; x += 3.2) for (const [a, b] of [[x, -H - 1.5], [x, H + 1.5], [-W - 1.5, x], [W + 1.5, x]]) { if (nt >= 620) break; setI(R.tree, nt, a, 1.3, b, x, 1.1, 1.4, 1.1); tmpC.setHSL(0.34, 0.4, 0.18); R.tree.setColorAt(nt++, tmpC); }
  fin(R.rock, nr); fin(R.tree, nt);
  // altares
  for (const a of G.altars) { const g = new THREE.Group(); const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.5, 8), std(0x6b7280)); base.position.y = 0.25; g.add(base); const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 })); cr.position.y = 1.7; g.add(cr); g.userData.cr = cr; g.position.set(a.x, 0, a.z); R.scene.add(g); R.altarMesh.push(g); }
}
function makeHero(h) {
  const g = new THREE.Group(), col = TEAM_COLORS[h.team];
  const bodyMat = std(col, { emissive: 0x000000 }), skin = std(0xf1c9a0), metal = std(0xd1d5db, { metalness: 0.6, roughness: 0.4 }), dark = std(0x1f2937);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.CapsuleGeometry(0.42, 0.6, 4, 10), bodyMat, 0, 0.75, 0);
  add(new THREE.SphereGeometry(0.28, 12, 10), skin, 0, 1.45, 0);
  const wep = new THREE.Group(); wep.position.set(0.5, 0.9, 0.1); g.add(wep);
  const W2 = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; wep.add(m); return m; };
  if (h.arch === 'guerrero') { W2(new THREE.BoxGeometry(0.1, 1.0, 0.18), metal, 0, 0.3, 0.2); add(new THREE.BoxGeometry(0.1, 0.7, 0.6), std(col), -0.5, 0.85, 0.15); }
  else if (h.arch === 'tirador') { W2(new THREE.TorusGeometry(0.45, 0.04, 5, 14, Math.PI), std(0x7c5a3a), 0, 0.1, 0.2); add(new THREE.ConeGeometry(0.32, 0.5, 6), std(0x15803d), 0, 1.75, 0); }
  else if (h.arch === 'mago') { W2(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), std(0x7c5a3a), 0, 0.2, 0); W2(new THREE.OctahedronGeometry(0.2, 0), std(0xa78bfa, { emissive: 0x7c3aed, emissiveIntensity: 1 }), 0, 1.0, 0); add(new THREE.ConeGeometry(0.34, 0.7, 8), std(0x4c1d95), 0, 1.85, 0); }
  else if (h.arch === 'guardian') { add(new THREE.BoxGeometry(0.15, 1.1, 0.9), metal, -0.55, 0.8, 0.2); W2(new THREE.BoxGeometry(0.12, 0.7, 0.12), metal, 0, 0.2, 0.1); g.children[0].scale.set(1.2, 1, 1.2); }
  else if (h.arch === 'creado') { // el aspecto sale de la forma y de las cartas
    const f = (h.form || '').slice(6), tags = Object.entries(h.tagN || {}).sort((a, b) => b[1] - a[1]), top = tags[0] ? tags[0][0] : null;
    const tc = top ? new THREE.Color(TAGS[top].color).getHex() : 0xe5e7eb, glow = std(tc, { emissive: tc, emissiveIntensity: 0.9 });
    if (f === 'hierro') { add(new THREE.BoxGeometry(0.15, 1.1, 0.9), metal, -0.55, 0.8, 0.2); W2(new THREE.BoxGeometry(0.16, 0.8, 0.16), metal, 0, 0.25, 0.1); g.children[0].scale.set(1.25, 1.05, 1.25); }
    else if (f === 'arquero') W2(new THREE.TorusGeometry(0.45, 0.04, 5, 14, Math.PI), std(0x7c5a3a), 0, 0.1, 0.2);
    else if (f === 'arcano' || f === 'espiritu' || f === 'escarcha') { W2(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), std(0x7c5a3a), 0, 0.2, 0); W2(new THREE.OctahedronGeometry(0.22, 0), glow, 0, 1.0, 0); }
    else if (f === 'bestia') { for (const x of [-0.18, 0.18]) add(new THREE.ConeGeometry(0.08, 0.35, 5), std(0xe5e7eb), x, 1.75, 0.05); W2(new THREE.BoxGeometry(0.08, 0.35, 0.3), std(0xe5e7eb), 0, 0.1, 0.25); }
    else if (f === 'sombra') { W2(new THREE.BoxGeometry(0.06, 0.5, 0.12), metal, 0, 0.1, 0.25); add(new THREE.ConeGeometry(0.33, 0.55, 8), dark, 0, 1.72, -0.02); }
    else W2(new THREE.BoxGeometry(0.1, 0.9, 0.16), metal, 0, 0.3, 0.2);
    if (top && (h.tagN[top] || 0) >= 3) { const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 24).rotateX(Math.PI / 2), glow); halo.position.y = 1.95; g.add(halo); }
    if (top && (h.tagN[top] || 0) >= 5) { for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glow); o.position.set(Math.cos(i * 1.57) * 0.85, 1.1, Math.sin(i * 1.57) * 0.85); g.add(o); } }
    const sc = Math.min(1.45, Math.max(0.9, Math.sqrt((h.maxHp || 650) / 650))); g.scale.setScalar(sc);
    g.userData.look = (h.form || '') + (top || '') + ((h.tagN && h.tagN[top]) >= 5 ? 5 : (h.tagN && h.tagN[top]) >= 3 ? 3 : 0) + Math.round(sc * 10);
  }
  else if (h.arch === 'asesino') { W2(new THREE.BoxGeometry(0.06, 0.5, 0.12), metal, 0, 0.1, 0.25); add(new THREE.BoxGeometry(0.06, 0.5, 0.12), metal, -0.5, 0.95, 0.25); add(new THREE.ConeGeometry(0.33, 0.55, 8), dark, 0, 1.72, -0.02); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 32).rotateX(-Math.PI / 2), basic(h.isMe ? 0x4ade80 : (h.pname && (h.human || h.isPlayer)) ? 0xfde047 : col, { opacity: 0.8 })); ring.position.y = 0.05; g.add(ring);
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), basic(0x93c5fd, { opacity: 0.22 })); bubble.position.y = 0.9; bubble.visible = false; g.add(bubble);
  g.userData = { bodyMat, wep, bubble, mats: [], look: g.userData.look }; g.traverse(o => { if (o.isMesh && !g.userData.mats.includes(o.material)) g.userData.mats.push(o.material); });
  R.scene.add(g); return g;
}
function makeStruct(s) {
  const g = new THREE.Group(), col = TEAM_COLORS[s.team];
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  if (s.kind === 'tower') { add(new THREE.CylinderGeometry(1.0, 1.3, 3.6, 8), std(0x9ca3af), 1.8); add(new THREE.CylinderGeometry(1.3, 1.1, 0.6, 8), std(0x6b7280), 3.9); add(new THREE.ConeGeometry(1.35, 1.2, 8), std(col), 4.8); g.userData.cr = add(new THREE.OctahedronGeometry(0.45, 0), std(col, { emissive: col, emissiveIntensity: 0.8 }), 5.9); }
  else { add(new THREE.CylinderGeometry(2.3, 2.8, 1.2, 10), std(0x6b7280), 0.6); g.userData.cr = add(new THREE.OctahedronGeometry(1.5, 0), std(col, { emissive: col, emissiveIntensity: 0.7 }), 3.2); }
  g.userData.mats = []; g.traverse(o => o.isMesh && g.userData.mats.push(o.material));
  g.position.set(s.x, 0, s.z); R.scene.add(g); return g;
}
function makeNeutral(n) {
  if (n.sierpe) { const g = new THREE.Group(), col = new THREE.Color(TAGS[n.tag].color).getHex(), mat = std(col, { emissive: 0x000000 });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.75 - i * 0.08, 10, 8), mat); m.position.set(0, 0.8 + (i === 0 ? 0.5 : 0), -i * 0.85); m.castShadow = true; g.add(m); }
    for (const x of [-0.9, 0.9]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 4).rotateZ(x > 0 ? -1.2 : 1.2), std(0x1f2937)); w.position.set(x, 1.4, -0.8); g.add(w); }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), std(0xfde047, { emissive: 0xfde047, emissiveIntensity: 1.5 })); eye.position.set(0, 1.5, 0.55); g.add(eye);
    g.scale.setScalar(1.4); g.userData.mat = mat; R.scene.add(g); return g; }
  const g = new THREE.Group(), s = n.boss ? 2.4 : 1;
  const m = new THREE.Mesh(n.boss ? new THREE.DodecahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(0.6, 0), std(n.boss ? 0x78716c : 0x8b5cf6, { emissive: 0x000000 })); m.position.y = n.boss ? 1.8 : 0.7; m.scale.setScalar(s); m.castShadow = true; g.add(m);
  if (n.boss) { for (const x of [-1.6, 1.6]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), std(0x57534e)); arm.position.set(x, 1.4, 0); arm.castShadow = true; g.add(arm); } const eye = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), std(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 1.5 })); eye.position.set(0, 2.4, 1.9); g.add(eye); }
  g.userData.mat = m.material; R.scene.add(g); return g;
}

export function addParticles(x, y, z, n, colors, o = {}) {
  for (let i = 0; i < n && R.parts.length < 1200; i++) { const a = Math.random() * 6.28, sp = (o.speed || 3) * (0.4 + Math.random() * 0.6); const life = (o.life || 0.6) * (0.6 + Math.random() * 0.6); R.parts.push({ x, y, z, vx: Math.cos(a) * sp, vy: (o.up || 3) * (0.4 + Math.random()), vz: Math.sin(a) * sp, life, max: life, size: (o.size || 0.12) * (0.6 + Math.random() * 0.8), color: colors[(Math.random() * colors.length) | 0], g: o.g ?? 10 }); }
}
export function addFx(type, o) { R.fx.push({ type, t: 0, ...o }); }
export function addBolt(x1, z1, x2, z2) { R.bolts.push({ x1, z1, x2, z2, t: 0.25 }); }

const _v = new THREE.Vector3(), _ray = new THREE.Raycaster(), _pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), _n = new THREE.Vector2();
export function toScreen(x, y, z) { _v.set(x, y, z).project(R.camera); return [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight, _v.z]; }
export function toGround(sx, sy) { _n.set(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1); _ray.setFromCamera(_n, R.camera); return _ray.ray.intersectPlane(_pl, _v) ? [_v.x, _v.z] : null; }

export function render(dt, ui) {
  const c = R.cam, h = 26 * c.zoom, back = 16 * c.zoom;
  const sk = ui.shake || { x: 0, z: 0 }; // temblor de pantalla (solo la cámara)
  R.camera.position.set(c.x + sk.x, h, c.z + back + sk.z); R.camera.lookAt(c.x + sk.x, 0, c.z - 1 + sk.z);
  R.sun.position.set(c.x + 22, 50, c.z + 16); R.sun.target.position.set(c.x, 0, c.z);
  const me = ui.me;
  // héroes
  for (const e of G.ents) {
    if (e.kind !== 'hero') continue;
    let g = R.heroMesh.get(e.id);
    if (g && e.arch === 'creado' && (R.lookT = (R.lookT || 0) + 1) % 30 === 0) { const tg = Object.entries(e.tagN || {}).sort((a, b) => b[1] - a[1])[0]; const top = tg ? tg[0] : ''; const sc = Math.min(1.45, Math.max(0.9, Math.sqrt((e.maxHp || 650) / 650))); const key = (e.form || '') + top + ((e.tagN && e.tagN[top]) >= 5 ? 5 : (e.tagN && e.tagN[top]) >= 3 ? 3 : 0) + Math.round(sc * 10); if (key !== g.userData.look) { R.scene.remove(g); g = null; } }
    if (!g) { g = makeHero(e); R.heroMesh.set(e.id, g); }
    const hidden = e.dead || (e.invisT > 0 && me && e.team !== me.team && !R.revealAll);
    g.visible = !hidden; if (hidden) continue;
    const moving = Math.hypot(e.vx, e.vz) > 0.2 || e.dash;
    g.position.set(e.x, moving ? Math.abs(Math.sin(e.anim || 0)) * 0.12 : 0, e.z); g.rotation.y = e.face;
    g.userData.wep.rotation.x = -e.atkAnim * 1.6;
    const U = g.userData, ghost = e.invisT > 0 ? 0.45 : e.untargetable ? 0.3 : 1;
    for (const m of U.mats) { m.transparent = ghost < 1 || m.transparent; if (m.opacity !== undefined && !m.userData?.basic) m.opacity = m === U.bubble.material ? m.opacity : ghost; }
    const frozen = e.statuses.congelar || e.statuses.frio;
    U.bodyMat.emissive.setRGB(e.hitFlash * 0.6 + (frozen ? 0.15 : 0) + (e.statuses.quemar ? 0.25 : 0), e.statuses.quemar ? 0.08 : frozen ? 0.25 : 0, frozen ? 0.4 : 0);
    U.bubble.visible = e.shield > 1;
    if (e.statuses.quemar && Math.random() < dt * 12) addParticles(e.x, 1.2, e.z, 1, [0xf97316, 0xfacc15], { speed: 0.6, up: 2.5, life: 0.5, size: 0.12, g: -2 });
  }
  // estructuras
  const alive = new Set();
  for (const e of G.ents) { if (e.kind !== 'tower' && e.kind !== 'core') continue; alive.add(e.id); let g = R.structMesh.get(e.id); if (!g) { g = makeStruct(e); R.structMesh.set(e.id, g); } for (const m of g.userData.mats) if (m.emissive && m !== g.userData.cr.material) m.emissive.setRGB(e.hitFlash * 0.5, 0, 0); g.userData.cr.rotation.y += dt; }
  for (const [id, g] of R.structMesh) if (!alive.has(id)) { R.scene.remove(g); R.structMesh.delete(id); }
  // neutrales
  const aliveN = new Set();
  for (const e of G.ents) { if (e.kind !== 'neutral') continue; aliveN.add(e.id); let g = R.neutralMesh.get(e.id); if (!g) { g = makeNeutral(e); R.neutralMesh.set(e.id, g); } g.position.set(e.x, 0, e.z); g.rotation.y = e.face; g.userData.mat.emissive.setRGB(e.hitFlash * 0.6, 0, 0); g.children[0].position.y = (e.boss ? 1.8 : 0.7) + e.atkAnim * 0.4; }
  for (const [id, g] of R.neutralMesh) if (!aliveN.has(id)) { R.scene.remove(g); R.neutralMesh.delete(id); }
  // altares
  G.altars.forEach((a, i) => { const g = R.altarMesh[i]; if (!g) return; const col = new THREE.Color(TAGS[a.tag].color); g.userData.cr.material.color.copy(col); g.userData.cr.material.emissive.copy(col); g.userData.cr.material.emissiveIntensity = a.state === 'open' ? 1.4 + Math.sin(G.time * 6) * 0.5 : a.state === 'guarded' ? 0.5 : 0.05; g.userData.cr.visible = a.state !== 'cooldown'; g.userData.cr.rotation.y += dt * 1.5; g.userData.cr.position.y = 1.7 + Math.sin(G.time * 2 + i) * 0.15; });
  // súbditos
  let nm = 0;
  for (const e of G.ents) { if (e.kind !== 'minion' || nm >= 300) continue; const s = ({ siege: 1.5, ranged: 0.9, golem: 2.4, lobo: 1.1, esqueleto: 0.85, torreta: 1.3 })[e.type] || 1; const bob = Math.abs(Math.sin(e.anim || 0)) * 0.06; setI(R.minBody, nm, e.x, (0.5 + bob) * s, e.z, e.face, s); tmpC.setHex(TEAM_COLORS[e.team]); if (e.type === 'ranged') tmpC.offsetHSL(0, -0.2, 0.12); if (e.summon) tmpC.lerp(new THREE.Color(e.type === 'esqueleto' ? 0xe5e7eb : e.type === 'lobo' ? 0x86efac : 0xfde68a), 0.45); if (e.hitFlash > 0) tmpC.lerp(new THREE.Color(0xffffff), e.hitFlash * 0.6); R.minBody.setColorAt(nm, tmpC); setI(R.minHead, nm, e.x, (1.0 + bob) * s, e.z, e.face, s); tmpC.setHex(e.type === 'siege' ? 0x57534e : 0xe7d3b5); R.minHead.setColorAt(nm, tmpC); nm++; }
  fin(R.minBody, nm); fin(R.minHead, nm);
  // muros de habilidades
  let nw = 0; for (const w of G.walls || []) { if (nw >= 40) break; const dx = w.x2 - w.x1, dz = w.z2 - w.z1, l = Math.hypot(dx, dz); setI(R.wall, nw, (w.x1 + w.x2) / 2, 1, (w.z1 + w.z2) / 2, Math.atan2(dx, dz), 1, 1, 1); R.wall.setMatrixAt(nw, tmpM.compose(tmpP.set((w.x1 + w.x2) / 2, 1, (w.z1 + w.z2) / 2), tmpQ.setFromEuler(tmpE.set(0, Math.atan2(dx, dz), 0)), tmpS.set(0.8, 2 * Math.min(1, w.t * 2), l))); tmpC.setHex(w.tags && w.tags[0] ? tagHex(w.tags[0]) : 0x9ca3af); R.wall.setColorAt(nw++, tmpC); } fin(R.wall, nw);
  // proyectiles
  let ns = 0; for (const s of G.shots) { if (ns >= 400) break; setI(R.shot, ns, s.x, 1.1, s.z, 0, s.tower ? 1.6 : s.homing ? 0.7 : (s.width || 0.6) * 1.4); tmpC.setHex(s.tower ? 0xfde68a : s.homing ? 0xffffff : (s.tags && s.tags.length ? tagHex(s.tags[0]) : 0xc4b5fd)); R.shot.setColorAt(ns++, tmpC); } fin(R.shot, ns);
  // zonas, avisos y efectos
  let nr = 0, nd = 0;
  for (const z of G.zones) { if (nd >= 80) break; if (z.trap && me && z.team !== me.team && !R.revealAll) continue; setI(R.disc, nd, z.x, 0.06, z.z, 0, z.r); tmpC.setHex(z.tags && z.tags.length ? tagHex(z.tags[0]) : 0xe5e7eb); R.disc.setColorAt(nd++, tmpC); setI(R.ring, nr, z.x, 0.08, z.z, 0, z.r); R.ring.setColorAt(nr++, tmpC); }
  for (let i = R.fx.length - 1; i >= 0; i--) { const f = R.fx[i]; f.t += dt; const life = f.life || 0.45; if (f.t > life) { R.fx.splice(i, 1); continue; } const k = f.t / life;
    if (f.type === 'ring' && nr < 120) { setI(R.ring, nr, f.x, 0.1, f.z, 0, f.r * (0.3 + 0.7 * k)); tmpC.setHex(f.color); tmpC.multiplyScalar(1 - k * 0.6); R.ring.setColorAt(nr++, tmpC); }
    if (f.type === 'warn' && nd < 80) { setI(R.disc, nd, f.x, 0.07, f.z, 0, f.r * k); tmpC.setHex(f.team === (me ? me.team : 0) ? 0x60a5fa : 0xef4444); R.disc.setColorAt(nd++, tmpC); if (nr < 120) { setI(R.ring, nr, f.x, 0.09, f.z, 0, f.r); R.ring.setColorAt(nr++, tmpC); } } }
  // fuentes y altares abiertos
  for (const F of FOUNTAIN) { if (nr < 120) { setI(R.ring, nr, F.x, 0.06, F.z, 0, 7); tmpC.setHex(F.x < 0 ? 0x3b82f6 : 0xef4444); R.ring.setColorAt(nr++, tmpC); } }
  for (const a of G.altars) if (a.state === 'open' && nr < 120) { setI(R.ring, nr, a.x, 0.07, a.z, 0, 2.8); tmpC.set(TAGS[a.tag].color); R.ring.setColorAt(nr++, tmpC); }
  fin(R.ring, nr); fin(R.disc, nd);
  // partículas
  let np = 0;
  for (let i = R.parts.length - 1; i >= 0; i--) { const p = R.parts[i]; p.life -= dt; if (p.life <= 0) { R.parts.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt; setI(R.part, np, p.x, p.y, p.z, p.life * 4, p.size * (0.4 + 0.6 * p.life / p.max)); tmpC.setHex(p.color); R.part.setColorAt(np++, tmpC); }
  fin(R.part, np);
  // rayos
  const pos = []; for (let i = R.bolts.length - 1; i >= 0; i--) { const b = R.bolts[i]; b.t -= dt; if (b.t <= 0) { R.bolts.splice(i, 1); continue; } let px = b.x1, pz = b.z1; for (let k = 1; k <= 5; k++) { const nx = b.x1 + (b.x2 - b.x1) * k / 5 + (k < 5 ? (Math.random() - 0.5) * 0.8 : 0), nz = b.z1 + (b.z2 - b.z1) * k / 5 + (k < 5 ? (Math.random() - 0.5) * 0.8 : 0); pos.push(px, 1.2, pz, nx, 1.2, nz); px = nx; pz = nz; } }
  R.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); R.bolt.geometry.computeBoundingSphere();
  // indicador de apuntado del jugador
  const aim = ui.aim;
  if (aim && me && !me.dead) {
    R.aim.visible = true; R.aim.position.set(me.x, 0.1, me.z); R.aim.scale.setScalar(aim.range || 1);
    if (aim.radius) { R.aimLine.visible = true; R.aimLine.position.set(aim.x, 0.11, aim.z); R.aimLine.scale.set(aim.radius * 2, 1, aim.radius * 2); R.aimLine.rotation.y = 0; R.aimLine.geometry = R.circGeo || (R.circGeo = new THREE.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2)); }
    else { const dx = aim.x - me.x, dz = aim.z - me.z, l = Math.min(Math.hypot(dx, dz), aim.range || 8); R.aimLine.visible = true; R.aimLine.geometry = R.lineGeo || (R.lineGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)); R.aimLine.position.set(me.x + dx / (Math.hypot(dx, dz) || 1) * l / 2, 0.11, me.z + dz / (Math.hypot(dx, dz) || 1) * l / 2); R.aimLine.rotation.y = Math.atan2(dx, dz) + Math.PI / 2; R.aimLine.scale.set(l, 1, aim.width || 0.8); }
  } else { R.aim.visible = false; R.aimLine.visible = false; }
  R.renderer.render(R.scene, R.camera);
}
export const tagHex = (t) => ({ fuego: 0xf97316, hielo: 0x7dd3fc, rayo: 0xfde047, sangre: 0xdc2626, guardia: 0xcbd5e1, viento: 0xbef264, sombra: 0xa78bfa, vida: 0x4ade80 }[t] || 0xffffff);
