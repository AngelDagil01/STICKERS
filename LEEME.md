# DAGIL para Railway · V2

##  Qué incluye
Dos sesiones independientes para 50235029477 y 50245502314. Panel protegido por contraseña, QR y solicitud de código por número. El código puede fallar si WhatsApp cambia su flujo: QR es la alternativa. Sesiones persistentes, grupos activados manualmente y un principal por grupo (si se desconecta, el otro no responde automáticamente).

Comandos: menú, ping, información, bienvenidas, antienlaces, antispam, advertencias, expulsión manual, abrir/cerrar grupo, enlace, mención general limitada, dado, moneda, bola 8, piedra/papel/tijera, stickers de imágenes/videos cortos, extracción de imagen WebP, monedas virtuales diarias y ranking.

No incluye todo el menú RUIZES: no IA, descargas, gacha, emuladores, stickers con audio, rastreo oculto, spam ni ataques. Los comandos de administración requieren que quien los use sea administrador. Para eliminar mensajes, expulsar, abrir/cerrar y obtener invitación, el bot también necesita ser administrador.

##  Subir a Railway desde una computadora
1. Descomprime el ZIP. Crea un repositorio PRIVADO en GitHub y sube los archivos de esta carpeta a la raíz (package.json y Dockerfile deben verse directamente; no subas el ZIP ni node_modules).
2. Railway: New Project → Deploy from GitHub repo → selecciona el repositorio. Si GitHub no aparece, conecta tu cuenta de GitHub desde Railway.
3. En el servicio, Variables: añade ADMIN_PASSWORD con una contraseña única de al menos 12 caracteres. No la publiques ni la envíes al grupo.
4. Añade BOT_NUMBERS=50235029477,50245502314 y DATA_DIR=/data.
5. Añade un volumen al MISMO servicio y monta su ruta en /data. Es necesario para conservar sesiones y configuraciones al reiniciar/desplegar. Mantén una sola réplica del servicio.
6. Railway detectará Dockerfile e instalará Chromium y FFmpeg. Espera que el despliegue quede activo. La comprobación /health verifica el servidor web, no la conexión WhatsApp.
7. En Networking genera el dominio público del servicio, abre su dirección HTTPS e ingresa con ADMIN_PASSWORD.
8. Presiona Iniciar conexión en el primer número. Espera el QR. Desde el WhatsApp de ese número entra a Dispositivos vinculados y escanéalo. No uses la cámara normal del teléfono.
9. Si tienes una sola pantalla, puedes probar Solicitar código. WhatsApp debe ofrecer vincular con número. No es un SMS, no reemplaza el acceso a la cuenta y no se garantiza que WhatsApp acepte el flujo.
10. Cuando diga conectado, agrega ese número a tu grupo como participante y, si usarás moderación, como administrador. La vinculación no lo agrega automáticamente.
11. En el panel, Actualizar grupos → elige principal → Activar grupo → Guardar configuración. Prueba *DAGIL menu.
12. Repite con el segundo número si también lo necesitas. No ejecutes otra copia del servicio con las mismas sesiones.

##  Uso
*DAGIL bot on/off, *DAGIL welcome on/off, *DAGIL antilink on/off, *DAGIL antispam on/off.
*DAGIL warn @persona, *DAGIL warns @persona, *DAGIL unwarn @persona, *DAGIL kick @persona.
*DAGIL abrir, *DAGIL cerrar, *DAGIL link, *DAGIL todos mensaje (una vez cada 5 minutos).
*DAGIL daily (cada 24 horas), *DAGIL balance, *DAGIL top; monedas ficticias, sin dinero real.
*DAGIL sticker: responde a una imagen o video de máximo 10 segundos y menos de 8 MB. *DAGIL toimg devuelve el WebP del sticker como documento; no promete PNG.
Al apagar *DAGIL bot, vuelve a activarlo desde el panel (no responderá a comandos apagado).
Detener cierra el navegador del bot pero conserva sus archivos de sesión. Para revocar de verdad, usa Dispositivos vinculados en WhatsApp.
Cerrar el panel no termina las sesiones. La sesión del panel dura 8 horas y se invalida cuando reinicia el servidor.

##  Recursos y límites
Cada número abre un navegador Chromium. Dos números consumen más memoria; si Railway registra falta de memoria, conecta solo uno o aumenta recursos. Railway puede cobrar uso y almacenamiento: revisa el importe en tu cuenta antes de mantenerlo encendido.
Es un cliente NO OFICIAL (whatsapp-web.js), puede dejar de funcionar por cambios de WhatsApp o causar restricciones de cuenta. No garantiza vinculación, operación continua ni compatibilidad con todas las versiones.
No se ha vinculado ninguna cuenta ni enviado mensajes durante la creación del proyecto.

##  Diagnóstico
- Error al construir: revisa Deploy Logs, especialmente instalación npm/Chromium.
- 502: verifica ADMIN_PASSWORD y que el servicio no reinicie por falta de memoria.
- El QR no carga: espera, revisa logs y detén/inicia la sesión. No compartas QR ni código.
- Número incorrecto: escanea con la cuenta seleccionada.
- No aparecen grupos: verifica conectado, agrega ese número al grupo y actualiza.
- No responde: activa el grupo y revisa qué principal elegiste. Espera 3 segundos entre comandos.
- Cambios de WhatsApp: actualizar whatsapp-web.js puede ser necesario; pruébalo antes de reemplazar una versión funcionando.

##  Verificación realizada
node --check de servidor y panel; pruebas automáticas de selección única del bot, interpretación de comandos y activación por grupo. El acceso a WhatsApp y el despliegue real en Railway requieren tu cuenta y vinculación y no se probaron aquí.

