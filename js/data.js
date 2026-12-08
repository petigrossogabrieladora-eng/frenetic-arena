// Arena de Cartas · LAB 4 · datos base (parámetros, mapa, arquetipos, habilidades, etiquetas)

// Parámetros que el panel LAB cambia en vivo
export const P = {
  gameSpeed: 1,
  waveEvery: 25,            // segundos entre oleadas de súbditos
  minionScale: 0.045,       // +4,5 % de vida y daño de súbditos por minuto
  towerDmg: 75, towerRange: 8.5, towerHp: 1050, coreHp: 2500,
  heroHpLvl: 0.085, heroDmgLvl: 0.055,
  xpBase: 110, xpStep: 55, maxLevel: 15, xpRange: 13,
  goldPassive: 2.2, goldKill: 260, goldTower: 160,
  respawnBase: 6, respawnLvl: 1.6,
  rerollCost: 45, rerollStep: 20, offerCost: 400, offerStep: 200, offerMax: 2, reactCd: 6, tagBias: 0.2, cardsEvenOnly: 1, evoHint: 0.3, bountyStep: 100, bountyMax: 600, electroBonus: 0.2,
  rarity: { rara: 0.26, epica: 0.09, maldita: 0.07 },   // probabilidad por opción (el resto: común)
  comeback: 1,              // 1 = el equipo que pierde recibe mejores cartas y botín por rachas
  suddenDeath: 540,         // segundos: núcleos y torres se debilitan y las oleadas crecen
  altarRespawn: 150, bossAt: 300, bossRespawn: 240, sierpeAt: 150, sierpeRespawn: 180,
  colosoPush: 90, colosoMinion: 0.4, colosoStruct: 0.3, // Coloso: empujón del equipo (s, súbditos +%, daño a torres +%)
  sierpeDmg: 0.04, sierpeAlma: 3, almaPow: 0.15, almaMs: 0.08, // Sierpe: bendición acumulable y Alma a las 3
  objWarn: 15,              // aviso antes de que aparezcan altares, Sierpe y Coloso
  stealOnKill: 1,           // 1 = matar a un héroe te deja robarle una carta
  synergy: 1,               // 1 = bonus por 3 y 5 cartas de la misma etiqueta
  reactions: 1,             // 1 = combos entre estados (hielo + rayo, fuego + hielo...)
  aiAim: 0.8,               // puntería de los bots (0 a 1)
  aiAggro: 1,               // agresividad de los bots
};

// Mapa clásico: cuadrado, base azul abajo a la izquierda y roja arriba a la derecha.
// Tres carriles (arriba, medio, abajo), un río en diagonal y la jungla en cuatro zonas.
export const W = 62, H = 62; // medio ancho y medio alto
export const LANES = { // recorrido desde la base azul hacia la roja
  top: [[-50, 40], [-53, 10], [-53, -30], [-48, -48], [-30, -53], [10, -53], [40, -50]],
  mid: [[-42, 42], [-20, 20], [0, 0], [20, -20], [42, -42]],
  bot: [[-40, 50], [-10, 53], [30, 53], [48, 48], [53, 30], [53, -10], [50, -40]],
};
export const LANE_IDS = ['top', 'mid', 'bot'];
// Torres azules; las rojas son el reflejo por el centro (arriba ↔ abajo)
export const TOWERS_BLUE = [
  { lane: 'top', tier: 1, x: -53, z: -18 }, { lane: 'top', tier: 2, x: -53, z: 6 }, { lane: 'top', tier: 3, x: -51, z: 28 },
  { lane: 'mid', tier: 1, x: -13, z: 13 }, { lane: 'mid', tier: 2, x: -23, z: 23 }, { lane: 'mid', tier: 3, x: -33, z: 33 },
  { lane: 'bot', tier: 1, x: 18, z: 53 }, { lane: 'bot', tier: 2, x: -6, z: 53 }, { lane: 'bot', tier: 3, x: -28, z: 51 },
  { lane: 'base', tier: 4, x: -42, z: 46 }, { lane: 'base', tier: 4, x: -46, z: 42 },
];
export const CORE_POS = [{ x: -50, z: 50 }, { x: 50, z: -50 }];
export const FOUNTAIN_POS = [{ x: -57, z: 57 }, { x: 57, z: -57 }];
export const PITS = { coloso: { x: -26, z: -26 }, sierpe: { x: 26, z: 26 } };
export const ALTAR_POS = [[-31, -3], [31, 3], [3, 31], [-3, -31]];
export const TEAM_COLORS = [0x2f7cf6, 0xe0413f, 0x9ca3af];
export const TEAM_CSS = ['#3b82f6', '#ef4444', '#a3a3a3'];
export const TEAM_NAMES = ['Azul', 'Rojo'];

