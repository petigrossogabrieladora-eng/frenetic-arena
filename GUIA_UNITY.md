# Arena de Cartas · Guía para pasar el juego a Unity

Este laboratorio (Three.js, en el navegador) sirve para **diseñar y probar rápido**. Cuando el diseño esté firme, el juego se pasa a Unity para tener gráficos mejores, animaciones, efectos, sonido y servidores de verdad.

**Qué se lleva tal cual:** los datos (carpeta `datos/`), las reglas, el balance y la forma de pensar de los bots.
**Qué se rehace:** los gráficos, las pantallas y la conexión online.

---

## 1. Los datos (carpeta `datos/`)

Se generan con `node tools/exportar_datos.mjs` cada vez que cambia algo en el laboratorio. Unity los lee con un importador del editor que convierte cada archivo en *ScriptableObjects* (un asset por carta, por habilidad, etc.).

| Archivo | Qué tiene | En Unity |
|---|---|---|
| `cartas.json` | 198 cartas: id, nombre, ícono, rareza, etiquetas, descripción y `fx` (qué hace) | `CardData` (ScriptableObject) |
| `habilidades.json` | 70 habilidades: tipo, daño, recarga, alcance, radio, estados… | `AbilityData` |
| `heroes.json` | arquetipos del modo Clásico, cuerpo base del Creado y súbditos/invocaciones | `ArchetypeData`, `MinionData` |
| `etiquetas.json` | 8 etiquetas con sus sinergias, estados, reacciones (combos) y rarezas | `TagData`, `StatusData`, `ReactionData` |
| `mapa.json` | carriles, torres, núcleos, fuentes, fosos (Sierpe y Coloso), altares y obstáculos | se usa para armar la escena del mapa |
| `parametros.json` | todos los números del panel LAB (ritmo, oro, experiencia, torres…) | `GameParams` |

**Coordenadas:** metros; `x` a la derecha y `z` hacia abajo en el mapa. En Unity, `z` hacia adelante: invertir el signo de `z`.

### Qué significa cada efecto (`fx`) de una carta
| Clave | Significado |
|---|---|
| `stats` | suma estadísticas. `hp`, `dmg`, `as` (vel. de ataque), `ms` (velocidad), `ls` (robo de vida), `crit`, `cdr` (recarga), `abilPow`, `healPow`, `dmgTaken`: porcentajes (0,1 = 10 %). `armor`, `regen`, `range`, `hpFlat`, `dmgFlat`: valores fijos |
| `grant` (+ `slot`) | da una habilidad. Sin `slot`: va a la primera ranura libre (Creación: Q→W→E; Clásico: W→E). `slot: "R"` = definitiva |
| `mod` | cambia una habilidad (`slot`: Q/W/E/R o `all`). Claves: `dmgMul`, `cdMul`, `rangeMul`, `radiusMul`, `widthMul` (multiplican), `count`, `bounce`, `split`, `explode`, `charges` (suman), `pierce`, `trail`, `returns`, `extraFire` (sí/no), `addStatus`, `heal`, `shieldOnCast`, `echo` |
| `onHit` | estados que aplican los ataques básicos: `[estado, duración, potencia, probabilidad]` |
| `every` | cada N ataques: `{ n, status, chain, dmg, bonus, ratio }` |
| `trigger` | se activa sola. `on`: `kill`, `takedown`, `lowhp`, `cast`, `hitTaken`. Efectos: `shield`, `heal`, `healPct`, `buff`+`dur`, `explode`, `thorns`, `invis`, `resetCd`. `cd`: recarga del efecto |
| `aura` | efecto para aliados cercanos (9 m): `stats` u `onHit` |
| `form` | (Creación) forma del cuerpo: reemplaza vida, daño, vel. de ataque, alcance, velocidad, armadura y regeneración base |
| `souls` | daño permanente por cada derribo |
| `spellblade` | después de una habilidad, el próximo ataque pega +% |
| `rage` | más daño cuanto menos vida |
| `vsStatus` | +% de daño contra enemigos con un estado (`any` = cualquiera) |
| otros | `critMul`, `pctHit`, `spellVamp`, `execBonus`, `lowArmor`, `aegis`, `tenacity`, `oocRegen`, `drain`, `goldMul`, `xpMul`, `burnHeal`, `structDmg`, `echoCd` |

