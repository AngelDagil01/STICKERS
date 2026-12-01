# V5.3 — recuperación y diagnóstico de conexión
Actualiza TODO el contenido del repositorio, incluidas public y scripts. Conserva variables, volumen y comando de inicio de Railway. Tras el despliegue, Ctrl+F5: DAGIL V5.3.

Antes de probar un comando, espera CONECTADO y pulsa Comprobar conexión. Informa si responde Chromium, si está instalado el puente de mensajes y cuántos grupos están cargados. No envía mensajes a nadie. El estado incluye la hora y nombre del último comando recibido, sin guardar su texto o argumentos. Si el diagnóstico falla inicia recuperación limitada a 3 veces por 10 minutos y conserva la vinculación. No declares que el bot funciona porque se ve una página de login o porque /health devuelve 200.

Se captura la promesa rechazada del manejador de navegación de whatsapp-web.js que aparecía en el registro Execution context was destroyed. Antes era una promesa sin capturar; ahora genera recuperación controlada. Cada 30 segundos se comprueba la respuesta del navegador y la presencia del puente de recepción. El estado conectado solo se marca tras comprobar ambos. Esto no equivale a una prueba de recepción y envío real: esa prueba sigue pendiente en tu cuenta.

El último comando recibido aparecerá arriba en la tarjeta del número. Si no aparece al escribir *DAGIL activar desde la cuenta vinculada dentro del grupo, falla la recepción. Si aparece y hay un error de comando, envía ese error y los Deploy Logs nuevos. Si el navegador se reinicia continuamente, revisa los logs y la memoria en Railway Metrics antes de cambiar parámetros o comprar más recursos. La recuperación se detiene para evitar un bucle sin límite.

No borra perfiles ni cambia permisos. Los parches de instalación son estrictos y se detienen si la biblioteca cambia. Sigue usando la dependencia fijada 1.34.8. Pruebas locales con dobles de cliente; ninguna cuenta de WhatsApp fue conectada ni se enviaron mensajes durante las pruebas.

# V5.2 — lista ligera y activación directa
Sube TODO el contenido de este ZIP a GitHub. Conserva variables, volumen y comando de inicio configurado. Tras desplegar recarga con Ctrl+F5: debe decir DAGIL V5.2.

Escribe *DAGIL activar DENTRO del grupo desde el número vinculado. Activa ese grupo y selecciona ese número como principal. Otros miembros, incluidos administradores, no pueden activarlo así. Si hay dos números vinculados y ambos escriben activar, el último seleccionado será el principal. Después prueba *DAGIL ping y abre el panel → Actualizar grupos para ajustar los switches y guardar.

La lista ahora solo lee identificadores y nombres desde los chats cargados en WhatsApp Web, sin actualizar en red metadatos ni mensajes. Si el navegador entero deja de responder, la lectura puede seguir fallando: no se declara éxito ni se inventan grupos. Los mensajes recientes de grupos permiten descubrirlos aunque falle la lista completa. No se responde en grupos sin activar. Los comandos también leen los participantes cargados localmente para evitar la consulta pesada. WhatsApp sigue validando las operaciones reales de moderación.

Se mantienen los permisos, firma y audio experimental de versiones anteriores. No se ha enviado ningún mensaje real ni conectado a la cuenta del usuario durante las pruebas. Verifica activación y respuesta tras actualizar Railway.

# Corrección V5.1: guardar grupos sin bloqueo
Reemplaza todos los archivos del repositorio con el contenido de este ZIP, incluidas public y scripts. Conserva las variables, el volumen y el comando de arranque de limpieza de bloqueos que configuraste en Railway. No borres las sesiones.

Tras desplegar, recarga con Ctrl+F5. El pie debe decir DAGIL V5.1. Espera a conectado, pulsa Actualizar grupos, activa tu grupo y pulsa Guardar configuración. Debe mostrar Guardado.

El guardado ya no llama a getChatById: comprueba la pertenencia del número mediante la lista de grupos obtenida en el servidor durante los últimos 30 minutos. Los switches y la activación se escriben directamente en el archivo de configuración. No se aceptan grupos arbitrarios ni números que no pertenezcan a la lista observada.

Conserva permisos de V5, administración solo desde el número vinculado principal y stickers con sonido experimentales. No se ha comprobado la cuenta real de WhatsApp ni el despliegue del usuario. Pruebas locales verifican guardado, persistencia y rechazo de un grupo no observado incluso si la consulta de un chat se bloquea.

# DAGIL V5 — Railway

## Actualizar sin borrar las sesiones
1. Descomprime este ZIP. En el repositorio AngelDagil01/STICKERS sube TODO el contenido de la carpeta: archivos de la raíz, public y scripts. No subas el ZIP ni una carpeta contenedora.
2. Confirma el commit. Railway debe desplegar el commit nuevo en STICKERS / production. Conserva el volumen y estas variables:
   - ADMIN_PASSWORD: contraseña privada de al menos 12 caracteres.
   - BOT_NUMBERS: 50235029477,50245502314 (o solo uno de esos números).
   - DATA_DIR: /data. El volumen debe estar montado exactamente en /data.
   - PORT: el puerto configurado por Railway; el servidor lee esa variable.