// Etiquetas: dan sinergias al juntar 3 y 5 cartas
export const TAGS = {
  fuego:   { name: 'Fuego',   icon: '🔥', color: '#f97316', s3: 'Las quemaduras duran el doble y se contagian', s6: 'Los enemigos quemados explotan al morir', s9: 'Tus quemaduras hacen el doble de daño' },
  hielo:   { name: 'Hielo',   icon: '❄️', color: '#38bdf8', s3: 'Tus ralentizaciones son un 50 % más fuertes', s6: 'Los enemigos congelados reciben +30 % de daño', s9: 'Los congelados reciben +60 % de daño (en vez de 30 %)' },
  rayo:    { name: 'Rayo',    icon: '⚡', color: '#facc15', s3: 'Cada 4.º ataque encadena un rayo a 2 enemigos', s6: 'Los rayos encadenados saltan el doble', s9: 'Cada 2.º ataque encadena un rayo (en vez de cada 4.º)' },
  sangre:  { name: 'Sangre',  icon: '🩸', color: '#dc2626', s3: '+10 % de robo de vida', s6: 'Rematás a los enemigos con menos del 12 % de vida', s9: 'Rematás a los enemigos con menos del 20 % de vida' },
  guardia: { name: 'Guardia', icon: '🛡', color: '#94a3b8', s3: 'Al usar una habilidad ganás un escudo pequeño', s6: 'Devolvés el 25 % del daño cuerpo a cuerpo que recibís', s9: 'Devolvés el 50 % del daño cuerpo a cuerpo' },
  viento:  { name: 'Viento',  icon: '🌪', color: '#a3e635', s3: '+12 % de velocidad de movimiento', s6: 'Tus saltos recargan un 40 % más rápido', s9: 'Tus saltos recargan un 65 % más rápido' },
  sombra:  { name: 'Sombra',  icon: '🌑', color: '#a78bfa', s3: 'Al matar, quedás invisible 2 segundos', s6: 'Daño crítico ×1,6 por la espalda', s9: 'Daño crítico ×2,2 por la espalda' },
  vida:    { name: 'Vida',    icon: '🌿', color: '#4ade80', s3: 'Regenerás vida y curás a aliados cercanos', s6: 'Una vez por vida, al morir renacés con 40 % de vida', s9: 'Renacés cada 90 s con 80 % de vida' },
};

// Estados que pueden aplicar ataques y habilidades
export const STATUS = {
  quemar:    { name: 'Quemado',     tag: 'fuego',   color: 0xf97316 },
  frio:      { name: 'Ralentizado', tag: 'hielo',   color: 0x7dd3fc },
  congelar:  { name: 'Congelado',   tag: 'hielo',   color: 0xbae6fd },
  electrizar:{ name: 'Electrizado', tag: 'rayo',    color: 0xfde047 },
  sangrar:   { name: 'Sangrando',   tag: 'sangre',  color: 0xb91c1c },
  aturdir:   { name: 'Aturdido',    tag: null,      color: 0xffffff },
  raiz:      { name: 'Enraizado',   tag: 'vida',    color: 0x65a30d },
  marca:     { name: 'Marcado',     tag: 'sombra',  color: 0x8b5cf6 },
  empuje:    { name: 'Empujado',    tag: 'viento',  color: 0xd9f99d },
  silencio:  { name: 'Silenciado',  tag: 'sombra',  color: 0x6d28d9 },
  miedo:     { name: 'Aterrado',    tag: 'sombra',  color: 0x4c1d95 },
  provocar:  { name: 'Provocado',   tag: 'guardia', color: 0xf59e0b },
};

