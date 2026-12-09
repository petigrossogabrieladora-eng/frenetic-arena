# Arena de Cartas · Bitácora del laboratorio (LAB 4)

> **Idea:** un MOBA 5 contra 5 contra bots donde **cada nivel elegís 1 de 3 cartas**. Cada partida armás un héroe distinto.

Seguimos trabajando como laboratorio:
- Versiones chicas y jugables, cada cambio con su hipótesis.
- Pruebas automáticas y simulaciones con bots antes de entregar.
- **Ninguna mecánica nueva sin tu aprobación.**
- Que algo es divertido lo decide una persona jugando, no una simulación.

Ciclo: **propuesta → implementación → prueba → tu devolución → mejora.**

Para jugar: abrí `iniciar.bat` (puerto **8020**). Los otros labs siguen intactos en sus carpetas.

## Versiones
| Versión | Fecha | Qué es | Hipótesis |
|---|---|---|---|
| A-001 | 2026-12-07 | Juego completo: MOBA 5v5 + 134 cartas + todas las mecánicas aprobadas | Si cada nivel es una decisión de armado, cada partida se siente distinta y querés jugar "una más" para probar otro mazo |
| A-002 | 2026-12-07 | **Cartas que se entienden**: cada carta dice qué tipo es, qué números cambian en tu héroe (antes → después), qué hacen los estados y con qué combos sirve. Ayuda al pasar el mouse (o mantener apretado) sobre Q W E R y las sinergias. Ya no se ofrecen mejoras para habilidades que no tenés. Los bots reparten personalidades al azar. | Si sabés qué hace cada carta, elegir se vuelve una decisión y no una lotería |
| A-003 | 2026-12-07 | **Balance**: la ofrenda sube 200 de oro con cada compra; el botín **copia** una carta (la víctima no la pierde) y solo si la víctima era de tu nivel o más, o si tu equipo va perdiendo; cortar una racha da +100 de oro por cada muerte de la racha (hasta 600); Electrizar da +20 % de daño de Rayo y con Hielo hace Superconducción; Asesino más débil, Guardián y Mago más fuertes. | Si ir ganando no te regala tantas cartas, las partidas se pueden remontar y se deciden más tarde |
| A-004 | 2026-12-08 | **Modo Creación** (sin héroes: armás tu personaje con cartas; armado inicial de habilidad Q + pasiva + forma) · 55 habilidades como cartas (ganchos, muros, teletransporte, trampas, invocaciones, miedo, provocar, silencio, intocable…) · 15 definitivas · 12 pasivas · 8 formas · **mapa clásico de 3 carriles** con río, Sierpe y Coloso · bots que cierran la partida | Si el personaje no se elige sino que se inventa, cada partida se siente propia y distinta |
| A-005 | 2026-12-08 | **Online con amigos (etapa 1, gratis)**: salas con código, el navegador del anfitrión corre la partida, los amigos se conectan desde PC o celular, los lugares libres son bots, equipos mezclados o todos contra bots. Opinión al final de cada partida y descarga de datos de todos. Ver `GUIA_ONLINE.md` | Si jugar con amigos es divertido, vale la pena invertir en servidor y en un motor grande |
| A-006 | 2026-12-08 | **App instalable** (ícono, pantalla completa, botón «Instalar como app») · **QR en la sala** para entrar desde el celular · link con `?sala=CÓDIGO` · el juego pasó al puerto 8030 | Si entrar y jugar desde el celular es tan fácil como abrir una app, más amigos lo prueban |
| A-007 | 2026-12-08 | **Reglas de las mecánicas acomodadas**: sinergias en 3, 6 y 9 · después del nivel 6 carta solo en niveles pares · 2 ofrendas por partida · altares y ofrendas aseguran 1 rara (no 3) · combos el doble de fuertes con espera de 6 s por enemigo · menos empuje a tu etiqueta principal · pista de evolución · 7 cartas flojas arregladas · torres 1050, núcleo 2500, muerte súbita a los 9 min | Si cada carta pesa más y las sinergias cuestan, elegir es una decisión de verdad y no un trámite |
| A-008 | 2026-12-08 | **Objetivos del mapa con sentido**: el Coloso da legendaria + 90 s de empujón (súbditos +40 %, +30 % de daño a torres) · la Sierpe se acumula (+4 % de daño por bendición; con 3, Alma de la Sierpe: habilidades +15 % y velocidad +8 % para siempre) · altares, Sierpe y Coloso avisan 15 s antes y titilan en el minimapa · Coloso más fácil (4000 de vida, armadura 28) · bots que esperan y pelean objetivos · Modo Clásico baja a ~12 min | Si hay algo grande por qué pelear en el medio del mapa, aparecen las peleas en equipo y los momentos de tensión |
| A-009 | 2026-12-08 | **Técnica con la skill game-engine** (sin cambiar reglas): joystick con la Gamepad API (PC y Android) · reconexión automática del amigo con su mismo personaje (también al recargar la página) · el anfitrión sigue corriendo la partida aunque cambie de pestaña (temporizador en un Worker) · snapshots con solo lo que cambió (~3 KB en vez de ~7,5 KB por actualización) · pantalla siempre encendida, pantalla completa y horizontal en celular · pausa sola contra bots al cambiar de app · aviso si se reinicia la placa de video | Si jugar online no se corta y se puede jugar con un control, más amigos aguantan partidas completas |
| A-010 | 2026-12-08 | **Bots en equipo + sensación de los golpes + pulido**: bots con puntajes de 0 a 1 para pelear, reagruparse o retirarse (con inercia), elección de objetivo (matable, peligroso, foco del equipo, proteger al aliado herido, evitar torre), escudos y curas para aliados, escape con muro, trampa y salto · temblor por trauma, micro pausa visual, destellos y números de daño por tipo y tamaño (solo visual; se apaga en la pausa) · armado online con números · Corona más fuerte | Si los bots juegan como equipo y cada golpe se siente, las peleas son el momento más divertido de la partida |