3. Se utiliza Dockerfile. Si configuraste un comando de inicio personalizado antiguo como node server.mjs, quítalo o cámbialo por node server.js.
4. Espera a que termine el despliegue y recarga la web con Ctrl+F5. El pie debe decir DAGIL V5.
5. Entra con tu contraseña. Las sesiones guardadas se intentan recuperar automáticamente. Si queda en error, pulsa Reiniciar conexión: conserva el perfil, no borra la vinculación.

## Conectar y activar un grupo
- Inicia una conexión y escanea el QR con el teléfono del número seleccionado. También existe Solicitar código cuando WhatsApp lo permita.
- Autenticado no significa listo: espera a que el panel diga CONECTADO.
- La carga tiene un límite de 3 minutos. Si no termina, muestra un error; revisa los Deploy Logs nuevos de Railway. No se simula una conexión exitosa.
- Agrega el número vinculado a tu grupo desde WhatsApp. Al conectar, el panel consulta grupos automáticamente. Puedes pulsar Actualizar grupos para reintentar.
- Selecciona el bot principal, enciende Activar bot en este grupo, ajusta los switches y pulsa Guardar configuración.
- Prueba *DAGIL ping y luego *DAGIL menu desde tu propio WhatsApp vinculado. Se aceptan mayúsculas/minúsculas. No necesitas una cuenta distinta para emitir órdenes.

## Dueño y miembros
Solo la persona que escribe desde la cuenta vinculada elegida como bot principal puede usar:
*DAGIL kick @persona
*DAGIL warn @persona / warns / unwarn
*DAGIL abrir / cerrar / link / todos
*DAGIL bot on/off / principal / welcome on/off / antilink on/off / antispam on/off

No basta con ser administrador del grupo: otros administradores y miembros no pueden ejecutar esas órdenes. Si vinculas dos números, solo responde el principal configurado para ese grupo. Para expulsar o cambiar ajustes de WhatsApp, el número del bot debe ser administrador. No expulsa al bot ni a otros administradores. No hay expulsiones automáticas por advertencias.

Switches por grupo para los miembros:
- Stickers y edición con audio.
- Juegos (incluidas respuestas y letras del ahorcado).
- Enlaces de búsquedas (no son descargas ni búsquedas realizadas por el bot).
- Chistes y humor adulto (sin contenido sexual explícito).
- Monedas virtuales.

Los switches se aplican en el servidor y se guardan en /data/state.json. El dueño mantiene acceso a esas funciones. Menú, información, ping y cancelar siguen disponibles. Enciende/apaga y pulsa Guardar configuración; un aviso indica si hay cambios pendientes. Conserva la configuración de grupos de V4 y añade permisos de miembros habilitados por defecto.

## Qué cambió
- Escucha message_create, de modo que también reconoce comandos de la cuenta vinculada. Distingue el grupo destinatario de los mensajes propios y evita responder a sus propias respuestas firmadas.
- Consulta grupos con límite de 20 segundos por sesión y resultados parciales cuando la otra sesión no responde.
- Las peticiones del panel terminan tras 30 segundos con un error visible. El botón vuelve a estar disponible para reintentar.
- Se muestran progreso de carga, estado WhatsApp y errores de arranque; hay Reiniciar conexión sin eliminar la sesión.
- Se desactiva la caché de versión web y la limitación de temporizadores del navegador en segundo plano para reducir fuentes de bloqueo. Sigue usando whatsapp-web.js 1.34.8; no cambia a una bifurcación desconocida.
- Las respuestas normales se envían como texto para evitar que una subida de imagen bloquee incluso ping. El menú mantiene el avatar.
- Administración reservada al número vinculado y permisos por función para miembros.

## Stickers y audio
- *DAGIL sticker: responde a una imagen o video corto (máximo 10 segundos).
- *DAGIL stickeraudio: responde a un video CON audio; intenta sticker nativo con audio, máximo 25 segundos. EXPERIMENTAL: no se ha comprobado recepción en una cuenta real. Si WhatsApp no lo admite, no promete éxito ni lo sustituye silenciosamente por MP4.
- *DAGIL audiosticker: asistente de video MP4 con música. Envía video, música y *DAGIL fragmento 0 10. No es un sticker nativo. Puedes responder al MP4 con *DAGIL stickeraudio para intentar convertirlo.

Se conservan la firma y el humor de V4. Todas las respuestas de texto incluyen:
SOY ESAU UN BOT IGNORANTE HAHAAHA
BOT CREADO POR DAGIL

## Verificación realizada
17 pruebas automatizadas, incluidas pruebas del manejador con cliente simulado: bloqueo de expulsión para otro administrador, orden del dueño, switches y selección del bot principal. Prueba HTTP de autenticación, estado, grupos y origen externo. Comprobación de sintaxis y del parche experimental de audio. Ninguna prueba envió mensajes reales ni expulsó personas.
No se ha accedido a tu Railway ni conectado una cuenta de WhatsApp desde este entorno. Esta versión corrige bloqueos del programa y añade diagnóstico; no garantiza compatibilidad permanente con WhatsApp Web ni valida el arranque en tu despliegue.

## Diagnóstico
Si sigue fallando, envía el estado del número y los últimos Deploy Logs; oculta QR, códigos y contraseñas. No publiques .env, datos, sesiones ni node_modules en GitHub. Mantén una réplica por volumen de sesiones.