### Tipos de habilidad (`kind`)
`proyectil` (con `pull` = gancho), `area` (con `delay` = aviso previo, `self` = alrededor tuyo), `zona` (persistente), `golpe` (abanico delante), `salto` (`blink` = teletransporte, `empower`, `resetOnKill`), `escudo`, `buff`, `cura`, `cadena`, `invis`, `muro`, `global` (todo el mapa), `invocar` (`unit`, `n`, `dur`, `follow`), `intocable`, `trampa`.
Daño final = `(dmg + ratio × daño del héroe) × multiplicadores de cartas × (1 + abilPow)`.

---

## 2. Cómo se arma el juego en Unity

La regla más importante del laboratorio, y que conviene mantener: **la simulación está separada del dibujo.**

| Laboratorio (JS) | Unity (C#) |
|---|---|
| `sim.js`: reglas, a 30 pasos por segundo | Clases C# comunes (sin `MonoBehaviour`) que avanzan en un paso fijo. Así sirven igual en el servidor y se pueden probar sin abrir la escena |
| `ai.js`: bots | `BotBrain` en C#: misma lógica (retirarse, pelear si conviene, objetivos, asedio) |
| `render.js`: formas simples | Prefabs con modelos, animaciones (Animator) y efectos (VFX Graph o partículas) que solo **leen** el estado de la simulación |
| `ui.js`: pantallas | UI Toolkit o uGUI: cartas, HUD, minimapa, mazo |
| `net.js`: el navegador del anfitrión hace de servidor | Servidor con autoridad: Unity Netcode for GameObjects (con Relay y Lobby) o Photon Fusion. Mismo modelo que hoy: el servidor simula y los jugadores mandan órdenes |
| `pruebas.py` + simulaciones de bots | Unity Test Framework: correr partidas bot contra bot sin gráficos para medir el balance |

---

## 3. Lo que hace más entretenido el juego en Unity (y hoy no tiene)

- **Personajes con modelo y animaciones:** un cuerpo base por forma (8) con piezas que se agregan según las cartas: armas, auras de etiqueta, halo con 3 cartas, transformación con 5. Se pueden generar con IA (por ejemplo con Tripo, que ya usás) y retocar.
- **Efectos visuales por habilidad:** cada una de las 70 con su efecto propio; las reacciones (Vapor, Superconducción…) con un efecto grande y sonido.
- **Sensación de impacto:** pequeñas pausas al golpear, temblor de cámara en definitivas, números de daño, sonido por etiqueta.
- **Mapa con identidad:** río con agua, jungla con vegetación, fosos de la Sierpe y del Coloso con ambientación.
- **Arte de cartas:** ilustración por carta y marco por rareza.
- **Música y sonido** que cambian con la muerte súbita, el Coloso y las peleas grandes.
- **Online de verdad:** cuentas, amigos, emparejamiento y reconexión.

---

## 4. Orden recomendado para el paso a Unity

1. **Importador de datos:** de `datos/*.json` a ScriptableObjects.
2. **Simulación en C#,** probada contra el laboratorio: misma semilla y mismos números deberían dar resultados parecidos en las partidas de bots.
3. **Mapa y cámara:** escena del mapa clásico desde `mapa.json`.
4. **Un personaje jugable** con 5 habilidades y efectos visuales: ahí se ve el salto de calidad.
5. **Cartas y armado inicial** (UI).
6. **Bots.**
7. **Online** con servidor.
8. **Pulido:** arte, sonido, efectos, menús, tiendas (Android/iOS y PC).

Mientras tanto, el laboratorio sigue sirviendo para probar ideas nuevas en horas en vez de días. Cada idea que funcione acá se pasa a Unity actualizando `datos/`.
