# DAGIL V6 — grupos, contactos y permisos por comando

## Actualizar
Descomprime y sube TODO el contenido del ZIP a la raíz de AngelDagil01/STICKERS, incluidas public y scripts. No subas el ZIP ni la carpeta contenedora. Conserva el volumen, las variables y el comando de inicio que ya configuraste. Espera el despliegue nuevo en Railway y recarga con Ctrl+F5. El pie debe decir DAGIL V6.

Variables: ADMIN_PASSWORD de al menos 12 caracteres; BOT_NUMBERS con uno o los dos números autorizados separados por coma; DATA_DIR=/data y volumen montado en /data. Mantén una réplica. El servidor lee PORT de Railway. No subas .env, sesiones ni node_modules a GitHub.

## Grupos y contactos
Espera a CONECTADO. Actualizar grupos muestra ahora grupos y chats privados cargados en WhatsApp. Puedes filtrar por tipo y buscar por nombre. También puedes añadir un contacto por número completo, por ejemplo 50212345678; queda desactivado y no recibe mensajes al añadirlo.

Para cada chat selecciona bot principal, enciende Activar bot, ajusta permisos y guarda. Cada grupo o contacto tiene su propia configuración. Los chats privados también deben activarse explícitamente. Los números @lid se admiten cuando WhatsApp usa esos identificadores; prefiere el chat que aparece en la lista si ya existe. Al añadir por número se intenta asociar su identificador @lid en hasta dos segundos y se guarda la asociación si WhatsApp la devuelve. Si no lo devuelve, usa el chat detectado en la lista. Añadir un número por teléfono no garantiza que esté registrado en WhatsApp.

Tras guardar, el botón Enviar prueba con retrato intenta enviar un mensaje real al chat seleccionado. Este botón permite distinguir un fallo de recepción de un fallo de envío. Si falla, muestra el error. No es una confirmación de entrega o lectura por el destinatario.

Desde el número vinculado puedes escribir *DAGIL activar dentro del chat para activarlo; solo funciona si no apagaste el switch activar. Después usa *DAGIL ping o *DAGIL menu. Tus amigos escriben los mismos comandos desde sus cuentas en los chats autorizados. El prefijo no distingue mayúsculas/minúsculas.

## Switches individuales
43 comandos canónicos con switches separados por chat. En contactos se ocultan los 12 que solo sirven para grupos. Al apagar uno se bloquea incluso para el dueño y se bloquean sus alias. Por ejemplo, apagar sticker bloquea también s; stickeraudio bloquea sa y stikeraudio; balance bloquea bal; menu bloquea help/h. Los alias no necesitan switches duplicados.

Se conservan los permisos generales de miembros de versiones anteriores. Para que un amigo pueda usar un comando deben estar habilitados su permiso general y su switch individual. El dueño conserva acceso a los permisos generales de miembros, pero respeta los switches individuales. Los comandos de expulsión y administración siguen reservados al número vinculado principal; los switches no otorgan esos privilegios a otros administradores.

No hay expulsiones automáticas por advertencias. El bot debe ser administrador para expulsar o cambiar ajustes de WhatsApp. No expulsa administradores ni a sí mismo. Los comandos de grupo se rechazan en privados.

Los menús reflejan los switches individuales. Si apagas menu, ping o activar necesitarás el panel para volver a encenderlos. Cancelar también tiene switch: mantenlo activo si permites ediciones multimedia. Todos los cambios requieren Guardar configuración.

## Retrato
Se incluye tu retrato pelón circular en public/avatar.png. Cada respuesta de texto intenta enviarse con ese retrato y su texto firmado como pie. Los textos largos se envían tras el retrato y los archivos se acompañan del retrato. Si falla la carga de imagen, se intenta el texto y el panel muestra el fallo de imagen. No se promete imagen si WhatsApp rechaza el envío.

La foto redonda que aparece junto al nombre del remitente pertenece a la cuenta de WhatsApp. El botón Usar retrato como foto de perfil de este número permite cambiarla y solicita confirmación porque modifica esa cuenta. Adjuntar el retrato a una respuesta por sí solo no cambia la foto del perfil. Cualquiera que use ese número compartirá la misma foto de cuenta.

Las respuestas conservan la firma:
SOY ESAU UN BOT IGNORANTE HAHAAHA
BOT CREADO POR DAGIL

## Reparación del recorrido de comandos
Los comandos normales ya no consultan participantes ni resuelven identificadores antes de responder. Solo las funciones que necesitan participantes los consultan. Antes esa consulta podía impedir incluso ping.

Recepción por message_create y message, con deduplicación. Hay lectura de respaldo de comandos recientes ya cargados cada 7 segundos para cubrir eventos perdidos. No consulta todo el historial ni procesa mensajes anteriores a la puesta en marcha de ese respaldo. Se conserva el límite de antigüedad de dos minutos. No responde automáticamente a conversaciones desactivadas.

Las respuestas no esperan a marcar el chat como leído. El envío de imágenes, texto y archivos tiene límite de espera y muestra errores. El panel distingue último comando recibido de último envío aceptado por WhatsApp. Eso no demuestra entrega o lectura del destinatario.

Se conserva la recuperación limitada de Chromium. Si se cierra, la recuperación vuelve a usar la sesión guardada y se detiene al exceder tres intentos por diez minutos. Comprobar conexión verifica que responda el navegador, sin enviar mensajes a terceros.

## Audio
*DAGIL sticker: imagen o video corto, máximo 10 s. No conserva sonido.
*DAGIL stickeraudio: responde a video con sonido, máximo 25 s; sticker nativo con audio EXPERIMENTAL, no comprobado en una cuenta real.
*DAGIL audiosticker: asistente de MP4 con música. Envía video, música y *DAGIL fragmento 0 10. El resultado sigue siendo un video, no un sticker nativo.

Las búsquedas devuelven enlaces, no descargan contenido. No se incluyen funciones de bloqueo de aplicaciones, rastreo oculto ni contenido sexual explícito.

## Validación
Pruebas locales de comandos de grupos y privados sin consulta de participantes, aliases y permisos aislados, rechazo de administración ajena, deduplicación, recepción de respaldo con objetos Message reales de la biblioteca, guardado HTTP y retrato en respuestas. No se conectó una cuenta real de WhatsApp ni se enviaron mensajes reales durante estas pruebas. Debes comprobar el envío/recepción en Railway después de actualizar.

La comprobación visual ui-check.mjs requiere una instalación funcional de Chromium y admite CHROME_PATH. No se completó en este entorno: existe el lanzador del sistema pero falta su ejecutable. El chequeo de sintaxis de la interfaz sí se completó. Las dependencias de Chromium del Dockerfile se instalan durante la construcción en Railway.