##  Referencias
https://docs.wwebjs.dev/Client.html
https://wwebjs.dev/guide/creating-your-bot/authentication
https://docs.railway.com/volumes


## Actualizar desde V1
Sube TODOS los archivos de este ZIP descomprimido a la raíz del repositorio existente, incluyendo public/avatar.png, core.js, server.js, Dockerfile y package-lock.json. Sustituye los coincidentes. No subas la carpeta contenedora, el ZIP, node_modules ni archivos de sesiones.
Conserva ADMIN_PASSWORD, BOT_NUMBERS y DATA_DIR=/data y el mismo volumen /data. No borres ni desvincules dispositivos de WhatsApp. El servidor restaura sesiones guardadas cuando inicia; WhatsApp puede solicitar nueva vinculación si invalidó una sesión.
Escribe *DAGIL menu (o *dagil MENU). Solo *DAGIL también abre el menú. Los comandos anteriores con # ya no se usan.
Nombre del panel y menú: DAGIL. Descripción: No sabía el sabor umami. No cambia automáticamente el nombre o la descripción del perfil personal de WhatsApp.
Las respuestas incluyen humor grosero, foto cuando el formato lo permite y las dos líneas finales solicitadas. No envía mensajes fuera de los grupos activados. Si el pie es demasiado largo, envía foto y texto firmado por separado. WhatsApp puede mostrar la foto dentro de un rectángulo aunque el archivo tenga recorte circular.
Pruebas V2: parser sin distinguir mayúsculas, menú predeterminado, firma sin duplicar, tono variable, elección única del principal, privacidad del panel y servidor HTTP. No se probó envío real a WhatsApp.

## V3 · Funciones nuevas
- Comandos inexistentes y prefijos mal escritos: burla grosera y ejemplo de sintaxis. Conserva firma DAGIL y foto.
- *DAGIL juegos: guía de trivia, adivinanzas y ahorcado. Partidas por usuario/grupo, caducan a los 10 minutos.
- *DAGIL buscar / imagen / musica / video seguido del tema: devuelve enlaces de búsqueda. No descarga ni afirma haber obtenido resultados.
- *DAGIL chiste o *DAGIL nsfw: bromas adultas sin material sexual explícito.
- *DAGIL audiosticker: asistente de VIDEO CON MÚSICA. Envía después un video (máximo 8 MB y 25 s), después audio (máximo 8 MB), luego *DAGIL fragmento 0 10. Usa *DAGIL cancelar para borrar la sesión temporal. El resultado es MP4 de 512 × 512 con sonido, no un sticker nativo de WhatsApp. No se anuncia compatibilidad con stickers con audio.
- Los archivos se guardan temporalmente solo durante la edición; se borran al terminar, cancelar o caducar. Máximo 12 sesiones temporales.
- Pruebas: 9 casos automáticos, smoke HTTP y mezcla FFmpeg real con archivos sintéticos; no se realizó vinculación ni envío real en WhatsApp.

### Actualización
Sube el contenido completo de V3 a la raíz del repositorio, incluyendo extras.js y public/avatar.png. Conserva el volumen /data, números y contraseña. Railway debe desplegar este commit. No borres sesiones ni archivos del volumen.

## V4 · Stickeraudio EXPERIMENTAL
Responde a un VIDEO con sonido usando `*DAGIL stickeraudio` (también `*dagil sa`). El video fuente puede exceder 25 segundos: la salida se limita a los primeros 25. Máximo 16 MB de entrada. No se pueden ejecutar dos conversiones de este tipo simultáneamente.
Este comando prepara WebP animado y audio OGG/Opus, e intenta enviarlos juntos mediante stickerAudio. No envía un MP4 como sustituto silencioso. Si no hay pista de sonido, pide otro video. Para poner música distinta, genera primero el MP4 con `*DAGIL audiosticker` y luego responde a ese video con `*DAGIL stickeraudio`.
La opción stickerAudio NO forma parte de la versión estable de whatsapp-web.js fijada en el proyecto. Se aplica un parche experimental de código, basado en la propuesta pública https://github.com/wwebjs/whatsapp-web.js/pull/201995 (Eutalix, 25/11/2026). Instalar el parche no confirma soporte del WhatsApp Web cargado ni de la aplicación receptora. Hay que probar en un grupo autorizado que llegue como sticker y que suene con la bocinita. El mensaje de aceptación de envío no confirma recepción ni reproducción.
El parche es local, auditable e idempotente, se aplica con postinstall a whatsapp-web.js 1.34.8. Si cambian los puntos de inserción, la instalación falla en vez de omitir audio sin avisar. Se conserva la licencia MIT de la dependencia. No se instala ningún fork adicional ni se migran sesiones.

### Actualización obligatoria
Sube TODO el contenido del ZIP a la raíz, incluyendo la nueva carpeta scripts, sound-sticker.js, Dockerfile, package.json, package-lock.json y public. Conserva ADMIN_PASSWORD, BOT_NUMBERS y el volumen /data. Docker copia scripts antes de npm ci para ejecutar el parche durante la instalación.
No subas node_modules. Railway reinstala y aplica el parche. No borres el volumen ni los dispositivos vinculados.
Verifica en Build Logs: “Parche experimental de stickerAudio instalado”. Luego prueba con un video de 2 segundos con sonido antes de probar 25 segundos.

Pruebas V4: 11 casos unitarios, smoke HTTP, parche aplicado dos veces sin duplicación y conversión real de 26 segundos a WebP + Opus limitado a 25 segundos. NO se vinculó WhatsApp ni se comprobó la bocinita en un teléfono. No se afirma que ese envío esté verificado.
