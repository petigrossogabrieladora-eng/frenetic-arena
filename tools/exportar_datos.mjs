// Exporta todos los datos de Arena de Cartas a JSON (para Unity u otro motor).
// Uso: node tools/exportar_datos.mjs   → escribe la carpeta datos/
import { writeFileSync, mkdirSync } from 'fs';
import * as D from '../js/data.js';
import { CARDS, EVOLUTIONS } from '../js/cards.js';
import { MAP_OBST } from '../js/sim.js';
import { VERSION_DATOS } from './version.mjs';

const out = new URL('../datos/', import.meta.url); mkdirSync(out, { recursive: true });
const w = (name, obj) => writeFileSync(new URL(name, out), JSON.stringify({ version: VERSION_DATOS, ...obj }, null, 1));
w('parametros.json', { parametros: D.P });
w('mapa.json', { medioAncho: D.W, medioAlto: D.H, carriles: D.LANES, torresAzules: D.TOWERS_BLUE, nucleos: D.CORE_POS, fuentes: D.FOUNTAIN_POS, fosos: D.PITS, altares: D.ALTAR_POS, obstaculos: MAP_OBST.map(o => ({ x: +o.x.toFixed(2), z: +o.z.toFixed(2), r: +o.r.toFixed(2) })), notas: 'Coordenadas en metros. x hacia la derecha, z hacia abajo (en Unity: z hacia adelante, invertir el signo). Las torres rojas son el reflejo por el centro (x,z) → (-x,-z) cambiando carril top ↔ bot.' });
w('etiquetas.json', { etiquetas: D.TAGS, estados: D.STATUS, reacciones: D.REACTIONS, rarezas: D.RARITY });
w('habilidades.json', { habilidades: D.ABILITIES });
w('heroes.json', { arquetipos: D.ARCHETYPES, subditos: D.MINIONS });
w('cartas.json', { cartas: CARDS, evoluciones: EVOLUTIONS });
console.log('Exportado:', CARDS.length, 'cartas,', Object.keys(D.ABILITIES).length, 'habilidades');
