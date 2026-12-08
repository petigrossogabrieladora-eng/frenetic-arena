// Arena de Cartas · explica qué hace cada carta con números concretos para TU héroe
import { ABILITIES, REACTIONS, TAGS } from './data.js';
import { CARD } from './cards.js';
import { rebuild } from './sim.js';

const r0 = (v) => Math.round(v);
const r1 = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const pc = (v) => Math.round(v * 100) + ' %';

export function statusText(s) {
  const [id, d, p] = s;
  switch (id) {
    case 'quemar': return `🔥 <b>Quemar</b>: ${r0(p)} de daño por segundo durante ${r1(d)} s`;
    case 'frio': return `🥶 <b>Ralentizar</b>: se mueve ${pc(p)} más lento durante ${r1(d)} s`;
    case 'congelar': return `🧊 <b>Congelar</b>: casi no se mueve (−${pc(p)}) y ataca más lento durante ${r1(d)} s`;
    case 'sangrar': return `🩸 <b>Sangrar</b>: ${r0(p)} de daño por segundo durante ${r1(d)} s (×1,5 si se mueve)`;
    case 'aturdir': return `💫 <b>Aturdir</b>: no puede moverse, atacar ni lanzar nada durante ${r1(d)} s`;
    case 'raiz': return `🌱 <b>Enraizar</b>: no puede moverse durante ${r1(d)} s (sí atacar)`;
    case 'marca': return `🎯 <b>Marcar</b>: recibe +${pc(p)} de daño de todos durante ${r1(d)} s`;
    case 'empuje': return `💨 <b>Empujar</b>: lo aleja de vos`;
    case 'silencio': return `🤐 <b>Silenciar</b>: no puede usar habilidades durante ${r1(d)} s`;
    case 'miedo': return `😱 <b>Aterrar</b>: huye de vos sin poder atacar ni lanzar nada durante ${r1(d)} s`;
    case 'provocar': return `📣 <b>Provocar</b>: está obligado a atacarte durante ${r1(d)} s`;
    case 'electrizar': return `⚡ <b>Electrizar</b>: durante ${r1(d)} s recibe +20 % de daño de Rayo, y si lo golpea Hielo queda aturdido`;
  }
  return id;
}
const TRIG = { kill: 'Se activa sola al matar a alguien', lowhp: 'Se activa sola cuando te queda poca vida', cast: 'Se activa sola cada vez que usás una habilidad', hitTaken: 'Se activa sola cuando te golpean', hit: 'Se activa sola al golpear', revive: 'Se activa sola al morir' };

