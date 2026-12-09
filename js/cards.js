// Arena de Cartas · todas las cartas
import { ABILITIES } from './data.js';
// fx: stats (+% salvo armor/regen/range/hpFlat/dmgFlat que son planos), onHit (estados de los ataques básicos),
//     every (cada N ataques), mod (cambia una habilidad), grant (da una habilidad en W o E), trigger (al matar, al recibir daño...),
//     aura (efecto para aliados cercanos), drain (pierde % de vida por segundo)
const cards = [];
const C = (id, name, icon, rarity, tags, desc, fx = {}, extra = {}) => cards.push({ id, name, icon, rarity, tags, desc, fx, ...extra });

/* ---------------- 🔥 FUEGO ---------------- */
C('brasas', 'Brasas', '🔥', 'comun', ['fuego'], '+8 % de daño', { stats: { dmg: 0.08 } });
C('golpe_ardiente', 'Golpe ardiente', '🔥', 'comun', ['fuego'], 'Tus ataques queman (10 por seg., 2 s)', { onHit: [['quemar', 2, 10, 1]] });
C('calor', 'Calor interno', '♨️', 'comun', ['fuego'], '+6 de regeneración', { stats: { regen: 6 } });
C('chispa', 'Chispa', '✨', 'rara', ['fuego'], 'Tu Q quema (16 por seg., 3 s)', { mod: { slot: 'Q', addStatus: [['quemar', 3, 16]] } });
C('estela', 'Estela de fuego', '🔥', 'rara', ['fuego'], 'Tus saltos y proyectiles dejan fuego en el suelo', { mod: { slot: 'all', trail: true } });
C('bola_fuego', 'Bola de fuego', '☄️', 'rara', ['fuego'], 'Nueva habilidad: Bola de fuego (explota y quema)', { grant: 'bolafuego' });
C('campo_llamas', 'Campo de llamas', '🔥', 'rara', ['fuego'], 'Nueva habilidad: un círculo que quema 4 s', { grant: 'murollamas' });
C('combustion', 'Combustión', '💥', 'rara', ['fuego'], 'Al matar, el enemigo explota (80 de daño alrededor)', { trigger: { on: 'kill', explode: 80, cd: 0 } });
C('estandarte_fuego', 'Estandarte ardiente', '🚩', 'rara', ['fuego'], 'Equipo: aliados cercanos queman al golpear', { aura: { onHit: [['quemar', 2, 6, 1]] } }, { team: true });
C('ceniza', 'Pacto de ceniza', '⚱️', 'maldita', ['fuego'], '+35 % de daño · −20 % de vida máxima', { stats: { dmg: 0.35, hp: -0.2 } });
C('fenix', 'Pluma de fénix', '🪶', 'epica', ['fuego'], '+15 % de daño de habilidades y las quemaduras curan 20 % de lo que hacen', { stats: { abilPow: 0.15 }, burnHeal: 0.2 });
C('hoguera', 'Hoguera', '🏕', 'epica', ['fuego'], 'Tus habilidades explotan al final (+2 de radio)', { mod: { slot: 'all', explode: 2 } });

/* ---------------- ❄️ HIELO ---------------- */
C('escarcha', 'Escarcha', '❄️', 'comun', ['hielo'], '+15 de armadura', { stats: { armor: 15 } });
C('toque_frio', 'Toque frío', '🥶', 'comun', ['hielo'], 'Tus ataques ralentizan 20 % (1,5 s)', { onHit: [['frio', 1.5, 0.2, 1]] });
C('aliento', 'Aliento gélido', '🌬', 'comun', ['hielo'], '+10 % de reducción de recarga', { stats: { cdr: 0.1 } });
C('cristal', 'Filo de cristal', '💎', 'rara', ['hielo'], 'Tu Q congela 1 s', { mod: { slot: 'Q', addStatus: [['congelar', 1, 0.6]] } });
C('nova_helada', 'Nova helada', '❄️', 'rara', ['hielo'], 'Nueva habilidad: Nova helada a tu alrededor', { grant: 'nova' });
C('lanza_hielo', 'Lanza de hielo', '🧊', 'rara', ['hielo'], 'Nueva habilidad: proyectil que congela', { grant: 'lanzahielo' });
C('fragmentos', 'Fragmentos', '🔹', 'rara', ['hielo'], 'Tus proyectiles se parten en 3 al pegar', { mod: { slot: 'all', split: 3 } });
C('coraza_hielo', 'Coraza de hielo', '🧊', 'rara', ['hielo'], 'Con menos de 30 % de vida, un escudo de 200 (cada 40 s)', { trigger: { on: 'lowhp', shield: 200, cd: 40 } });
C('invierno', 'Invierno', '🏔', 'rara', ['hielo'], 'Equipo: aliados cercanos +12 de armadura', { aura: { stats: { armor: 12 } } }, { team: true });
C('corazon_helado', 'Corazón helado', '🥶', 'maldita', ['hielo'], '+30 % de vida · −15 % de velocidad', { stats: { hp: 0.3, ms: -0.15 } });
C('glaciar', 'Glaciar', '🏔', 'epica', ['hielo'], 'Ralentizar a un enemigo le quita también 15 % de velocidad de ataque y +radio de habilidades', { stats: { abilPow: 0.1 }, mod: { slot: 'all', radiusMul: 1.3 } });
C('permafrost', 'Permafrost', '🧊', 'epica', ['hielo'], 'Cada 5.º ataque congela 1 s', { every: { n: 5, status: ['congelar', 1, 0.7] } });

