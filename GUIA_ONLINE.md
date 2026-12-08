# Jugar Arena de Cartas online con amigos (versión A-005)

## Cómo funciona
- Uno crea la sala (el **anfitrión**). Su navegador corre la partida.
- Los demás entran con el **código de sala** (por ejemplo `TIGRE42`) desde la PC o el celular.
- Hasta 10 jugadores; los lugares libres los ocupan bots.
- Equipos: **Amigos contra amigos** (se reparten azul y rojo) o **Todos juntos contra bots**.
- No hay servidor que pagar: los navegadores se conectan directo entre sí. Un servicio gratuito (PeerJS) solo los presenta al principio.
- Al final, cada jugador deja su opinión (carita del 1 al 5 y un comentario). El anfitrión ve cuántas llegaron y puede descargarlas con **Descargar datos de la partida**.

**Importante:** si el anfitrión cierra el juego, la partida termina para todos. Si un amigo se desconecta, su personaje sigue como bot.

## Paso 1 · Primera prueba en tu casa (misma red wifi)
1. Abrí `iniciar.bat` en tu PC. Si Windows pregunta por el firewall, permití el acceso en **redes privadas**.
2. En el juego tocá **👥 Jugar con amigos → Crear sala**. Aparece un **código QR**.
3. Con el celular conectado al mismo wifi, **escaneá el QR con la cámara**. Se abre el juego con la sala lista: tocá **Entrar**.
4. En la PC tocá **Empezar partida**.

Si el celular no abre la página: puede ser el firewall de Windows (cerrá y volvé a abrir `iniciar.bat` y permití el acceso) o que el wifi sea de invitados (no deja que los equipos se vean entre sí).

## Paso 2 · Con amigos en sus casas (por internet)
Tus amigos necesitan abrir el juego desde una dirección de internet, no desde tu PC. Opciones gratis para publicar la carpeta `lab-moba`:
- **Netlify Drop**: entrás a la página de Netlify Drop, arrastrás la carpeta `lab-moba` y te da una dirección pública. Puede pedirte crear una cuenta gratuita.
- **GitHub Pages**: si tenés cuenta de GitHub, subís la carpeta a un repositorio y activás Pages.

Después: uno abre esa dirección y crea la sala; el botón **Copiar link** da un link que podés mandar por WhatsApp para que tus amigos entren directo.

## Si no conecta
- Revisá que el código esté bien escrito (no importan mayúsculas).
- Algunas redes de trabajo, escuela o ciertas compañías de datos móviles bloquean la conexión directa entre navegadores. Probá con otra red (por ejemplo, wifi en vez de datos).
- Si sigue sin andar, contame qué mensaje aparece en la sala: con eso vemos si hace falta un servidor de paso (la etapa 2).

## Consumo de datos
Cada amigo recibe unos 70 KB por segundo (unos 250 MB por hora de juego). Con wifi no hay problema; con datos móviles, tenelo en cuenta. Más adelante se puede achicar.

## Para probar en una sola PC (sin amigos)
Abrí dos pestañas con `http://localhost:8020/index.html?local=1`: en una creás la sala y en la otra te unís. Sirve para ver cómo se ve desde el lado del amigo.