Para jugar una versión vieja: `http://localhost:8020/versiones/<versión>/index.html`.

## Qué tiene A-001
**El mapa:** 2 carriles (arriba y abajo) con 2 torres por lado y el núcleo; jungla en el medio con 4 altares; el Coloso en el centro. Las torres protegen en orden (🔒).

**Los héroes:** 5 arquetipos base (Guerrero, Tirador, Mago, Guardián, Asesino). Empiezan solo con su Q; W, E y R se llenan con cartas.

**Las mecánicas de cartas (todas las que elegiste):**
1. **3 cartas por nivel**, se eligen **sin pausar** (teclas 1/2/3 o tocando). En celular esperan en un botón violeta.
2. **8 etiquetas con sinergias** a 3 y 5 cartas: 🔥 Fuego, ❄️ Hielo, ⚡ Rayo, 🩸 Sangre, 🛡 Guardia, 🌪 Viento, 🌑 Sombra, 🌿 Vida.
3. **12 evoluciones**: si tenés las dos piezas, la fusión aparece garantizada en la oferta. Se anotan en el **libro de evoluciones** (queda guardado entre partidas).
4. **Cartas que cambian habilidades** (más proyectiles, rebotes, explosiones, estelas, cargas, eco…).
5. **Cartas malditas**: mucho poder con un costo.
6. **Tirar de nuevo** (T): otras 3 cartas por oro; cada vez sale más caro.
7. **Arquetipo semilla**: tu héroe base pesa en qué te ofrecen, pero podés irte para cualquier lado.
8. **Definitiva en el nivel 6**: elegís 1 de 3 definitivas para la R.
9. **Altares de la jungla**: pisás el altar libre y ganás una carta rara de su etiqueta (tienen guardianes).
10. **El Coloso**: a los 5 min; si tu equipo lo mata, **todos** eligen una legendaria.
11. **Botín**: matar a un héroe te deja **robarle una carta**.
12. **Cartas de equipo (auras)** que ayudan a los aliados cerca.
13. **Reacciones entre héroes**: Superconducción, Vapor, Incendio, Ejecución, Leña, Herida abierta.
14. **Remontada**: el equipo que va perdiendo recibe más oro y mejores cartas.
15. **Muerte súbita** a los 12 min: torres más frágiles y oleadas más grandes.
16. **Ofrenda** en tu fuente (B): 400 de oro por una carta rara o mejor.
17. **Resumen final** con los mazos de los 10 héroes.
18. **Bots con estilo**: agresivo, cauto, coleccionista, loco y equilibrado.