// Reacciones: un estado + un golpe de otra etiqueta → efecto extra (combos entre héroes)
export const REACTIONS = [
  { a: 'frio', tag: 'rayo', name: 'Superconducción', desc: 'Ralentizado + Rayo: aturde 1,8 s' },
  { a: 'congelar', tag: 'rayo', name: 'Superconducción', desc: 'Congelado + Rayo: aturde 1,8 s' },
  { a: 'quemar', tag: 'hielo', name: 'Vapor', desc: 'Quemado + Hielo: estalla en 180 de daño' },
  { a: 'frio', tag: 'fuego', name: 'Vapor', desc: 'Ralentizado + Fuego: estalla en 180 de daño' },
  { a: 'quemar', tag: 'viento', name: 'Incendio', desc: 'Quemado + Viento: el fuego salta a los cercanos' },
  { a: 'sangrar', tag: 'sombra', name: 'Ejecución', desc: 'Sangrando + Sombra: +30 % de la vida que le falta' },
  { a: 'electrizar', tag: 'hielo', name: 'Superconducción', desc: 'Electrizado + Hielo: aturde 1,8 s' },
  { a: 'raiz', tag: 'fuego', name: 'Leña', desc: 'Enraizado + Fuego: quemadura triple' },
  { a: 'marca', tag: 'sangre', name: 'Herida abierta', desc: 'Marcado + Sangre: sangra el triple' },
].filter(r => r.name);