/* ---------------- ⚡ RAYO ---------------- */
C('estatica', 'Estática', '⚡', 'comun', ['rayo'], '+12 % de velocidad de ataque', { stats: { as: 0.12 } });
C('carga', 'Carga', '🔋', 'comun', ['rayo'], 'Tus ataques electrizan', { onHit: [['electrizar', 3, 0, 1]] });
C('reflejos', 'Reflejos', '💫', 'comun', ['rayo'], '+6 % de velocidad', { stats: { ms: 0.06 } });
C('arco_voltaico', 'Arco voltaico', '⚡', 'rara', ['rayo'], 'Tu Q salta a 2 enemigos más', { mod: { slot: 'Q', bounce: 2 } });
C('cadena_rayos', 'Cadena de rayos', '⚡', 'rara', ['rayo'], 'Nueva habilidad: rayo que salta entre 3 enemigos', { grant: 'cadena' });
C('descarga', 'Descarga', '🌩', 'rara', ['rayo'], 'Nueva habilidad: rayo desde el cielo que aturde', { grant: 'tormenta' });
C('sobrecarga', 'Sobrecarga', '🔆', 'rara', ['rayo'], 'Cada 4.º ataque lanza un rayo a 3 enemigos', { every: { n: 4, chain: 3, dmg: 45 } });
C('dinamo', 'Dínamo', '🔄', 'rara', ['rayo'], 'Al usar una habilidad, +25 % de velocidad de ataque 3 s', { trigger: { on: 'cast', buff: { as: 0.25 }, dur: 3, cd: 0 } });
C('pararrayos', 'Pararrayos', '🗼', 'rara', ['rayo'], 'Equipo: aliados cercanos +12 % de velocidad de ataque', { aura: { stats: { as: 0.12 } } }, { team: true });
C('cortocircuito', 'Cortocircuito', '🔌', 'maldita', ['rayo'], '+40 % de velocidad de ataque · recibís +20 % de daño', { stats: { as: 0.4, dmgTaken: 0.2 } });
C('tesla', 'Bobina Tesla', '🌀', 'epica', ['rayo'], 'Tus habilidades se recargan 20 % más rápido y rebotan 1 vez', { stats: { cdr: 0.2 }, mod: { slot: 'all', bounce: 1 } });
C('trueno', 'Trueno', '🌩', 'epica', ['rayo'], 'Los golpes a enemigos electrizados hacen +25 %', { vsStatus: { electrizar: 0.25 } });

/* ---------------- 🩸 SANGRE ---------------- */
C('colmillo', 'Colmillo', '🦷', 'comun', ['sangre'], '+8 % de robo de vida', { stats: { ls: 0.08 } });
C('herida', 'Herida', '🩸', 'comun', ['sangre'], 'Tus ataques hacen sangrar', { onHit: [['sangrar', 3, 8, 1]] });
C('vigor', 'Vigor', '💪', 'comun', ['sangre'], '+10 % de vida', { stats: { hp: 0.1 } });
C('sed', 'Sed de sangre', '🧛', 'rara', ['sangre'], 'Tu Q cura el 35 % del daño que hace', { mod: { slot: 'Q', heal: 0.35 } });
C('sangria', 'Sangría', '🩸', 'rara', ['sangre'], 'Nueva habilidad: tajo que te cura', { grant: 'sangria' });
C('pacto_sangre', 'Pacto de sangre', '💉', 'rara', ['sangre'], 'Nueva habilidad: +50 % velocidad de ataque y robo de vida (cuesta vida)', { grant: 'pacto' });
C('festin', 'Festín', '🍖', 'rara', ['sangre'], 'Al matar, curás 15 % de tu vida', { trigger: { on: 'kill', healPct: 0.15, cd: 0 } });
C('ira', 'Ira', '😤', 'rara', ['sangre'], '+1 % de daño por cada 2 % de vida que te falta', { rage: 0.5 });
C('estandarte_sangre', 'Estandarte de sangre', '🚩', 'rara', ['sangre'], 'Equipo: aliados cercanos +6 % de robo de vida', { aura: { stats: { ls: 0.06 } } }, { team: true });
C('hemofilia', 'Hemofilia', '🩸', 'maldita', ['sangre'], '+20 % de robo de vida · perdés 1 % de vida por segundo fuera de pelea', { stats: { ls: 0.2 }, drain: 0.01 });
C('carniceria', 'Carnicería', '🔪', 'epica', ['sangre'], 'Tus golpes hacen +4 % de la vida actual del enemigo', { pctHit: 0.04 });
C('vampiro', 'Señor vampiro', '🦇', 'epica', ['sangre'], 'El robo de vida también funciona con habilidades (al 50 %)', { spellVamp: 0.5 });

