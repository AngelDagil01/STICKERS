// Experimental format documented by WhiskeySockets/Baileys#2932 (2026-11-24).
// Only explicitly registered sticker hashes are wrapped; ordinary messages are untouched.
import {createHash} from 'node:crypto';
const pending=new Map(),installed=new WeakSet();
export function registerSound(sticker,audio){const key=createHash('sha256').update(sticker).digest('base64');if(pending.size>=20)throw Error('Demasiados stickers en proceso');pending.set(key,{audio,until:Date.now()+90000});return ()=>pending.delete(key)}
function variable(n){const out=[];do{out.push((n&127)|(n>127?128:0));n=Math.floor(n/128)}while(n);return Buffer.from(out)}
export function bytesField(field,bytes){return Buffer.concat([variable(field*8+2),variable(bytes.length),bytes])}
export function installSoundEncoder(proto){if(installed.has(proto.Message))return;installed.add(proto.Message);const original=proto.Message.encode;
 proto.Message.encode=function(message,writer){const key=message.stickerMessage?.fileSha256?Buffer.from(message.stickerMessage.fileSha256).toString('base64'):'';const item=pending.get(key);if(!item||item.until<Date.now())return original.call(this,message,writer);
 const audio=proto.Message.AudioMessage.encode(item.audio).finish();const sticker=Buffer.concat([proto.Message.StickerMessage.encode(message.stickerMessage).finish(),variable(24*8),variable(0),bytesField(26,audio)]);
 const normal={...message};delete normal.stickerMessage;const w=original.call(this,normal,writer);const inner=bytesField(1,bytesField(26,sticker));w.uint32(134*8+2).bytes(inner);return w;
 };
}