// Habilidades (las del arquetipo y las que dan las cartas). kind: proyectil, area, golpe, salto, escudo, buff, cura, cadena, zona, invis
// dmg: daño base · ratio: × daño del héroe · cd: recarga · range · radius · status: [[id, segundos, poder]]
export const ABILITIES = {
  // Arquetipos (Q)
  tajo:       { name: 'Tajo', icon: '🗡', kind: 'golpe', dmg: 55, ratio: 1.0, cd: 6, range: 3.2, radius: 3.2, tags: [] },
  flecha:     { name: 'Flecha perforante', icon: '🏹', kind: 'proyectil', dmg: 45, ratio: 1.25, cd: 7, range: 13, speed: 30, width: 0.6, pierce: true, tags: [] },
  orbe:       { name: 'Orbe arcano', icon: '🔮', kind: 'proyectil', dmg: 85, ratio: 0.5, cd: 5, range: 11, speed: 20, width: 0.7, explode: 2.2, tags: [] },
  embestida:  { name: 'Embestida', icon: '🐂', kind: 'salto', dmg: 60, ratio: 0.8, cd: 9, range: 7, radius: 2.4, status: [['aturdir', 1.0]], tags: [] },
  paso:       { name: 'Paso sombrío', icon: '🌑', kind: 'salto', dmg: 60, ratio: 0.8, cd: 9, range: 7.5, radius: 1.6, tags: ['sombra'] },
  // Fuego
  bolafuego:  { name: 'Bola de fuego', icon: '☄️', kind: 'proyectil', dmg: 90, ratio: 0.6, cd: 7, range: 12, speed: 18, width: 0.8, explode: 2.6, status: [['quemar', 3, 14]], tags: ['fuego'] },
  murollamas: { name: 'Campo de llamas', icon: '🔥', kind: 'zona', dmg: 18, ratio: 0.15, cd: 12, range: 10, radius: 3, dur: 4, status: [['quemar', 2, 10]], tags: ['fuego'] },
  // Hielo
  nova:       { name: 'Nova helada', icon: '❄️', kind: 'area', self: true, dmg: 60, ratio: 0.5, cd: 9, radius: 4.5, status: [['frio', 2.5, 0.4]], tags: ['hielo'] },
  lanzahielo: { name: 'Lanza de hielo', icon: '🧊', kind: 'proyectil', dmg: 70, ratio: 0.6, cd: 8, range: 12, speed: 24, width: 0.6, status: [['congelar', 1.2, 0.7]], tags: ['hielo'] },
  // Rayo
  cadena:     { name: 'Cadena de rayos', icon: '⚡', kind: 'cadena', dmg: 65, ratio: 0.55, cd: 7, range: 9, jumps: 3, status: [['electrizar', 3]], tags: ['rayo'] },
  tormenta:   { name: 'Descarga', icon: '🌩', kind: 'area', dmg: 95, ratio: 0.6, cd: 11, range: 10, radius: 2.8, delay: 0.7, status: [['aturdir', 0.7]], tags: ['rayo'] },
  // Sangre
  sangria:    { name: 'Sangría', icon: '🩸', kind: 'golpe', dmg: 60, ratio: 0.9, cd: 7, range: 3, radius: 3, heal: 0.4, status: [['sangrar', 3, 10]], tags: ['sangre'] },
  pacto:      { name: 'Pacto de sangre', icon: '💉', kind: 'buff', cd: 14, dur: 5, hpCost: 0.1, buff: { as: 0.5, ls: 0.15 }, tags: ['sangre'] },
  // Guardia
  escudo:     { name: 'Escudo', icon: '🛡', kind: 'escudo', shield: 120, ratio: 0.0, hpRatio: 0.12, cd: 10, dur: 4, tags: ['guardia'] },
  bastion:    { name: 'Bastión', icon: '🏰', kind: 'escudo', allies: true, radius: 7, shield: 80, hpRatio: 0.06, cd: 16, dur: 4, tags: ['guardia'] },
  // Viento
  rafaga:     { name: 'Ráfaga', icon: '💨', kind: 'salto', dmg: 0, cd: 6, range: 6.5, radius: 0, tags: ['viento'] },
  tornado:    { name: 'Tornado', icon: '🌪', kind: 'proyectil', dmg: 55, ratio: 0.4, cd: 10, range: 11, speed: 14, width: 1.4, pierce: true, status: [['empuje', 0.4, 5]], tags: ['viento'] },
  // Sombra
  velo:       { name: 'Velo', icon: '👤', kind: 'invis', cd: 16, dur: 3, buff: { ms: 0.25 }, tags: ['sombra'] },
  daga:       { name: 'Daga sombría', icon: '🔪', kind: 'proyectil', dmg: 60, ratio: 0.8, cd: 6, range: 10, speed: 28, width: 0.5, status: [['marca', 4, 0.2]], tags: ['sombra'] },
  // Vida
  cura:       { name: 'Cura', icon: '💚', kind: 'cura', heal: 110, ratio: 0.3, cd: 11, radius: 6, tags: ['vida'] },
  raices:     { name: 'Raíces', icon: '🌱', kind: 'area', dmg: 40, ratio: 0.4, cd: 11, range: 10, radius: 2.6, status: [['raiz', 1.4]], tags: ['vida'] },
  // Definitivas (R, nivel 6)
  meteoro:    { name: 'Meteoro', icon: '☄️', kind: 'area', ult: true, dmg: 260, ratio: 1.0, cd: 60, range: 14, radius: 4.5, delay: 1.0, status: [['quemar', 4, 22]], tags: ['fuego'] },
  ventisca:   { name: 'Ventisca', icon: '🌨', kind: 'zona', ult: true, dmg: 40, ratio: 0.3, cd: 65, range: 12, radius: 6, dur: 5, status: [['frio', 1, 0.55]], tags: ['hielo'] },
  juicio:     { name: 'Juicio de rayos', icon: '🌩', kind: 'cadena', ult: true, dmg: 150, ratio: 0.8, cd: 55, range: 12, jumps: 7, status: [['aturdir', 0.5]], tags: ['rayo'] },
  frenesi:    { name: 'Frenesí', icon: '😡', kind: 'buff', ult: true, cd: 60, dur: 7, buff: { as: 1.0, ls: 0.25, ms: 0.2 }, tags: ['sangre'] },
  fortaleza:  { name: 'Fortaleza', icon: '🏯', kind: 'escudo', ult: true, allies: true, radius: 12, shield: 250, hpRatio: 0.15, cd: 70, dur: 5, tags: ['guardia'] },
  huracan:    { name: 'Huracán', icon: '🌀', kind: 'zona', ult: true, dmg: 30, ratio: 0.3, cd: 60, range: 11, radius: 5.5, dur: 3, pull: true, status: [['frio', 1, 0.3]], tags: ['viento'] },
  ejecutor:   { name: 'Ejecutor', icon: '💀', kind: 'salto', ult: true, dmg: 200, ratio: 1.4, cd: 50, range: 10, radius: 1.8, execute: 0.25, tags: ['sombra'] },
  renacer:    { name: 'Gran renacer', icon: '🌸', kind: 'cura', ult: true, heal: 350, ratio: 0.6, cd: 75, radius: 14, tags: ['vida'] },
  lluvia:     { name: 'Lluvia de flechas', icon: '🎯', kind: 'zona', ult: true, dmg: 70, ratio: 0.6, cd: 50, range: 14, radius: 5.5, dur: 3.5, status: [['frio', 1, 0.3]], tags: ['viento'] },
  // ——— Modo Creación: habilidades nuevas por familias ———
  // ganchos y agarres
  garfio:     { name: 'Garfio', icon: '🪝', kind: 'proyectil', dmg: 60, ratio: 0.5, cd: 13, range: 10, speed: 26, width: 0.6, pull: 'target', status: [['aturdir', 0.4]], tags: ['sombra'] },
  ancla:      { name: 'Ancla', icon: '⚓', kind: 'proyectil', dmg: 50, ratio: 0.6, cd: 11, range: 9, speed: 28, width: 0.6, pull: 'self', tags: ['guardia'] },
  latigo:     { name: 'Látigo de raíces', icon: '🌿', kind: 'proyectil', dmg: 55, ratio: 0.5, cd: 10, range: 9, speed: 22, width: 0.7, status: [['raiz', 1.5]], tags: ['vida'] },
  // movimiento
  parpadeo:   { name: 'Parpadeo', icon: '✴️', kind: 'salto', blink: true, dmg: 0, cd: 10, range: 6, radius: 0, tags: ['rayo'] },
  arremetida: { name: 'Arremetida', icon: '🐗', kind: 'salto', dmg: 50, ratio: 0.6, cd: 9, range: 6.5, radius: 1.8, status: [['aturdir', 0.6]], tags: ['guardia'] },
  danza:      { name: 'Danza de cuchillas', icon: '🌀', kind: 'salto', dmg: 40, ratio: 0.7, cd: 8, range: 5.5, radius: 1.6, charges: 3, resetOnKill: true, tags: ['sangre'] },
  voltereta:  { name: 'Voltereta', icon: '🤸', kind: 'salto', dmg: 0, cd: 4, range: 3.5, radius: 0, empower: 0.6, tags: ['viento'] },
  // control
  muro_hielo: { name: 'Muro de hielo', icon: '🧱', kind: 'muro', dmg: 30, ratio: 0.3, cd: 16, range: 8, width: 6, dur: 4, status: [['frio', 2, 0.4]], tags: ['hielo'] },
  muralla:    { name: 'Muralla', icon: '🪨', kind: 'muro', dmg: 0, cd: 18, range: 7, width: 7, dur: 3.5, status: [], tags: ['guardia'] },
  grito:      { name: 'Grito de terror', icon: '😱', kind: 'area', self: true, dmg: 40, ratio: 0.3, cd: 14, radius: 4, status: [['miedo', 1.2]], tags: ['sombra'] },
  desafio:    { name: 'Desafío', icon: '📣', kind: 'area', self: true, dmg: 20, ratio: 0.2, cd: 15, radius: 4.5, status: [['provocar', 1.5]], shieldSelf: 0.15, tags: ['guardia'] },
  sello:      { name: 'Sello del silencio', icon: '🤐', kind: 'proyectil', dmg: 60, ratio: 0.5, cd: 11, range: 10, speed: 24, width: 0.6, status: [['silencio', 1.6]], tags: ['sombra'] },
  choque:     { name: 'Ráfaga de choque', icon: '💨', kind: 'golpe', dmg: 55, ratio: 0.6, cd: 9, range: 4, radius: 4, status: [['empuje', 0.4, 7]], tags: ['viento'] },
  enredadera: { name: 'Enredadera', icon: '🌱', kind: 'area', dmg: 45, ratio: 0.4, cd: 12, range: 10, radius: 2.6, delay: 0.6, status: [['raiz', 1.6]], tags: ['vida'] },
  sismo:      { name: 'Golpe sísmico', icon: '🌋', kind: 'area', self: true, dmg: 70, ratio: 0.5, cd: 12, radius: 3.6, delay: 0.4, status: [['aturdir', 0.9]], tags: ['guardia'] },
  hongo:      { name: 'Hongo trampa', icon: '🍄', kind: 'trampa', dmg: 110, ratio: 0.4, cd: 6, range: 6, radius: 1.2, explode: 2.6, dur: 60, charges: 3, status: [['frio', 2, 0.4], ['sangrar', 3, 10]], tags: ['vida'] },
  cepo:       { name: 'Cepo de hielo', icon: '🪤', kind: 'trampa', dmg: 70, ratio: 0.4, cd: 9, range: 6, radius: 1.2, explode: 1.6, dur: 45, charges: 2, status: [['congelar', 1.4, 0.8]], tags: ['hielo'] },
  // daño
  lanza_luz:  { name: 'Lanza de luz', icon: '🔆', kind: 'proyectil', dmg: 85, ratio: 0.7, cd: 9, range: 14, speed: 36, width: 0.6, pierce: true, tags: ['rayo'] },
  disco:      { name: 'Disco', icon: '🥏', kind: 'proyectil', dmg: 55, ratio: 0.7, cd: 7, range: 9, speed: 22, width: 0.8, returns: true, pierce: true, tags: ['viento'] },
  abanico:    { name: 'Abanico de dagas', icon: '🗡', kind: 'proyectil', dmg: 45, ratio: 0.6, cd: 7, range: 8, speed: 26, width: 0.5, count: 4, tags: ['sombra'] },
  cometa:     { name: 'Cometa', icon: '🌠', kind: 'area', dmg: 120, ratio: 0.8, cd: 10, range: 12, radius: 2.4, delay: 1.0, status: [['quemar', 3, 14]], tags: ['fuego'] },
  granizo:    { name: 'Granizo', icon: '🌨', kind: 'zona', dmg: 22, ratio: 0.2, cd: 13, range: 10, radius: 3.2, dur: 4, status: [['frio', 1, 0.3]], tags: ['hielo'] },
  mordida:    { name: 'Mordida', icon: '🦷', kind: 'golpe', dmg: 50, ratio: 1.1, cd: 7, range: 2.8, radius: 2.8, execMul: 1.8, heal: 0.25, tags: ['sangre'] },
  rayo_conc:  { name: 'Rayo concentrado', icon: '📡', kind: 'proyectil', dmg: 110, ratio: 0.7, cd: 12, range: 13, speed: 60, width: 1.1, pierce: true, status: [['electrizar', 3]], tags: ['rayo'] },
  torbellino: { name: 'Torbellino', icon: '🌪', kind: 'area', self: true, dmg: 65, ratio: 0.8, cd: 8, radius: 3.2, tags: ['viento'] },
  marca_caza: { name: 'Marca de caza', icon: '🎯', kind: 'proyectil', dmg: 40, ratio: 0.5, cd: 9, range: 12, speed: 30, width: 0.5, status: [['marca', 5, 0.25]], tags: ['sombra'] },
  dardo:      { name: 'Dardo venenoso', icon: '🎯', kind: 'proyectil', dmg: 30, ratio: 0.4, cd: 6, range: 11, speed: 30, width: 0.5, status: [['sangrar', 5, 18]], tags: ['sangre'] },
  llamarada:  { name: 'Llamarada', icon: '🔥', kind: 'golpe', dmg: 70, ratio: 0.6, cd: 8, range: 5, radius: 5, status: [['quemar', 3, 12]], tags: ['fuego'] },
  // defensa
  etereo:     { name: 'Forma etérea', icon: '👻', kind: 'intocable', cd: 18, dur: 1.5, buff: { ms: 0.3 }, tags: ['sombra'] },
  piel_piedra:{ name: 'Piel de piedra', icon: '🪨', kind: 'escudo', shield: 80, hpRatio: 0.2, cd: 14, dur: 4, tags: ['guardia'] },
  vendaje:    { name: 'Vendaje', icon: '🩹', kind: 'cura', heal: 90, ratio: 0.5, cd: 12, radius: 1.5, tags: ['vida'] },
  // invocaciones
  torreta:    { name: 'Torreta', icon: '🗼', kind: 'invocar', unit: 'torreta', n: 1, dur: 20, ratio: 0.4, cd: 12, range: 6, charges: 2, tags: ['rayo'] },
  lobo:       { name: 'Lobo espiritual', icon: '🐺', kind: 'invocar', unit: 'lobo', n: 1, dur: 15, ratio: 0.5, follow: true, cd: 16, range: 3, tags: ['vida'] },
  esqueletos: { name: 'Esqueletos', icon: '💀', kind: 'invocar', unit: 'esqueleto', n: 3, dur: 10, ratio: 0.3, follow: true, cd: 15, range: 4, tags: ['sombra'] },
  // definitivas nuevas
  tormenta_g: { name: 'Tormenta global', icon: '⛈', kind: 'global', ult: true, dmg: 170, ratio: 0.8, cd: 80, delay: 1.5, status: [['electrizar', 3]], tags: ['rayo'] },
  golem:      { name: 'Gólem', icon: '🗿', kind: 'invocar', ult: true, unit: 'golem', n: 1, dur: 25, ratio: 1.0, follow: true, cd: 75, range: 5, tags: ['guardia'] },
  pesadilla:  { name: 'Pesadilla', icon: '🌑', kind: 'area', self: true, ult: true, dmg: 120, ratio: 0.8, cd: 65, radius: 7, status: [['miedo', 2]], tags: ['sombra'] },
  ola:        { name: 'Ola gigante', icon: '🌊', kind: 'golpe', ult: true, dmg: 160, ratio: 0.9, cd: 60, range: 8, radius: 8, status: [['empuje', 0.6, 9], ['aturdir', 1]], tags: ['hielo'] },
  gran_garfio:{ name: 'Gran garfio', icon: '⛓', kind: 'proyectil', ult: true, dmg: 200, ratio: 1.0, cd: 55, range: 16, speed: 30, width: 1.2, pull: 'target', status: [['aturdir', 1.2]], tags: ['sombra'] },
  eclipse:    { name: 'Eclipse', icon: '🌘', kind: 'invis', ult: true, allies: true, radius: 12, cd: 80, dur: 4, buff: { ms: 0.3 }, tags: ['sombra'] },
};