**Cartas (134):** 32 comunes, 49 raras, 18 épicas, 9 malditas, 10 definitivas, 12 evoluciones y 4 legendarias del Coloso.

Evoluciones:
- 🌋 **Infierno** = Golpe ardiente + Brasas
- 🌞 **Sol negro** = Bola de fuego + Hoguera
- 🥶 **Cero absoluto** = Toque frío + Permafrost
- 🌨 **Tormenta polar** = Nova helada + Cadena de rayos
- ⚡ **Dios del rayo** = Sobrecarga + Estática
- 🧛 **Sangre eterna** = Colmillo + Señor vampiro
- 😡 **Berserker** = Ira + Pacto de sangre
- 🏯 **Fortaleza viva** = Placas + Espinas
- 🌀 **Ciclón** = Tornado + Bumerán
- 👻 **Fantasma** = Velo + Cazador
- 🌳 **Bosque eterno** = Árbol de la vida + Cura
- 🪞 **Espejo arcano** = Eco + Sombra doble

## Controles
**PC:** clic derecho mover/atacar · A + clic atacar en movimiento · S parar · Q W E R hacia el cursor (mantené apretado para ver el alcance) · 1 2 3 elegir carta · T otras 3 · Espacio ocultar cartas · C o Tab mazo · B ofrenda · rueda zoom · clic en el minimapa para ir · Esc pausa · F2 laboratorio.
**Celular:** joystick con el pulgar izquierdo · ⚔️ ataca al más débil cerca · tocar una habilidad = apuntado automático; arrastrarla = apuntar a mano.

## Herramientas del laboratorio (LAB o F2)
- **Cartas y combos:** probabilidad de rara/épica/maldita, costos de tirar de nuevo y ofrenda, y llaves para apagar sinergias, reacciones, robo y remontada (para comparar con y sin).
- **Ritmo:** velocidad, oleadas, muerte súbita, Coloso, altares, tiempos de revivir.
- **Héroes, torres y bots** (puntería y agresividad).
- **Trucos:** +1 nivel, +1000 de oro, elección extra, elegir definitiva, Coloso ya, ganar/perder, **darte cualquier carta** o **las dos piezas de una evolución**.
- **Telemetría** en vivo y descarga del JSON (cartas elegidas, evoluciones, reacciones, robos, altares).
- **Simular bot contra bot** (3, 5 o 10 partidas) con cartas más elegidas.
- **Configuración:** copiar/pegar JSON y restaurar.

## Simulaciones de referencia (A-001, desde Node)
- 8 partidas: ganó azul 5, rojo 3; duración de 7 a 11,5 min.
- Por partida: 5 a 12 evoluciones, decenas de reacciones, 24 a 60 robos de cartas.
- Ojo: en algunas semillas una partida se desbalancea (34 a 6 en 6 min, un héroe nivel 15). Puede ser **bola de nieve** por robos + altares + Coloso. Lo miramos con tu partida antes de tocar números.