// texto completo de una habilidad con los números reales del héroe
export function abilityText(h, ab) {
  const D = ab.def, M = ab.m, dmg = ((D.dmg || 0) + (D.ratio || 0) * h.dmg) * M.dmgMul, cd = D.cd * M.cdMul * (1 - (h.cdr || 0));
  const R = (D.range || 0) * M.rangeMul, rad = (D.radius || 0) * M.radiusMul, parts = [];
  switch (D.kind) {
    case 'proyectil': parts.push(`Dispara un proyectil de <b>${r0(dmg)}</b> de daño hasta ${r1(R)} m${M.pierce ? ' que atraviesa a todos' : ''}`); break;
    case 'area': parts.push(D.self ? `Golpea a tu alrededor (${r1(rad)} m) con <b>${r0(dmg)}</b> de daño` : `Golpea una zona de ${r1(rad)} m${D.delay ? ` tras ${r1(D.delay)} s` : ''} con <b>${r0(dmg)}</b> de daño (alcance ${r1(R)} m)`); break;
    case 'zona': parts.push(`Deja un área de ${r1(rad)} m durante ${D.dur} s que hace <b>${r0(dmg)}</b> por segundo${D.pull ? ' y atrae a los enemigos al centro' : ''}`); break;
    case 'golpe': parts.push(`Golpe en abanico delante tuyo (${r1(rad)} m) de <b>${r0(dmg)}</b> de daño`); break;
    case 'muro': parts.push(`Levanta un muro de ${r1((D.width || 6) * M.widthMul)} m que nadie puede cruzar durante ${D.dur} s${dmg > 0 ? ` y hace <b>${r0(dmg)}</b> a quien esté pegado` : ''} (alcance ${r1(R)} m)`); break;
    case 'global': parts.push(`Golpea a <b>todos</b> los héroes rivales del mapa con <b>${r0(dmg)}</b> de daño tras ${r1(D.delay)} s`); break;
    case 'invocar': parts.push(`Invoca ${D.n > 1 ? D.n + ' ' + D.unit + 's' : 'un ' + D.unit} que ${D.follow ? 'te sigue y ' : ''}pelea ${D.dur} s`); break;
    case 'intocable': parts.push(`Durante ${D.dur} s nadie te puede apuntar ni golpear${D.buff ? ` y +${pc(D.buff.ms || 0)} de velocidad` : ''}`); break;
    case 'trampa': parts.push(`Plantás una trampa invisible para el rival; al pisarla explota (${r1((D.explode || 2) * M.radiusMul)} m) con <b>${r0(dmg)}</b> de daño. Dura ${D.dur} s`); break;
    case 'salto': if (D.blink) { parts.push(`Te teletransportás al instante hasta ${r1(R)} m`); break; } if (D.empower) { parts.push(`Rodás ${r1(R)} m y tu próximo ataque pega +${pc(D.empower)}`); break; } parts.push(dmg > 0 ? `Saltás hasta ${r1(R)} m y golpeás con <b>${r0(dmg)}</b> de daño` : `Saltás rápido hasta ${r1(R)} m (sirve para escapar o perseguir)`); if (D.execute) parts.push(`remata si le queda menos de ${pc(D.execute)} de vida`); break;
    case 'escudo': parts.push(`Escudo de <b>${r0((D.shield || 0) + (D.hpRatio || 0) * h.maxHp)}</b> durante ${D.dur} s${D.allies ? ` para vos y los aliados a ${r1(rad)} m` : ''}`); break;
    case 'buff': parts.push(`Durante ${D.dur} s: ${Object.entries(D.buff).map(([k, v]) => `+${pc(v)} ${({ as: 'vel. de ataque', ls: 'robo de vida', ms: 'velocidad', dmg: 'daño' })[k]}`).join(', ')}${D.hpCost ? ` (cuesta ${pc(D.hpCost)} de tu vida)` : ''}`); break;
    case 'cura': parts.push(`Cura <b>${r0(((D.heal || 0) + (D.ratio || 0) * h.dmg) * (1 + (h.healPow || 0)))}</b> a vos y a los aliados a ${r1(rad)} m`); break;
    case 'cadena': parts.push(`Rayo de <b>${r0(dmg)}</b> que salta a ${D.jumps + (M.bounce || 0)} enemigos (alcance ${r1(R)} m)`); break;
    case 'invis': parts.push(`Invisible ${D.dur} s${D.allies ? ' con los aliados cercanos' : ''} y +${pc((D.buff || {}).ms || 0)} de velocidad`); break;
  }
  if (M.count) parts.push(`+${M.count} proyectil${M.count > 1 ? 'es' : ''} extra`);
  if (M.bounce && D.kind !== 'cadena') parts.push(`rebota ${M.bounce} vez/veces`);
  if (M.split) parts.push(`se divide en ${M.split} al pegar`);
  if (M.explode && !(D.explode)) parts.push(`explota (${r1(M.explode)} m)`); else if (D.explode) parts.push(`explota en ${r1(M.explode)} m`);
  if (M.trail) parts.push('deja un rastro que quema');
  if (M.returns) parts.push('vuelve hacia vos y pega otra vez');
  if (M.heal) parts.push(`te cura el ${pc(M.heal)} del daño`);
  if (M.shieldOnCast) parts.push(`te da un escudo de ${r0(M.shieldOnCast)}`);
  if (M.echo) parts.push('se repite sola un instante después');
  if (M.extraFire) parts.push('además lanza una bola de fuego');
  if (D.pull === 'target') parts.push('trae al enemigo hacia vos'); if (D.pull === 'self') parts.push('te lleva volando hasta el enemigo');
  if (D.resetOnKill) parts.push('si matás a alguien se recarga'); if (D.execMul) parts.push(`×${r1(D.execMul)} de daño a quien tenga menos de 40 % de vida`); if (D.shieldSelf) parts.push(`te da un escudo de ${pc(D.shieldSelf)} de tu vida`);
  if (ab.maxCharges > 1) parts.push(`${ab.maxCharges} cargas`);
  parts.push(`recarga ${r1(cd)} s`);
  const st = (D.status || []).concat(M.addStatus || []);
  return { main: parts.join(' · '), status: st };
}

const STAT_ROWS = [['maxHp', '❤️ Vida', r0], ['dmg', '⚔ Daño', r0], ['as', '⚡ Ataques por seg.', (v) => v.toFixed(2).replace('.', ',')], ['ms', '👟 Velocidad', (v) => v.toFixed(1)], ['armor', '🛡 Armadura', r0], ['regen', '💗 Regeneración', r1], ['ls', '🩸 Robo de vida', pc], ['crit', '🎯 Crítico', pc], ['cdr', '⏱ Recarga', (v) => '−' + pc(v)], ['range', '📏 Alcance', r1], ['abilPow', '✨ Daño de habilidades', (v) => '+' + pc(v)], ['healPow', '💚 Curas', (v) => '+' + pc(v)], ['dmgTaken', '💔 Daño recibido', (v) => (v >= 0 ? '+' : '') + pc(v)]];
const SLOT_NAME = { Q: 'Q', W: 'W', E: 'E', R: 'R (definitiva)' };