/* ---------------- 🛡 GUARDIA ---------------- */
C('placas', 'Placas', '🛡', 'comun', ['guardia'], '+20 de armadura', { stats: { armor: 20 } });
C('robusto', 'Robusto', '🪨', 'comun', ['guardia'], '+150 de vida', { stats: { hpFlat: 150 } });
C('firme', 'Paso firme', '🦶', 'comun', ['guardia'], 'Los aturdimientos y raíces te duran 30 % menos', { tenacity: 0.3 });
C('baluarte', 'Baluarte', '🏰', 'rara', ['guardia'], 'Tu Q te da un escudo de 80', { mod: { slot: 'Q', shieldOnCast: 80 } });
C('escudo', 'Escudo', '🛡', 'rara', ['guardia'], 'Nueva habilidad: escudo propio', { grant: 'escudo' });
C('bastion', 'Bastión', '🏯', 'rara', ['guardia'], 'Nueva habilidad: escudo para aliados cercanos', { grant: 'bastion' });
C('espinas', 'Espinas', '🌵', 'rara', ['guardia'], 'Devolvés 20 de daño a quien te golpea', { trigger: { on: 'hitTaken', thorns: 20, cd: 0 } });
C('ultima_linea', 'Última línea', '🧱', 'rara', ['guardia'], 'Con menos de 25 % de vida, +40 de armadura', { lowArmor: 40 });
C('formacion', 'Formación', '🚩', 'rara', ['guardia'], 'Equipo: aliados cercanos +15 de armadura', { aura: { stats: { armor: 15 } } }, { team: true });
C('yunque', 'Yunque', '⚒', 'maldita', ['guardia'], '+50 de armadura · −25 % de daño', { stats: { armor: 50, dmg: -0.25 } });
C('egida', 'Égida', '🔰', 'epica', ['guardia'], 'Cada 12 s, bloqueás por completo el próximo golpe', { aegis: 12 });
C('provocacion', 'Provocación', '😠', 'epica', ['guardia'], 'Tu Q aturde 0,6 s y tenés +200 de vida', { stats: { hpFlat: 200 }, mod: { slot: 'Q', addStatus: [['aturdir', 0.6]] } });

/* ---------------- 🌪 VIENTO ---------------- */
C('brisa', 'Brisa', '🍃', 'comun', ['viento'], '+8 % de velocidad', { stats: { ms: 0.08 } });
C('agil', 'Ágil', '🤸', 'comun', ['viento'], '+10 % de velocidad de ataque y +4 % de velocidad', { stats: { as: 0.1, ms: 0.04 } });
C('alcance', 'Viento a favor', '🎐', 'comun', ['viento'], '+1,2 de alcance de ataque y habilidades +15 %', { stats: { range: 1.2 }, mod: { slot: 'all', rangeMul: 1.15 } });
C('remolino', 'Remolino', '🌀', 'rara', ['viento'], 'Tu Q empuja a los enemigos', { mod: { slot: 'Q', addStatus: [['empuje', 0.35, 5]] } });
C('rafaga', 'Ráfaga', '💨', 'rara', ['viento'], 'Nueva habilidad: un salto rápido', { grant: 'rafaga' });
C('tornado', 'Tornado', '🌪', 'rara', ['viento'], 'Nueva habilidad: tornado que atraviesa y empuja', { grant: 'tornado' });
C('doble', 'Doble filo', '🔁', 'rara', ['viento'], 'Tu Q lanza 1 proyectil más', { mod: { slot: 'Q', count: 1 } });
C('impulso', 'Impulso', '🏃', 'rara', ['viento'], 'Al usar una habilidad, +30 % de velocidad 2 s', { trigger: { on: 'cast', buff: { ms: 0.3 }, dur: 2, cd: 0 } });
C('vendaval', 'Vendaval', '🚩', 'rara', ['viento'], 'Equipo: aliados cercanos +10 % de velocidad', { aura: { stats: { ms: 0.1 } } }, { team: true });
C('pluma', 'Cuerpo de pluma', '🪶', 'maldita', ['viento'], '+25 % de velocidad · −20 de armadura', { stats: { ms: 0.25, armor: -20 } });
C('bumeran', 'Bumerán', '🪃', 'epica', ['viento'], 'Tus proyectiles vuelven y pegan otra vez', { mod: { slot: 'all', returns: true } });
C('ojo_tormenta', 'Ojo de la tormenta', '🌪', 'epica', ['viento'], 'Tus habilidades recargan 15 % más rápido y +1 proyectil en todas', { stats: { cdr: 0.15 }, mod: { slot: 'all', count: 1 } });