## Medición de balance (A-002, 60 + 4×30 partidas de bots)
- Azul y rojo parejos (17–13) una vez que las personalidades de los bots se reparten al azar. Antes el azul ganaba 62 % por una trampa de la simulación.
- **Bola de nieve fuerte:** el que va ganando a los 5 min gana el 88 % de las veces (26 de 29). Diferencia media de muertes: 16.
- **El Asesino de la jungla se escapa:** 9 muertes causadas por partida contra 1,3 a 3,5 de los demás; los peores casos terminan 29/0 con 72 cartas.
- **Demasiadas cartas por ofrenda y robo:** por partida, 69 cartas por nivel, 69 por ofrenda y 33 robadas.
- El Guardián es el más flojo (1,3 muertes causadas por partida).
- El estado Electrizar no hace nada por sí solo (ningún combo lo usa).
- Pruebas de números: ofrenda a 800 baja las cartas por ofrenda a la mitad; sin robo, el que va ganando a los 5 min gana el 73 % y aparecen remontadas, pero la partida pasa a durar 12 min.

### Después de A-003 (80 partidas de bots)
| | Antes (A-002) | Ahora (A-003) |
|---|---|---|
| El que gana a los 5 min gana la partida | 88 % | 65 % (48 de 73) |
| Remontadas cada 40 partidas | 4 | 10 a 15 |
| Diferencia media de muertes | 16 | 14 |
| Cartas por ofrenda / copiadas por partida | 69 / 33 | 45 / 20 |
| Asesino: muertes causadas por partida | 9 | 7,2 |
| Guardián: muertes causadas por partida | 1,3 | 3,3 a 4 |
| Duración media | 8,7 min | 11,5 a 12,4 min |
- El Asesino de la jungla sigue siendo el que más mata y, alguna vez cada 40 partidas, se escapa (29/3). Lo miramos con tus partidas.
- Las partidas se alargaron unos 3 minutos porque ahora se remonta más. Si te parecen largas, se acortan desde el LAB (muerte súbita u oleadas).

## Preguntas para tu prueba
1. ¿Elegir cartas sin pausar te resultó cómodo o te sacó de la pelea?
2. ¿Sentiste que tu héroe era distinto al final de la partida que al principio?
3. ¿Te apareció alguna evolución? ¿Te dieron ganas de buscar otra en la próxima?
4. ¿Las sinergias (3 y 5 de una etiqueta) se entienden? ¿Te armaste un mazo "de algo"?
5. ¿Robar una carta al matar se siente bien o te frustra cuando te roban?
6. ¿Fuiste a los altares o al Coloso? ¿Valió la pena?
7. ¿Hay demasiadas cartas por partida (sobre todo con altares, robos y Coloso)?
8. ¿Cuánto duró la partida y te pareció bien?
9. En celular: ¿el joystick y el apuntado automático funcionan?
10. ¿Qué carta o combo fue el más divertido? ¿Cuál no usarías nunca?

## A-004 · Modo Creación + mapa clásico
**Cómo se juega:** en vez de elegir héroe, arrancás con un cuerpo vacío y elegís 3 cartas antes de salir: tu primera habilidad (Q), una pasiva y la forma del cuerpo. Subiendo de nivel llegan W, E, la definitiva R (nivel 6) y todo lo demás. El personaje cambia de aspecto: arma según la forma, halo con 3 cartas de una etiqueta, orbes con 5 y tamaño según la vida.

**Cartas nuevas (198 en total):**
- 55 habilidades por familias: ganchos (Garfio, Ancla, Látigo), movimiento (Parpadeo, Arremetida, Danza de cuchillas que se recarga al matar, Voltereta), control (Muro de hielo, Muralla, Grito de terror, Desafío, Sello del silencio, Ráfaga de choque, Enredadera, Golpe sísmico), trampas invisibles (Hongo, Cepo), daño (Lanza de luz, Disco, Abanico, Cometa, Granizo, Mordida, Rayo concentrado, Torbellino, Marca de caza, Dardo, Llamarada), defensa (Forma etérea, Piel de piedra, Vendaje) e invocaciones (Torreta, Lobo, Esqueletos).
- 15 definitivas, entre ellas Tormenta global (todo el mapa), Gólem, Pesadilla, Ola gigante y Gran garfio.
- 12 pasivas (Cosechador de almas, Hoja encantada, Tercer golpe, Furia, Último aliento…) y 8 formas de cuerpo (una por etiqueta).
- Estados nuevos: silenciar, aterrar y provocar.