// Qué cambiaría en tu héroe si tomás la carta
export function preview(h, id) {
  const c = CARD[id], f = c.fx, out = { type: '', lines: [], gloss: [], warn: '' };
  // tipo
  const free = (h.arch === 'creado' ? ['Q', 'W', 'E'] : ['W', 'E']).filter(k => !h.abil[k]);
  if (c.rarity === 'definitiva') out.type = '⭐ Definitiva: va en la R';
  else if (c.rarity === 'forma') out.type = '🧍 Forma del cuerpo: define vida, daño, velocidad y si atacás de cerca o de lejos';
  else if (c.rarity === 'pasiva') out.type = '🔶 Pasiva: siempre activa, define tu estilo';
  else if (f.grant) out.type = free.length ? `🆕 Habilidad nueva: va en ${free[0]}` : '🆕 Habilidad nueva';
  else if (f.mod) out.type = `🔧 Mejora tu ${SLOT_NAME[f.mod.slot]}${h.abil[f.mod.slot] ? ' (' + h.abil[f.mod.slot].def.name + ')' : ''}`;
  else if (f.aura) out.type = '👥 Aura de equipo: ayuda a los aliados a menos de 9 m (y a vos)';
  else if (f.trigger) out.type = '⚙ ' + (TRIG[f.trigger.on] || 'Se activa sola');
  else if (f.onHit || f.every) out.type = '🗡 Efecto en tus ataques básicos';
  else out.type = '📈 Mejora pasiva (siempre activa)';
  if (c.rarity === 'maldita') out.type = '☠ Maldita: ventaja grande con un costo · ' + out.type;
  if (f.mod && !h.abil[f.mod.slot]) out.warn = `⚠ Todavía no tenés ${f.mod.slot}: no hace nada hasta que consigas esa habilidad`;
  if (f.grant && f.slot !== 'R' && !free.length) out.warn = '⚠ No te queda lugar para otra habilidad';
  // simular
  let after;
  try {
    after = { ...h, cards: h.cards.concat(id), abil: { ...h.abil }, buffs: h.buffs, statuses: h.statuses };
    rebuild(after);
  } catch (e) { return out; }
  for (const [k, name, fmt] of STAT_ROWS) {
    const a = h[k] || 0, b = after[k] || 0; if (Math.abs(b - a) < 1e-6) continue;
    out.lines.push(`${name}: ${fmt(a)} → <b>${fmt(b)}</b>`);
  }
  for (const k of ['Q', 'W', 'E', 'R']) {
    const A = h.abil[k], B = after.abil[k]; if (!B) continue;
    const tb = abilityText(after, B);
    if (!A || A.id !== B.id) { out.lines.push(`<b>${k}: ${B.def.icon} ${B.def.name}</b> — ${tb.main}`); for (const s of tb.status) out.gloss.push(statusText(s)); continue; }
    const ta = abilityText(h, A);
    if (ta.main !== tb.main) out.lines.push(`<b>${k} ${B.def.icon}</b> ahora: ${tb.main}`);
    if (JSON.stringify(ta.status) !== JSON.stringify(tb.status)) { const ns = tb.status.slice(ta.status.length); out.lines.push(`<b>${k} ${B.def.icon}</b> ahora además: ${ns.map(s => statusText(s).replace(/:.*$/, '')).join(', ')}`); for (const s of ns) out.gloss.push(statusText(s)); }
  }
  // estados que menciona la carta
  const sts = [].concat(f.onHit || [], f.every && f.every.status ? [f.every.status] : [], f.aura && f.aura.onHit ? f.aura.onHit : [], f.mod && f.mod.addStatus ? f.mod.addStatus : []);
  for (const s of sts) out.gloss.push(statusText(s));
  if (f.every && f.every.chain) out.gloss.push(`⚡ El rayo hace ${f.every.dmg} de daño a ${f.every.chain} enemigos cercanos`);
  // reacciones posibles con esta carta
  const tags = new Set(c.tags), stIds = new Set(sts.map(s => s[0]).concat((f.grant && ABILITIES[f.grant] && ABILITIES[f.grant].status || []).map(s => s[0])));
  const hits = !!(f.grant || f.mod || f.onHit || f.every || f.aura);
  const reac = REACTIONS.filter(r => stIds.has(r.a) || (hits && tags.has(r.tag))).slice(0, 2); const seen = new Set();
  for (const r of reac) if (!seen.has(r.name)) { seen.add(r.name); out.gloss.push(`✳ Combo <b>${r.name}</b>: ${r.desc}`); }
  out.gloss = [...new Set(out.gloss)];
  return out;
}

// Texto corto para el mazo (sin comparación)
export function cardInfo(h, id) { const base = { ...h, cards: h.cards.filter(x => x !== id), abil: { ...h.abil }, buffs: h.buffs, statuses: h.statuses }; try { rebuild(base); } catch (e) {} return preview(base, id); }
export { TAGS };