/* ---------------- 🌑 SOMBRA ---------------- */
C('acecho', 'Acecho', '🌑', 'comun', ['sombra'], '+12 % de probabilidad de crítico', { stats: { crit: 0.12 } });
C('filo_oscuro', 'Filo oscuro', '🗡', 'comun', ['sombra'], '+20 de daño plano', { stats: { dmgFlat: 20 } });
C('sigilo', 'Sigilo', '🤫', 'comun', ['sombra'], '+6 % de velocidad y +6 % de daño', { stats: { ms: 0.06, dmg: 0.06 } });
C('golpe_bajo', 'Golpe bajo', '🎯', 'rara', ['sombra'], 'Tu Q marca: el enemigo recibe +20 % de daño 4 s', { mod: { slot: 'Q', addStatus: [['marca', 4, 0.2]] } });
C('velo', 'Velo', '👤', 'rara', ['sombra'], 'Nueva habilidad: invisible 3 s y más rápido', { grant: 'velo' });
C('daga', 'Daga sombría', '🔪', 'rara', ['sombra'], 'Nueva habilidad: daga que marca', { grant: 'daga' });
C('cazador', 'Cazador', '🐺', 'rara', ['sombra'], 'Al matar o asistir, tus habilidades se recargan del todo', { trigger: { on: 'takedown', resetCd: true, cd: 0 } });
C('verdugo', 'Verdugo', '⚰️', 'rara', ['sombra'], '+25 % de daño a enemigos con menos de 40 % de vida', { execBonus: 0.25 });
C('niebla', 'Manto de niebla', '🚩', 'rara', ['sombra'], 'Equipo: aliados cercanos +8 % de crítico', { aura: { stats: { crit: 0.08 } } }, { team: true });
C('alma_vendida', 'Alma vendida', '👹', 'maldita', ['sombra'], 'Críticos ×2,2 · −25 % de vida', { stats: { hp: -0.25 }, critMul: 0.6 });
C('asesinato', 'Asesinato', '💀', 'epica', ['sombra'], '+25 % de crítico y los críticos hacen ×2', { stats: { crit: 0.25 }, critMul: 0.4 });
C('sombra_doble', 'Sombra doble', '👥', 'epica', ['sombra'], 'Tu Q se repite medio segundo después (al 50 %)', { mod: { slot: 'Q', echo: 0.5 } });

/* ---------------- 🌿 VIDA ---------------- */
C('savia', 'Savia', '🌿', 'comun', ['vida'], '+8 de regeneración', { stats: { regen: 8 } });
C('raiz_fuerte', 'Raíz fuerte', '🌳', 'comun', ['vida'], '+12 % de vida', { stats: { hp: 0.12 } });
C('rocio', 'Rocío', '💧', 'comun', ['vida'], 'Tus curas y escudos son 20 % más fuertes', { stats: { healPow: 0.2 } });
C('espino', 'Espino', '🌱', 'rara', ['vida'], 'Tu Q enraiza 0,8 s', { mod: { slot: 'Q', addStatus: [['raiz', 0.8]] } });
C('cura', 'Cura', '💚', 'rara', ['vida'], 'Nueva habilidad: cura en área', { grant: 'cura' });
C('raices', 'Raíces', '🌱', 'rara', ['vida'], 'Nueva habilidad: raíces que atrapan', { grant: 'raices' });
C('fotosintesis', 'Fotosíntesis', '☀️', 'rara', ['vida'], 'Fuera de pelea regenerás ×3', { oocRegen: 3 });
C('semilla', 'Semilla', '🌰', 'rara', ['vida'], 'Al usar una habilidad, curás 30 (más tus curas)', { trigger: { on: 'cast', heal: 30, cd: 0 } });
C('bosque', 'Bosque sagrado', '🚩', 'rara', ['vida'], 'Equipo: aliados cercanos +6 de regeneración', { aura: { stats: { regen: 6 } } }, { team: true });
C('hongos', 'Hongos', '🍄', 'maldita', ['vida'], '+80 % de regeneración y curas · −20 % de daño', { stats: { regen: 10, healPow: 0.8, dmg: -0.2 } });
C('arbol', 'Árbol de la vida', '🌳', 'epica', ['vida'], '+25 % de vida y +10 de regeneración', { stats: { hp: 0.25, regen: 10 } });
C('primavera', 'Primavera', '🌸', 'epica', ['vida'], 'Tus curas también curan a aliados cercanos', { mod: { slot: 'all', heal: 0.2 }, stats: { healPow: 0.25 } });