**Mapa:** cuadrado, 3 carriles, río en diagonal, 4 zonas de jungla con altares, 3 torres por carril + 2 frente al núcleo. La **Sierpe** (río de abajo, desde 2:30) da una carta rara de su etiqueta a todo el equipo; el **Coloso** se mudó al río de arriba.

**Simulaciones (24 partidas por modo):**
| | Creación | Clásico |
|---|---|---|
| Duración media | 11,6 min | 12,9 min |
| El que gana a los 5 min gana la partida | 73 % | 52 % |
| Remontadas | 6 de 24 | 10 de 24 |
| Cartas por héroe al final | 20 | 18 |
- En Creación, la forma **Bestia** en la jungla es la que más mata (6,9 por partida); Hierro y Espiritual matan poco (son de aguante y apoyo).
- Ajustes para que las partidas terminen: torres 1150 de vida, núcleo 2600, oleadas cada 25 s, muerte súbita a los 10 min, y bots que van a cerrar la base cuando está abierta.
- El Coloso casi no se pelea ahora (los bots priorizan cerrar la partida). Lo miramos con tu prueba.

**Preguntas para tu prueba de A-004:**
1. ¿Armar el personaje se siente mejor que elegir un héroe?
2. ¿El armado inicial de 3 cartas está bien o querés más o menos?
3. ¿Qué habilidad nueva te gustó más? ¿Alguna no se entiende?
4. ¿El mapa de 3 carriles se siente como el que conocés?
5. ¿Tu personaje se ve distinto a medida que suma cartas?

## A-005 · Online con amigos
- **Cómo:** el anfitrión crea la sala y comparte el código; los amigos se unen. Cada uno arma su personaje en su dispositivo (armado inicial de 3 cartas) y la partida arranca cuando todos terminan (o a los 40 s, armado automático).
- **Técnica:** PeerJS (navegador a navegador). El anfitrión simula todo y manda el estado unas 10 veces por segundo (unos 70 KB/s por amigo). Los amigos solo mandan órdenes.
- **Probado acá:** dos ventanas con la conexión real y con la de prueba local: sala, armado, movimiento, habilidades, final y opinión. 46 pruebas automáticas.
- **Falta probar con gente real por internet:** depende de las redes de cada uno. Ver `GUIA_ONLINE.md`.
- **Límites conocidos:** si el anfitrión se va, termina la partida; algunas redes bloquean la conexión directa; el online es solo en Modo Creación; los amigos ven el armado inicial sin los números de antes y después.
- Cambia la regla del laboratorio "solo bots, sin online", a pedido del usuario.

**Preguntas para la prueba con amigos:**
1. ¿Pudieron conectarse todos? ¿Desde qué dispositivos y redes?
2. ¿Se sintió fluido o con saltos?
3. ¿Fue más divertido que contra bots?
4. ¿Qué votaron en las caritas del final?

## Preparado para Unity (A-006)
- `datos/`: todas las cartas, habilidades, formas, pasivas, etiquetas, estados, reacciones, mapa y parámetros en JSON. Se regeneran con `node tools/exportar_datos.mjs`.
- `GUIA_UNITY.md`: qué significa cada dato, cómo armar el juego en Unity (simulación separada del dibujo), qué lo haría más entretenido y en qué orden pasarlo.
- Regla: cada idea que funcione en el laboratorio se pasa a Unity actualizando `datos/`.

## A-007 · Reglas de las mecánicas (24 partidas de Creación, antes → después)
| | A-006 | A-007 |
|---|---|---|
| Cartas por héroe a los 10 min / al final | 17,7 / 19,8 | 13,8 / 15,4 |
| Ofrendas por partida | 46 | 20 |
| Comunes / raras / épicas por partida | 35 / 80 / 28 | 31 / 51 / 21 |
| Héroes que llegan a sinergia 6 / 9 | 100 % / 92 % | 89 % / 26 % |
| Combos por partida | 165 | 102 |
| Evoluciones por partida | 6 | 4,6 |
| Cartas que nadie elige | 7 | 2 |
| Duración | 11,6 min | 12,6 min |
- Clásico: 14,4 min de duración media (se alargó con menos cartas); a revisar si se juega ese modo.
- La Corona sigue sin elegirse porque el Coloso casi no se pelea: pendiente.