// Arquetipos (el héroe que elegís; las cartas lo llevan a otro lado)
export const ARCHETYPES = {
  guerrero: { name: 'Guerrero', icon: '⚔️', desc: 'Cuerpo a cuerpo resistente. Fácil de jugar.', hp: 720, dmg: 48, as: 0.85, range: 1.6, ms: 5.2, armor: 22, regen: 4, q: 'tajo', pref: ['sangre', 'guardia', 'fuego'] },
  tirador:  { name: 'Tirador', icon: '🏹', desc: 'Ataca de lejos y rápido. Frágil.', hp: 560, dmg: 44, as: 1.0, range: 7.5, ms: 5.0, armor: 12, regen: 3, q: 'flecha', pref: ['rayo', 'viento', 'sangre'] },
  mago:     { name: 'Mago', icon: '🔮', desc: 'Habilidades fuertes de lejos.', hp: 580, dmg: 36, as: 0.75, range: 6.5, ms: 5.0, armor: 12, regen: 3, q: 'orbe', pref: ['fuego', 'hielo', 'rayo'] },
  guardian: { name: 'Guardián', icon: '🛡', desc: 'Tanque que aturde y protege.', hp: 920, dmg: 44, as: 0.8, range: 1.7, ms: 5.1, armor: 32, regen: 6, q: 'embestida', pref: ['guardia', 'vida', 'hielo'] },
  asesino:  { name: 'Asesino', icon: '🗡', desc: 'Entra, mata y sale. Arriesgado.', hp: 570, dmg: 45, as: 0.9, range: 1.5, ms: 5.5, armor: 14, regen: 3, q: 'paso', pref: ['sombra', 'sangre', 'viento'] },
};