/* ---------------- Sin etiqueta ---------------- */
C('fuerza', 'Fuerza', '💪', 'comun', [], '+14 % de daño y +4 de armadura', { stats: { dmg: 0.14, armor: 4 } });
C('robustez', 'Robustez', '❤️', 'comun', [], '+18 % de vida y +2 de regeneración', { stats: { hp: 0.18, regen: 2 } });
C('concentracion', 'Concentración', '🧠', 'comun', [], '+15 % de reducción de recarga y +8 % de daño de habilidades', { stats: { cdr: 0.15, abilPow: 0.08 } });
C('botas', 'Botas', '👢', 'comun', [], '+10 % de velocidad', { stats: { ms: 0.1 } });
C('punteria', 'Puntería', '🎯', 'comun', [], '+10 % de crítico', { stats: { crit: 0.1 } });
C('coraza', 'Coraza', '🦺', 'comun', [], '+18 de armadura', { stats: { armor: 18 } });
C('codicia', 'Codicia', '🪙', 'comun', [], '+40 % de oro', { goldMul: 0.4 });
C('sabiduria', 'Sabiduría', '📘', 'comun', [], '+30 % de experiencia', { xpMul: 0.3 });
C('poder', 'Poder arcano', '🔮', 'rara', [], '+20 % de daño de habilidades', { stats: { abilPow: 0.2 } });
C('eco', 'Eco', '🔊', 'epica', [], 'Tu Q se repite al instante una vez cada 10 s', { mod: { slot: 'Q', echo: 0.8 }, echoCd: 10 });
C('carga_extra', 'Carga extra', '🔋', 'epica', [], 'Tu Q tiene 2 cargas', { mod: { slot: 'Q', charges: 1 } });
C('cristal_maldito', 'Cristal maldito', '🔻', 'maldita', [], '+40 % de daño de habilidades · recibís +25 % de daño', { stats: { abilPow: 0.4, dmgTaken: 0.25 } });

/* ---------------- Definitivas (nivel 6) ---------------- */
function ultDesc(A) {
  if (A.kind === 'global') return `golpea a TODOS los héroes rivales del mapa (${A.dmg} de daño)`;
  if (A.kind === 'invocar') return `invoca un ${A.unit} enorme que pelea a tu lado ${A.dur} s`;
  if (A.pull) return `garfio gigante que trae al rival y lo aturde`;
  if (A.kind === 'golpe') return `ola que empuja y aturde a todos delante tuyo`;
  if ((A.status || []).some(s => s[0] === 'miedo')) return `todos los cercanos huyen aterrados ${A.status[0][1]} s`;
  return { area: `golpe en área de ${A.dmg} de daño`, zona: `zona de ${A.dur} s${A.pull ? ' que atrae' : ''}`, cadena: `rayo que salta ${A.jumps} veces`, buff: `+${Math.round(((A.buff || {}).as || 0) * 100)} % vel. de ataque y robo de vida ${A.dur} s`, escudo: `escudo a todos los aliados cercanos`, salto: `salto que remata a los que tienen menos de ${Math.round((A.execute || 0) * 100)} % de vida`, cura: `cura grande a todo el equipo cercano`, invis: `equipo invisible ${A.dur} s` }[A.kind] || A.kind;
}
for (const [id, ab] of [['meteoro', 'fuego'], ['ventisca', 'hielo'], ['juicio', 'rayo'], ['frenesi', 'sangre'], ['fortaleza', 'guardia'], ['huracan', 'viento'], ['ejecutor', 'sombra'], ['renacer', 'vida'], ['lluvia', null], ['eclipse', 'sombra'], ['tormenta_g', 'rayo'], ['golem', 'guardia'], ['pesadilla', 'sombra'], ['ola', 'hielo'], ['gran_garfio', 'sombra']]) {
  const A = ABILITIES[id]; cards.push({ id: 'ult_' + id, name: A.name, icon: A.icon, rarity: 'definitiva', tags: ab ? [ab] : [], desc: 'Definitiva (R): ' + ultDesc(A), fx: { grant: id, slot: 'R' }, ultOf: id });
}