## A-008 · Objetivos del mapa (24 partidas por modo, A-007 → A-008)
| | Clásico A-007 | Clásico A-008 | Creación A-007 | Creación A-008 |
|---|---|---|---|---|
| Duración | 14.2 min | **12.1 min** | 13.3 min | **11.1 min** |
| Colosos muertos por partida | 0.1 | **1.8** | 0.2 | **1.7** |
| Sierpes muertas por partida | — | 1.4 | — | 1.3 |
| Gana el que iba ganando a los 5 min | 42 % | 77 % | 78 % | **62 %** |
| Sinergia 6 / 9 | 64 % / 13 % | 54 % / 11 % | 84 % / 25 % | 80 % / 22 % |

- El Coloso ahora decide: en ~3 de cada 4 partidas gana el equipo que más Colosos mató. Probé un empujón más corto (60 s) y no cambió, porque lo toma el equipo que ya va mejor (como el Barón del LoL). Para mirar en tu prueba: ¿se siente justo o definido de antemano?
- El Modo Clásico quedó en ~12 min sin tocar torres ni muerte súbita: lo resolvió el empujón.
- 54 pruebas automáticas bien (4 nuevas: aviso, bendiciones, empujón e indicadores arriba).

## A-009 · Mejoras técnicas (skill game-engine)
- Medido en dos ventanas: cada actualización online pasó de ~7,5 KB a ~3 KB (10 por segundo por amigo).
- Con el anfitrión en segundo plano antes llegaban 10 actualizaciones en 10 s (el navegador frena el dibujo); ahora llegan ~66.
- 62 pruebas automáticas bien (8 nuevas: joystick mueve y lanza, pausa al cambiar de app, peso de las actualizaciones, el amigo ve lo mismo, caída, reconexión y seguir jugando).
- Pendiente: si se va el anfitrión, la partida termina (haría falta servidor o pasar el mando a otro jugador).

## A-010 · Bots en equipo (bots nuevos contra bots anteriores)
| Prueba | Partidas | Ganan los nuevos |
|---|---|---|
| Creación (primer intento) | 20 | 70 % |
| Clásico y Creación, varias configuraciones | 240 | 59 % en total |
- Las diferencias entre configuraciones están dentro del azar; quedó la de base. Probé que caminen todos juntos al mismo carril desde el minuto 10 y no mejoró (quedó apagado: `AIK.groupAt`).
- La partida no cambió: 11,2 min, mismas cartas y sinergias.
- Formas en Creación (56 partidas): Bestia 55 %, Ágil 52 %, Escarcha 51 %, Arquero 51 %, Espíritu 51 %, Hierro 49 %, Arcano 44 %, Sombra 38 %. Bestia ya no se destaca; Sombra y Arcano parecen flojas pero hay pocos datos: a mirar.
- Corona de la arena: antes nunca se elegía (0 de 406 elecciones del Coloso); ahora las 4 cartas salen parejas (54-56 cada una).
- 66 pruebas automáticas bien (4 nuevas).

## Publicado
- **Frenetic Arena** en internet: https://petigrossogabrieladora-eng.github.io/frenetic-arena/ (repositorio `petigrossogabrieladora-eng/frenetic-arena`, GitHub Pages desde la rama main).
- En Android: abrir en Chrome → **📲 Instalar como app**. Las salas online funcionan desde ese link para amigos en cualquier lugar.
- Para actualizar: subir los archivos cambiados al repositorio; la página se actualiza sola en uno o dos minutos.

## Devoluciones
- 2026-12-08 · A-003: "ahora sí me gustó… es re entretenido". Pide analizarlo bien antes de seguir sumando.
