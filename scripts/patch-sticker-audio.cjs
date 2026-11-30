/* Experimental adaptation of wwebjs PR #201995 (Eutalix, 2026-11-25).
 * Source: https://github.com/wwebjs/whatsapp-web.js/pull/201995
 * Derived library remains MIT licensed; see node_modules/whatsapp-web.js/LICENSE.
 * Anchors are deliberately strict: fail installation rather than silently omit audio.
 */
const fs=require('node:fs'),path=require('node:path');
const root=path.dirname(require.resolve('whatsapp-web.js/package.json'));
const marker='DAGIL_STICKER_AUDIO_V1';
function replaceOnce(s,a,b){if(s.split(a).length!==2)throw Error('No se pudo aplicar parche de stickerAudio: cambió la biblioteca');return s.replace(a,b)}
let file=path.join(root,'src/Client.js'),s=fs.readFileSync(file,'utf8');
if(!s.includes(marker)){
 s=replaceOnce(s,'        if (options.mentions) {',`        // ${marker}
        if (options.stickerAudio) {
            const { data, mimetype, duration } = options.stickerAudio;
            if (isChannel || isStatus || !options.sendMediaAsSticker) throw new Error('stickerAudio solo admite stickers en chats');
            if (typeof data !== 'string' || !data || data.length > 3000000) throw new Error('Audio inválido o demasiado grande');
            if (typeof mimetype !== 'string' || !mimetype.startsWith('audio/')) throw new Error('El adjunto debe ser audio');
            if (!Number.isFinite(duration) || duration <= 0 || duration > 25) throw new Error('Duración de audio: máximo 25 segundos');
        }
        if (options.mentions) {`);
 s=replaceOnce(s,'            sendMediaAsSticker: options.sendMediaAsSticker,','            sendMediaAsSticker: options.sendMediaAsSticker,\n            stickerAudio: options.stickerAudio,');fs.writeFileSync(file,s);
}
file=path.join(root,'src/util/Injected/Utils.js');s=fs.readFileSync(file,'utf8');
if(!s.includes(marker)){
 const anchor='        const [msgPromise, sendMsgResultPromise] = window';
 s=replaceOnce(s,anchor,`        // ${marker}
        if (options.stickerAudio) {
            const { data, mimetype, duration } = options.stickerAudio;
            const audioMediaInfo = await window.WWebJS.processMediaData(
                { data, mimetype, filename: 'sticker_audio.ogg' },
                { forceVoice: false }
            );
            if (!audioMediaInfo.directPath || !audioMediaInfo.mediaKey) throw new Error('No se pudo subir el audio del sticker');
            message.stickerAudio = {
                directPath: audioMediaInfo.directPath,
                deprecatedMms3Url: audioMediaInfo.deprecatedMms3Url || audioMediaInfo.clientUrl,
                mediaKey: audioMediaInfo.mediaKey,
                mediaKeyTimestamp: audioMediaInfo.mediaKeyTimestamp,
                filehash: audioMediaInfo.filehash,
                encFilehash: audioMediaInfo.encFilehash,
                size: audioMediaInfo.size,
                mimetype,
                duration
            };
        }
`+anchor);fs.writeFileSync(file,s);
}
console.log('Parche experimental de stickerAudio instalado. Requiere prueba real de recepción.');