/* ---------------- ✨ MODO CREACIÓN: habilidades como cartas ---------------- */
// Una carta por habilidad. En Modo Creación llenan Q → W → E; en el Clásico, W → E.
const AB_CARD = [
  // [habilidad, rareza, descripción corta, soloCreación]
  ['tajo', 'comun', 'Tajo en abanico delante tuyo', true], ['flecha', 'comun', 'Flecha larga que atraviesa', true], ['orbe', 'comun', 'Orbe que explota al impactar', true],
  ['embestida', 'rara', 'Salto que aturde al llegar', true], ['paso', 'rara', 'Salto sombrío que golpea', true],
  ['garfio', 'rara', 'Gancho: trae al primer enemigo hacia vos y lo aturde un instante'], ['ancla', 'rara', 'Ancla: te lleva volando hasta el primer enemigo que toca'],
  ['latigo', 'comun', 'Látigo que enraiza 1,5 s'], ['parpadeo', 'comun', 'Teletransporte corto instantáneo (pasa muros)'],
  ['arremetida', 'comun', 'Carga corta que aturde'], ['danza', 'epica', 'Tres saltos seguidos; si matás, se recargan'], ['voltereta', 'comun', 'Rodás y tu próximo ataque pega +60 %'],
  ['muro_hielo', 'rara', 'Levanta un muro de hielo que bloquea el paso 4 s'], ['muralla', 'rara', 'Levanta un muro de piedra que bloquea el paso'],
  ['grito', 'rara', 'Los enemigos cercanos huyen aterrados 1,2 s'], ['desafio', 'rara', 'Obliga a los cercanos a atacarte y te da escudo'],
  ['sello', 'rara', 'Proyectil que silencia: no pueden usar habilidades 1,6 s'], ['choque', 'comun', 'Onda que empuja lejos a los enemigos'],
  ['enredadera', 'comun', 'Raíces en una zona tras un instante'], ['sismo', 'rara', 'Golpe al suelo que aturde a tu alrededor'],
  ['hongo', 'rara', 'Plantás hongos invisibles que explotan al pisarlos (3 cargas)'], ['cepo', 'rara', 'Trampa invisible que congela (2 cargas)'],
  ['lanza_luz', 'comun', 'Lanza muy larga y rápida que atraviesa'], ['disco', 'comun', 'Disco que va y vuelve'], ['abanico', 'comun', 'Cuatro dagas en abanico'],
  ['cometa', 'rara', 'Cae un cometa en la zona tras 1 s'], ['granizo', 'comun', 'Zona de granizo que ralentiza'], ['mordida', 'rara', 'Mordida: mucho más daño a enemigos con poca vida y te cura'],
  ['rayo_conc', 'rara', 'Rayo instantáneo de punta a punta'], ['torbellino', 'comun', 'Girás golpeando a todos alrededor'], ['marca_caza', 'comun', 'Marca: el objetivo recibe +25 % de daño 5 s'],
  ['dardo', 'comun', 'Dardo que envenena fuerte 5 s'], ['llamarada', 'comun', 'Llamarada en cono que quema'],
  ['etereo', 'rara', 'Te volvés intocable 1,5 s (no te pueden apuntar)'], ['piel_piedra', 'comun', 'Escudo de piedra grande'], ['vendaje', 'comun', 'Te curás a vos mismo'],
  ['torreta', 'rara', 'Plantás una torreta que dispara 20 s (2 cargas)'], ['lobo', 'rara', 'Invocás un lobo que te sigue y pelea 15 s'], ['esqueletos', 'rara', 'Invocás 3 esqueletos 10 s'],
];
for (const [id, rar, desc, only] of AB_CARD) { const A = ABILITIES[id]; C('hab_' + id, A.name, A.icon, rar, A.tags.length ? A.tags.slice() : [], 'Habilidad: ' + desc, { grant: id }, only ? { creacion: true } : {}); }

