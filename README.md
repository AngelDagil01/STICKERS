# Sticker Studio V12 (prueba privada)
Sube todos los archivos a GitHub y conserva PORT=8765 y STUDIO_ACCESS_KEY (clave larga, rotar si fue expuesta). No subas credenciales Firebase. La pestaña externa admite clics, desplazamiento y texto en la sesión del propio visitante; bloquea interacción durante el envío. El progreso es ponderado por etapas y fotogramas, no porcentaje de bytes; 100% solo con ACK. La vista integrada no abre chats automáticamente: evita interferir con el envío. Abre manualmente el chat en la pestaña externa para verificar. El envío conserva el identificador seleccionado y no reintenta automáticamente. Integración no oficial sin prueba de WhatsApp real. No abrir al público sin auditoría de seguridad.

V13: captura de video mediante canvas; no se elimina la sesión por errores de conversión. Un reinicio de Railway todavía pierde las sesiones en memoria.

V14: vinculación móvil por número, vista del código, acceso a la app y comprobación al regresar. El código solo se muestra como texto si WhatsApp expone data-link-code; de lo contrario se conserva la captura. No se modifica el conversor ni el envío de V13. Requiere prueba real en Android/iOS.

V16: vinculación por número mediante activación DOM del control visible, sin depender de su posición en el viewport. Envío y conversión sin cambios. Prueba real pendiente.

V17: vinculación manual en visor interactivo integrado. El botón por número ya no ejecuta /api/pair. Selecciona país, escribe número mediante el control de texto y pulsa Next en la captura. El código se muestra en la sesión real; prueba móvil pendiente. Mantener acceso privado.

V18: vinculación manual interactiva. El endpoint automático antiguo se desactiva. Confirmar versión V18 en la cabecera; recargar sin caché. Pulsar Log in with phone number, elegir país, tocar campo telefónico, insertar texto y pulsar Next. No se ha probado con cuenta real.

V19: arrastre, zoom 25–500%, gesto de dos dedos, posición X/Y y restablecer. Foto + audio usa PNG de la composición y WAV recortado (no clip de video); servidor codifica WEBP fijo y Ogg/Opus. El envío de video y wa-sender.js/codec.js permanecen sin cambios de comportamiento. Las fotos sonoras no se agregan aún a Mis stickers. Vinculación por número: introduce tu número y pulsa Continuar con mi número; si WhatsApp muestra campo nacional, elige país y número manualmente en el visor y pulsa Next. No se genera ningún código artificial. Se requiere autorización en la app. Prueba real pendiente. Mantener acceso privado.

V20: selector de sonido sin filtro de extensiones. Decodificación local de audio y video (si el navegador admite el códec), normalización a WAV, forma de onda y recorte. Límite de 100 MB y 10 minutos por fuente. La imagen del video elegido como sonido no sustituye el sticker. Envío y vinculación sin cambios funcionales.
