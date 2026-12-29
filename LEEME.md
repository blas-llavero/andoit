# Andoit

**Sin instalar nada:** abre https://blasllavero.com/andoit/ en las Quest 3, el ordenador o el móvil. La app funciona entera en el navegador. Las cuentas, los proyectos publicados y los donativos necesitan el servidor que se explica en esta guía.

En esa versión, la clave de la IA y el último proyecto se guardan solo en el navegador de cada dispositivo. Claude, ChatGPT y Grok se conectan con una cuenta de OpenRouter. Con Ollama hay que abrirlo antes con `OLLAMA_ORIGINS=https://blasllavero.com`. No hay modelos de Poly Pizza ni precios de eBay, porque sus claves no pueden estar en una página pública.

Escribes qué quieres construir y los componentes aparecen en 3D a tu alrededor, con precio, enlace de compra y microdonaciones de 1 € o 1 $. Funciona en el navegador de las Meta Quest 3; no hay que instalar nada en el visor.

## Ponerla en marcha

1. Instala [Node.js](https://nodejs.org) 20.12 o posterior en tu ordenador.
2. Abre una terminal en esta carpeta y ejecuta `node server.js`. No hay dependencias que instalar.
3. Con las Quest 3 en la misma wifi, abre su navegador y escribe la dirección `https://...:3443` que muestra la terminal.
4. El navegador avisará de que el certificado no es de confianza, porque lo genera tu propio ordenador. Elige «Avanzado» y continúa.
5. Pulsa **Realidad mixta** o **Realidad virtual**.

Si no conecta, permite Node.js en el cortafuegos del ordenador para redes privadas.

Sin configurar nada solo hay cuatro proyectos de ejemplo (dron, robot, riego y lámpara), con precios estimados y donaciones simuladas.

## Ajustes

En la pantalla o dentro del visor: idioma, música, volumen, sonido del mar, fondo de realidad virtual y prioridad a los materiales ecológicos.

- **Idiomas:** español, catalán, inglés, chino, hindi, francés, árabe, bengalí, portugués, ruso e indonesio. Se usa el del dispositivo; si no está en la lista, inglés. Las traducciones están en `public/lang`, una frase por línea. Conviene que las revise una persona nativa antes de difundir la app. Los cuatro proyectos de ejemplo solo están en castellano.
- **Música:** tres piezas originales que la app compone mientras suenan (CC0). Para usar la tuya, copia archivos mp3, ogg, m4a o wav en `public/music` y aparecerán en Ajustes. Comprueba que su licencia lo permite.
- **Fondo de realidad virtual:** seis paisajes mediterráneos animados y generados por código: playa, cala turquesa, puesta de sol, pueblo blanco, pueblo de colores y noche de luna. Para usar una foto real, guarda una imagen 360° equirectangular como `public/background/360.jpg`. En realidad mixta no hay fondo.
- **Idioma del proyecto:** al cambiar de idioma, la IA traduce los nombres y descripciones de los componentes. Cada idioma se traduce una sola vez y queda guardado con el proyecto. Lo que ya hayas publicado para recaudar no cambia.

## Cuentas de usuario

**Iniciar sesión** (arriba a la derecha) es opcional. Con una cuenta, tus proyectos y tu IA se guardan en el servidor y los ves en cualquier dispositivo.

- **En las Quest 3 sin escribir la contraseña:** en el ordenador, abre tu cuenta y pulsa **Entrar en el visor con un código**. Escribe ese número en las Quest, en **Iniciar sesión**.
- La contraseña se guarda cifrada (hash) y **no se puede recuperar**. No reutilices una de otro sitio.
- La IA que conectes con la sesión iniciada es solo tuya. La que conectes sin sesión la comparten todos los que usan ese servidor.
- Si hay `ACCESS_PIN`, una cuenta solo puede usar la IA del servidor y publicar proyectos después de escribir el PIN una vez.
- Las cuentas están en la carpeta `data`. **Al actualizar Andoit, conserva esa carpeta y tu `.env`.**

## Configurar la IA

Pulsa **Configurar IA**, elige una y pulsa **Conectar**. Se abre la web del servicio, inicias sesión, autorizas y vuelves: no hay que copiar claves. Hazlo en el ordenador donde funciona Andoit, en `http://localhost:3000`; después sirve también en las Quest.

| IA | Cómo se conecta | Cómo se paga | Busca precios en la web |
|---|---|---|---|
| Claude | Sesión en OpenRouter, o clave propia | Por uso | Sí |
| ChatGPT | Sesión en ChatGPT, o clave propia | Tu plan Plus o Pro, o por uso con clave | Sí |
| Grok | Sesión en OpenRouter, o clave propia | Por uso | Sí |
| Ollama | Se detecta solo en tu ordenador | Gratis | No |
| OpenRouter | Sesión en OpenRouter | Por uso | Sí |
| Hugging Face | Token propio | Por uso | No |
| Otro servicio compatible | Dirección y clave | Según el servicio | No |

- **Por qué Claude y Grok pasan por OpenRouter:** Anthropic no permite que otras aplicaciones usen el inicio de sesión de Claude, y xAI cobra su API aparte. OpenRouter sí ofrece una conexión oficial. Necesitas saldo allí.
- **ChatGPT con tu plan** solo funciona con Andoit en tu ordenador, no publicada en internet. La sesión se renueva sola mientras la uses; si pasan unas semanas, vuelve a conectarla.
- Los modelos grandes dan mejores diseños 3D que los pequeños que caben en un ordenador normal.
- Pon un límite de gasto en los servicios que se pagan por uso.
- «Otro servicio» solo se puede configurar desde el propio ordenador, salvo que uses `ACCESS_PIN`.
- Las claves y sesiones se guardan sin cifrar en `data/ai.json`, en el ordenador donde corre la app. No compartas esa carpeta.
- Si más gente usa tu wifi, define `ACCESS_PIN` en `.env` para que nadie gaste tu saldo.

## Activar los demás servicios

Copia `.env.example` como `.env`, rellena lo que quieras y reinicia el servidor.

| Servicio | Para qué | Dónde se consigue |
|---|---|---|
| Poly Pizza | Modelos 3D libres, CC0 y CC-BY | poly.pizza/settings/api (gratis) |
| eBay | Precio real y enlace directo | developer.ebay.com (gratis, claves de *Production*) |
| Stripe | Cobrar las microdonaciones | dashboard.stripe.com; empieza con `sk_test_...` |

Las claves se quedan en el servidor y nunca llegan al visor.

**Ollama:** `LOCAL_AI_URL=http://localhost:11434/v1` y en `LOCAL_AI_MODEL` el nombre del modelo que hayas descargado.

## Modelos 3D

- **Giro:** el proyecto y las piezas giran solos. Se detienen mientras los tienes cogidos; las piezas que recolocas se quedan quietas. **Parar giro** lo desactiva todo.
- **Al pulsar una pieza** se acerca y gira junto al cuadro del precio; al cerrarlo vuelve a su sitio.
- **Proyecto terminado:** a la izquierda, en grande. Aparece solo en cuanto la IA lo diseña, un rato después de la lista. Púlsalo para girarlo, ampliarlo o verlo a tamaño real delante de ti. Es una maqueta orientativa, no un plano.
- **Piezas:** la app usa su biblioteca (madera, hormigón, ventanas, material eléctrico, electrónica...) o, si no hay ninguna que corresponda, la IA diseña el modelo con su forma y su material. Mientras tanto verás una muestra del material.
- **Rehacer modelo 3D:** pide otro diseño si uno no te convence.
- Cada proyecto gasta una llamada a la IA para la lista, otra para la maqueta y otra por cada pieza diseñada. Los modelos quedan guardados con el proyecto.

## Manejo en el visor

- **Escribir:** pulsa la caja de texto para abrir el teclado de las Quest, que admite dictado, o usa «Teclado de la app». Si el teclado de las Quest no devuelve texto, se abre solo el de la app.
- **Ver una pieza:** apunta y pulsa el gatillo, o pellizca si usas las manos.
- **Mover y girar con una mano:** mantén el gatillo o el botón de agarre (o el pellizco) sobre la pieza. Sigue a tu mano y gira con la muñeca. Con la palanca la acercas, la alejas o la giras.
- **Ampliar y girar con las dos manos:** coge la pieza con una mano y aprieta también con la otra. Separa o junta las manos para cambiar el tamaño, y gíralas como un volante. Con una pieza abierta no hace falta apuntarle: basta con apretar con las dos manos en un espacio libre.
- **Palanca con una pieza abierta:** izquierda y derecha giran; arriba y abajo cambian el tamaño.
- **Restablecer:** devuelve la pieza a su sitio, giro y tamaño.
- **Tamaño real:** enseña las piezas con sus medidas.
- **Comprar:** sale de la vista inmersiva y abre la tienda en el navegador. Al volver, tu proyecto sigue ahí.

## Realidad mixta en el móvil

En un móvil, **Realidad mixta** usa la cámara y el giroscopio: las piezas quedan a tu alrededor y giras el teléfono para mirarlas. Funciona aunque el móvil no admita los servicios de realidad aumentada de Google. Sigue el giro del teléfono, no tus pasos: si caminas, las piezas se mueven contigo. Para andar alrededor de ellas hacen falta las Quest.

## Precios

- Con Claude, ChatGPT, Grok u OpenRouter, **Buscar precio real con IA** busca una oferta en la web y guarda su enlace. Cada búsqueda consume saldo. La IA puede equivocarse: confirma el precio en la tienda.
- Con las claves de eBay, el precio sale de allí: artículo nuevo, de compra inmediata y con entrega en tu país; gana el más barato contando el envío.
- El símbolo ≈ marca una estimación de la IA, no un precio de tienda. En ese caso el botón abre la búsqueda en Amazon.
- Amazon no da precios por API sin ventas previas como afiliado, y sus normas no permiten extraerlos de la web.

## Microdonaciones

- **Financiar el proyecto** crea una página pública con la maqueta 3D, la historia, los componentes y el formulario para aportar. El dinero va cubriendo los componentes por orden.
- **Aportar:** desde 1 € (zona euro) o 1 $ (resto), una vez o cada mes. No hay más tope que el que pone Stripe por pago (999.999,99). Para aportar una vez no hace falta cuenta; para cada mes, sí. La mensualidad se detiene sola al conseguir el objetivo y se cancela en **Mi cuenta** (`/account`).
- **Quién apoya:** cada página enseña quién ha aportado, cuánto y lo que falta. Cada persona elige el nombre que se ve; si lo deja vacío, sale como anónima.
- **Registro:** en `/account` se elige si se quiere apoyar proyectos o crear uno. La misma cuenta sirve para las dos cosas.
- También puedes pedir microdonaciones para una sola pieza desde su cuadro.
- `/projects` reúne todos los proyectos publicados, con buscador. Cada página tiene botones para compartir y se ve con imagen al enviarla por WhatsApp o redes. `sitemap.xml` ayuda a los buscadores a encontrarlas.
- No publiques datos que identifiquen a una persona vulnerable sin su permiso.

### El vídeo y las devoluciones

1. Al conseguir el objetivo empieza el plazo: 180 días, o los que pongas en `VIDEO_DAYS`. Cada proyecto conserva el plazo con el que se publicó.
2. Quien lo creó sube desde la página del proyecto un vídeo (MP4 o WebM) en el que aparezca junto a él. El tamaño máximo es `VIDEO_MAX_MB`, 500 MB si no lo cambias.
3. Con `ACCESS_PIN`, un administrador lo aprueba o lo rechaza en **Mi cuenta → Por revisar**. Si lo rechaza, quedan al menos 14 días para repetirlo. Mientras se revisa, el plazo espera. Sin PIN se aprueba solo.
4. Si el plazo acaba sin vídeo, Andoit **devuelve automáticamente todas las aportaciones** a la tarjeta de cada persona. También se puede cancelar antes con el botón de la página del proyecto.

- El servidor tiene que estar en marcha para que se hagan las devoluciones; si estaba apagado, se hacen al volver a encenderlo.
- **Stripe no devuelve su comisión.** Se devuelve el importe completo, así que la diferencia sale de tu cuenta. Si ya has gastado el dinero en componentes, también tendrás que ponerlo tú.
- Si no hay saldo suficiente, las devoluciones con tarjeta quedan pendientes y Stripe las anula a los 45 días. Las que fallen aparecen en la página del proyecto para devolverlas a mano.
- Los proyectos publicados con versiones anteriores no tienen plazo ni devolución automática, porque a quien aportó no se le anunció.

### Si en 4 años no se reúne el dinero

1. Cada proyecto tiene 4 años desde que se publica, o los que pongas en `GOAL_YEARS`. Al acabar deja de aceptar aportaciones y se detienen las mensuales.
2. Quien lo creó tiene 30 días para elegir, en la página del proyecto: **devolver el dinero** o **pedir más tiempo** (de 1 a 4 años) con un mensaje.
3. Si pide más tiempo, cada persona que aportó recibe un enlace para **mantener su aportación** o **recuperar su dinero**. Quien tiene cuenta también puede contestar en la página del proyecto.
4. A quien no contesta en 30 días se le devuelve el dinero. Si al menos una persona mantiene su aportación, el proyecto vuelve a abrirse con el plazo nuevo. Las aportaciones mensuales hay que activarlas otra vez.
5. Si quien lo creó no hace nada en 30 días, se devuelve todo.

Para que los avisos salgan por correo, rellena `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` y `SMTP_FROM` en `.env`. Sin correo, un administrador ve en la página del proyecto las direcciones y los enlaces para enviarlos a mano. Las direcciones se piden a Stripe solo en ese momento y quien creó el proyecto no las ve.

Pasados años, algunas tarjetas ya no existen y la devolución puede fallar. Esas aportaciones quedan señaladas para devolverlas de otra forma.

### Quién puede publicar

Con `ACCESS_PIN`, cualquier persona registrada puede enviar un proyecto, pero no se ve ni recauda hasta que un administrador lo aprueba. Es administrador quien inicia sesión y escribe el PIN una vez. Sin PIN, los proyectos se publican directamente.

### Perfiles, grupos y comentarios

Cada persona que entra tiene su foto arriba a la derecha, con un menú: perfil, avisos, mensajes, grupos y aportaciones.

- **Cada proyecto es un grupo.** Lo forman quien lo creó, quienes aportan con su nombre de perfil y quienes pulsan **Seguir**. Con sesión iniciada se ve la lista de miembros.
- **Anonimato:** quien aporta sin nombre, o con un nombre distinto al de su perfil, no aparece en la lista de miembros ni se enlaza con su cuenta.
- **Aportar a un componente:** al aportar se puede elegir una pieza concreta. Lo que sobre pasa a las demás.
- **Comentarios:** los escriben quienes han aportado y quien gestiona el proyecto. Quien gestiona recibe un aviso y puede contestar o borrar. Si publica un comentario nuevo, avisa a todo el grupo.
- **Mensajes privados:** solo entre miembros de un mismo grupo. Se pueden desactivar en el perfil o bloquear a una persona. Quien administra el servidor puede leerlos en `data/social.json`: no van cifrados.
- **Objetivo conseguido:** avisa dentro de la app a todas las personas registradas que han colaborado. Con SMTP y pagos reales, también por correo a quienes aportaron sin cuenta.
- **Cada persona usa su IA.** Los ejemplos funcionan sin IA. La del servidor solo la usa quien tiene el PIN.

Si guardas datos de otras personas, publica una política de privacidad y atiende sus peticiones de acceso y borrado.

### Cuentas en GitHub Pages con Supabase

La página estática puede tener cuentas, grupos, comentarios, mensajes y donaciones simuladas sin servidor propio.

1. Crea un proyecto en https://supabase.com, en una región europea.
2. Abre **SQL Editor**, pega todo `supabase/schema.sql` y pulsa **Run**. Al actualizar Andoit, repítelo: no borra datos.
3. El correo que incluye Supabase solo escribe a miembros de tu equipo. Mientras no configures tu propio SMTP, desactiva la confirmación por correo en **Authentication**, en el proveedor **Email**. Así nadie comprueba que el correo sea de quien se registra.
4. Escribe en `public/cloud.json` la dirección del proyecto y la clave **publishable**. Esa clave es pública. Nunca pongas la clave **secret** ni la **service_role**.
5. Crea tu cuenta en la app y ejecuta en el SQL Editor `select andoit.admin('tu@correo.com');`. Desde entonces revisas los proyectos y vídeos nuevos en «Mis aportaciones y proyectos».
6. Con SMTP propio, vuelve a activar la confirmación, añade la dirección de `community.html` en **URL Configuration** y pon `"mail": true` en `cloud.json`. Aparecerá «He olvidado la contraseña».

Diferencias con el servidor de Node: para aportar hay que tener cuenta (se puede salir como anónimo), no hay aportaciones mensuales, el vídeo es un enlace de YouTube y no hay pagos reales. Los permisos están en `supabase/schema.sql`: las tablas no se pueden leer desde el navegador.

Para probar el esquema en un PostgreSQL propio: `ANDOIT_PG=1 PGHOST=… PGPORT=… npm test`. Necesita el esquema `auth` y los roles `anon` y `authenticated`.

### Política de privacidad

El texto está en `public/legal/`, un archivo por idioma, y se ve en `public/privacy.html`. El nombre del responsable y el enlace de contacto están en `public/legal.json`. Para añadir una dirección, ponla ahí como `address` y escribe `{address}` en los textos. Tras la revisión de un profesional, cambia `"draft": true` por `false`. Si cambias qué datos trata Andoit, cambia también el texto. Es un punto de partida, no asesoramiento legal.

### Publicarla en Render

1. Crea una cuenta en https://render.com y pulsa **New → Blueprint**. Elige este repositorio y confirma.
2. Al terminar, copia `ACCESS_PIN` desde **Environment**.
3. Abre la dirección que te da Render, crea tu cuenta y escribe el PIN en tu menú, **Mis diseños y el visor → Soy administrador**.
4. Escribe esa dirección en `server.json` para que la página del proyecto lleve allí.

Los datos están en el disco del servicio. Descarga una copia de vez en cuando.

### Publicar la app en internet

Hasta que no esté publicada, los enlaces solo funcionan en tu red y las donaciones son simuladas.

1. Súbela a un servidor con HTTPS y disco persistente. El `Dockerfile` incluido sirve en la mayoría de proveedores; los datos van en `/data`.
2. Define `PUBLIC_URL`, `ACCESS_PIN` y `ORGANIZER_NAME`. El PIN hace falta para usar tu IA y aprobar proyectos y vídeos; ver y donar no lo piden. Compártelo solo con quien vaya a revisar.
3. Pon la clave de Stripe. Crea un webhook a `https://tu-dominio/api/stripe/webhook` con los eventos `checkout.session.completed`, `invoice.paid` y `customer.subscription.deleted`, y copia su secreto en `STRIPE_WEBHOOK_SECRET`.
4. Prueba con `sk_test_...` y después cambia a la clave real. Los proyectos creados en simulación no pasan a ser reales: publícalos otra vez.

### Antes de recaudar para otras personas

- **Pide a Stripe que apruebe la plataforma antes de cobrar.** Recaudar para proyectos de otras personas es crowdfunding, una actividad restringida que necesita su aprobación. Andoit cobra en una sola cuenta y no usa Stripe Connect, que es la vía para que cada creador cobre directamente.
- **El dinero va a tu cuenta de Stripe**, en cada aportación y aunque no se llegue al objetivo. Tú compras los componentes y respondes de que lleguen. Un reembolso hecho a mano en Stripe no se descuenta de la barra.
- **Recaudar para terceros tiene requisitos legales y fiscales**, y Stripe puede pedir documentación. Lo habitual es hacerlo a través de una asociación o fundación. Consúltalo con un profesional antes de cobrar.
- **Verifica cada caso** antes de publicarlo: es lo que da confianza a quien dona.
- **Comisión:** con la tarifa estándar de Stripe para tarjetas europeas (1,5 % + 0,25 €), de cada euro llegan unos 0,73 €. La barra ya lo descuenta. Quien dona puede subir las unidades en un solo pago, y así se pierde menos.

## Desarrollo

- `npm test` comprueba la IA, las cuentas, las conexiones, los precios, los modelos y los pagos contra servidores simulados.
- `public/engine.js`: motor WebGL2/WebXR y lector GLB. `public/parts.js` y `public/library.js`: piezas propias y constructor de sólidos con materiales. `public/app.js`: interfaz. `lib/`: servicios.
- Los GLB comprimidos con Draco o Meshopt no se admiten; en ese caso se muestra la pieza propia.
- `public/beach.js`: paisajes. `public/music.js`: música. `lib/page.js`: páginas públicas.
- Licencia MIT. Las piezas propias son CC0 y la app muestra la autoría de los modelos de Poly Pizza.