/* ---------------- ✨ MODO CREACIÓN: forma del cuerpo (se elige al empezar) ---------------- */
const F = (id, name, icon, tag, desc, form, extra = {}) => C('forma_' + id, name, icon, 'forma', [tag], desc, { form, ...extra }, { creacion: true });
F('hierro', 'Cuerpo de hierro', '🛡', 'guardia', 'Cuerpo a cuerpo · mucha vida y armadura · lento', { hp: 840, dmg: 40, as: 0.72, range: 1.7, ms: 5.0, armor: 30, regen: 6 });
F('agil', 'Cuerpo ágil', '🌪', 'viento', 'Cuerpo a cuerpo · rápido y ataca seguido', { hp: 610, dmg: 44, as: 0.98, range: 1.6, ms: 5.7, armor: 15, regen: 4 });
F('arquero', 'Cuerpo de arquero', '🏹', 'rayo', 'A distancia (7,5 m) · frágil', { hp: 550, dmg: 44, as: 0.95, range: 7.5, ms: 5.0, armor: 11, regen: 3 });
F('arcano', 'Cuerpo arcano', '🔮', 'fuego', 'A distancia (6,5 m) · +20 % de daño de habilidades', { hp: 570, dmg: 35, as: 0.75, range: 6.5, ms: 5.0, armor: 11, regen: 3 }, { stats: { abilPow: 0.2 } });
F('bestia', 'Cuerpo de bestia', '🐺', 'sangre', 'Cuerpo a cuerpo · 8 % de robo de vida', { hp: 700, dmg: 47, as: 0.85, range: 1.7, ms: 5.3, armor: 20, regen: 4 }, { stats: { ls: 0.08 } });
F('espiritu', 'Cuerpo espiritual', '🌿', 'vida', 'A distancia (6 m) · curas +25 %', { hp: 590, dmg: 34, as: 0.8, range: 6, ms: 5.2, armor: 13, regen: 5 }, { stats: { healPow: 0.25 } });
F('sombra', 'Cuerpo de sombra', '🌑', 'sombra', 'Cuerpo a cuerpo · 12 % de crítico · rápido', { hp: 570, dmg: 47, as: 0.9, range: 1.6, ms: 5.6, armor: 13, regen: 3 }, { stats: { crit: 0.12 } });
F('escarcha', 'Cuerpo de escarcha', '❄️', 'hielo', 'A distancia (6 m) · tus ataques ralentizan', { hp: 600, dmg: 38, as: 0.8, range: 6, ms: 5.0, armor: 15, regen: 4 }, { onHit: [['frio', 1, 0.15, 1]] });

/* ---------------- ✨ MODO CREACIÓN: pasivas (una sola, se elige al empezar) ---------------- */
const PS = (id, name, icon, tags, desc, fx) => C('pasiva_' + id, name, icon, 'pasiva', tags, 'Pasiva: ' + desc, fx, { creacion: true });
PS('almas', 'Cosechador de almas', '👻', ['sombra'], '+3 de daño para siempre por cada derribo', { souls: 3 });
PS('hoja', 'Hoja encantada', '🗡', ['rayo'], 'Después de usar una habilidad, tu próximo ataque pega +70 %', { spellblade: 0.7 });
PS('tercer', 'Tercer golpe', '3️⃣', ['viento'], 'Cada 3.er ataque pega +40 y ralentiza', { every: { n: 3, bonus: 40, ratio: 0.3, status: ['frio', 1.5, 0.35] } });
PS('furia', 'Furia', '😤', ['sangre'], 'Más daño cuanto menos vida tenés (hasta +50 %)', { rage: 1 });
PS('ultimo', 'Último aliento', '🫁', ['guardia'], 'Con menos de 30 % de vida, escudo de 250 (cada 45 s)', { trigger: { on: 'lowhp', shield: 250, cd: 45 } });
PS('cazador', 'Instinto cazador', '🐾', ['sombra'], '+25 % de daño a enemigos con cualquier estado', { vsStatus: { any: 0.25 } });
PS('piedra', 'Corazón de piedra', '🪨', ['guardia'], '+20 de armadura y 30 % menos de aturdimientos', { stats: { armor: 20 }, tenacity: 0.3 });
PS('fantasma', 'Paso fantasma', '💨', ['viento'], 'Al derribar a alguien: invisible 2 s y +velocidad', { trigger: { on: 'takedown', invis: 2, buff: { ms: 0.4 }, dur: 2, cd: 0 } });
PS('verdugo', 'Verdugo', '🪓', ['sangre'], 'Rematás a los héroes con menos de 10 % de vida', { execBonus: 0.1 });
PS('mente', 'Mente rápida', '🧠', ['rayo'], '−15 % de recarga y +10 % de daño de habilidades', { stats: { cdr: 0.15, abilPow: 0.1 } });
PS('naturaleza', 'Fuerza natural', '🌳', ['vida'], 'Fuera de combate regenerás el triple', { oocRegen: 3, stats: { regen: 3 } });
PS('ascuas', 'Corazón de ascuas', '♨️', ['fuego'], 'Tus ataques y habilidades queman un poco', { onHit: [['quemar', 2, 8, 1]], mod: { slot: 'all', addStatus: [['quemar', 2, 8]] } });