// Modo Creación: un cuerpo neutro; la «forma» (carta) reemplaza estos números
ARCHETYPES.creado = { name: 'Creado', icon: '✨', desc: 'Lo armás vos con cartas.', hp: 620, dmg: 42, as: 0.8, range: 1.6, ms: 5.2, armor: 16, regen: 4, q: null, pref: [] };

export const MINIONS = {
  melee:  { hp: 320, dmg: 13, as: 0.8, range: 1.3, ms: 3.6, armor: 8, gold: 21, xp: 32, radius: 0.45 },
  ranged: { hp: 230, dmg: 17, as: 0.7, range: 6, ms: 3.6, armor: 0, gold: 16, xp: 26, radius: 0.4 },
  siege:  { hp: 700, dmg: 38, as: 0.5, range: 7, ms: 3.2, armor: 15, gold: 45, xp: 60, radius: 0.65, structMul: 2 },
  // invocaciones de las habilidades (no dan oro ni experiencia)
  torreta:   { hp: 260, dmg: 22, as: 1.0, range: 6.5, ms: 0, armor: 20, gold: 0, xp: 0, radius: 0.5 },
  lobo:      { hp: 380, dmg: 24, as: 1.0, range: 1.4, ms: 6.0, armor: 15, gold: 0, xp: 0, radius: 0.5 },
  esqueleto: { hp: 140, dmg: 14, as: 1.1, range: 1.3, ms: 5.2, armor: 5, gold: 0, xp: 0, radius: 0.4 },
  golem:     { hp: 1400, dmg: 60, as: 0.7, range: 1.8, ms: 4.6, armor: 40, gold: 0, xp: 0, radius: 0.9, structMul: 1.5 },
};

export const RARITY = {
  comun:      { name: 'Común', color: '#cbd5e1' },
  rara:       { name: 'Rara', color: '#38bdf8' },
  epica:      { name: 'Épica', color: '#c084fc' },
  legendaria: { name: 'Legendaria', color: '#fbbf24' },
  maldita:    { name: 'Maldita', color: '#ef4444' },
  definitiva: { name: 'Definitiva', color: '#f472b6' },
  forma:      { name: 'Forma', color: '#34d399' },
  pasiva:     { name: 'Pasiva', color: '#fb923c' },
};
export const armorMul = (a) => 100 / (100 + Math.max(-50, a));