/* ---------------- Evoluciones (aparecen cuando tenés las dos cartas) ---------------- */
const EVO = [];
const E = (id, name, icon, needs, tags, desc, fx) => { EVO.push({ id, needs }); cards.push({ id, name, icon, rarity: 'legendaria', tags, desc, fx, evolution: needs }); };
E('infierno', 'Infierno', '🌋', ['golpe_ardiente', 'brasas'], ['fuego'], 'Tus ataques queman el triple y +15 % de daño', { stats: { dmg: 0.15 }, onHit: [['quemar', 3, 30, 1]] });
E('sol_negro', 'Sol negro', '🌞', ['bola_fuego', 'hoguera'], ['fuego'], 'Todas tus habilidades lanzan además una bola de fuego', { mod: { slot: 'all', extraFire: true, dmgMul: 1.15 } });
E('cero_absoluto', 'Cero absoluto', '🥶', ['toque_frio', 'permafrost'], ['hielo'], 'Cada 3.er ataque congela 1,5 s', { every: { n: 3, status: ['congelar', 1.5, 0.8] } });
E('tormenta_polar', 'Tormenta polar', '🌨', ['escarcha', 'estatica'], ['hielo', 'rayo'], 'Tus rayos ralentizan y tus hielos electrizan: Superconducción a cada rato', { onHit: [['frio', 1.5, 0.3, 1], ['electrizar', 3, 0, 1]], stats: { abilPow: 0.2 } });
E('dios_rayo', 'Dios del rayo', '⚡', ['sobrecarga', 'estatica'], ['rayo'], 'Cada 2.º ataque lanza un rayo a 4 enemigos', { every: { n: 2, chain: 4, dmg: 60 } });
E('sangre_eterna', 'Sangre eterna', '🧛', ['colmillo', 'vampiro'], ['sangre'], '+25 % de robo de vida en todo y +15 % de vida', { stats: { ls: 0.25, hp: 0.15 }, spellVamp: 1 });
E('berserker', 'Berserker', '😡', ['ira', 'pacto_sangre'], ['sangre'], 'Ira doble y +30 % de velocidad de ataque', { rage: 1, stats: { as: 0.3 } });
E('fortaleza_viva', 'Fortaleza viva', '🏯', ['placas', 'espinas'], ['guardia'], '+40 de armadura y devolvés 60 de daño', { stats: { armor: 40 }, trigger: { on: 'hitTaken', thorns: 60, cd: 0 } });
E('ciclon', 'Ciclón', '🌀', ['tornado', 'bumeran'], ['viento'], 'Tus proyectiles atraviesan, vuelven y son el doble de grandes', { mod: { slot: 'all', pierce: true, returns: true, widthMul: 2 } });
E('fantasma', 'Fantasma', '👻', ['velo', 'cazador'], ['sombra'], 'Al matar o asistir: invisible 3 s y recargás todo', { trigger: { on: 'takedown', resetCd: true, invis: 3, cd: 0 } });
E('bosque_eterno', 'Bosque eterno', '🌳', ['arbol', 'cura'], ['vida'], 'Tu cura se recarga el doble de rápido y cura +60 %', { stats: { healPow: 0.6 }, mod: { slot: 'all', cdMul: 0.7 } });
E('espejo', 'Espejo arcano', '🪞', ['eco', 'sombra_doble'], ['sombra'], 'Todas tus habilidades se repiten', { mod: { slot: 'all', echo: 0.6 } });

/* ---------------- Legendarias de equipo (el Coloso) ---------------- */
C('bendicion_coloso', 'Bendición del Coloso', '🗿', 'legendaria', [], 'Equipo: +15 % de daño y +15 % de vida', { stats: { dmg: 0.15, hp: 0.15 } }, { boss: true });
C('corona', 'Corona de la arena', '👑', 'legendaria', [], '+25 % de oro y experiencia, +15 % de daño y vida, +10 % de velocidad de ataque', { goldMul: 0.25, xpMul: 0.25, stats: { dmg: 0.15, hp: 0.15, as: 0.1 } }, { boss: true });
C('furia_coloso', 'Furia del Coloso', '💢', 'legendaria', [], '+30 % de daño a torres y súbditos, +10 % de velocidad', { structDmg: 0.3, stats: { ms: 0.1 } }, { boss: true });
C('vision', 'Ojo que todo ve', '👁', 'legendaria', [], '+20 % de recarga y crítico', { stats: { cdr: 0.2, crit: 0.2 } }, { boss: true });

export const CARDS = cards;
export const CARD = Object.fromEntries(cards.map(c => [c.id, c]));
export const EVOLUTIONS = EVO;
