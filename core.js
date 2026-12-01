import {canonical,isChatId,commands} from './commands.js';
export function parseCommand(text){
 const match=String(text||'').replace(/[\u200b-\u200f\ufeff]/g,'').trim().match(/^\*dagil(?:\s+([\s\S]*))?$/i);
 if(!match)return null;
 const [command='menu',...args]=(match[1]||'menu').trim().split(/\s+/);
 return {command:canonical(command.toLowerCase()),args};
}
export const signature='SOY ESAU UN BOT IGNORANTE HAHAAHA\nBOT CREADO POR DAGIL';
export function signed(text){
 const clean=String(text??'').split('\n').filter(line=>!['SOY ESAU UN BOT IGNORANTE HAHAAHA','BOT CREADO POR DAGIL'].includes(line.trim())).join('\n').trim();
 return clean+'\n\n'+signature;
}
export const intros=['Aquí está, cabrón 😂','Ahí lo tienes, no jodas 😂','Listo, carajo. Hasta yo pude hacerlo 😂','Toma, que no te lo voy a explicar con dibujitos 😂'];
export function styled(text,random=Math.random){return signed(intros[Math.floor(random()*intros.length)%intros.length]+'\n\n'+text)}
export function chosenBot(group,ready){if(group.primary)return ready.includes(group.primary)?group.primary:null;return ready.slice().sort()[0]||null}
export const memberDefaults={stickers:true,games:true,search:true,humor:true,coins:true};
export function configGroup(db,id){const g=db.groups[id]??={enabled:false,primary:null,welcome:false,antilink:false,antispam:false,warnings:{},limit:3};g.permissions={...memberDefaults,...g.permissions};g.commands??={};return g}
export function commandPermission(q){
 if(['activar','bot','principal','welcome','antilink','antispam','warn','warns','unwarn','kick','abrir','cerrar','link','todos'].includes(q))return 'owner';
 if(['s','sticker','toimg','stickeraudio','stikeraudio','sa','audiosticker','fragmento'].includes(q))return 'stickers';
 if(['juegos','trivia','adivinanza','respuesta','ahorcado','letra','dado','moneda','8ball','ppt'].includes(q))return 'games';
 if(['buscar','imagen','musica','video','buscarayuda'].includes(q))return 'search';
 if(['chiste','nsfw'].includes(q))return 'humor';
 if(['daily','balance','bal','top'].includes(q))return 'coins';
 return null;
}
export function commandAllowed(g,q,isOwner){q=canonical(q);if(g.commands?.[q]===false)return false;const permission=commandPermission(q);return isOwner|| (permission!=='owner'&&(!permission||({...memberDefaults,...g.permissions})[permission]!==false))}
export function acceptMessage(msg){return isChatId(msg.fromMe?msg.to:msg.from)&&Number.isFinite(Number(msg.timestamp))&&Date.now()/1000-msg.timestamp<=120&&(!msg.fromMe||!!parseCommand(msg.body)||(!!msg.hasMedia&&!String(msg.body||'').includes('BOT CREADO POR DAGIL')&&msg.type!=='sticker'))}

export const menu=`🤖 *DAGIL · MENÚ*\nNo sabía el sabor umami
*DAGIL menu · *DAGIL ping · *DAGIL info

🛡️ *Administración* (solo el número vinculado)
*DAGIL bot on/off · *DAGIL principal · *DAGIL welcome on/off
*DAGIL antilink on/off · *DAGIL antispam on/off
*DAGIL warn @persona · *DAGIL warns @persona · *DAGIL unwarn @persona
*DAGIL kick @persona · *DAGIL abrir · *DAGIL cerrar · *DAGIL link
*DAGIL todos mensaje (máximo una vez cada 5 minutos)

🎮 *Más funciones*\n*DAGIL juegos · *DAGIL trivia · *DAGIL ahorcado\n*DAGIL adivinanza · *DAGIL chiste · *DAGIL buscar texto\n*DAGIL imagen texto · *DAGIL musica texto · *DAGIL video texto\n*DAGIL audiosticker (video con música; no sticker nativo)\n\n🎲 *Diversión*
*DAGIL dado · *DAGIL moneda · *DAGIL 8ball pregunta
*DAGIL ppt piedra/papel/tijera

🖼️ *Stickers*\n*DAGIL stickeraudio → responde a un video con sonido; experimental, máximo 25 s
*DAGIL sticker respondiendo a una imagen o video corto
*DAGIL toimg respondiendo a un sticker

💰 *Monedas virtuales*
*DAGIL daily · *DAGIL balance · *DAGIL top

Activa el grupo desde el panel o escribiendo *DAGIL activar desde el número vinculado.
Los permisos de miembros se controlan con switches por grupo. Sticker con audio: experimental, máximo 25 segundos.`;

export function chatMenu(g){return "🤖 DAGIL · No sabía el sabor umami\n"+commands.filter(c=>g.commands?.[c.id]!==false&&(!c.groupOnly||g.isGroup!==false)).map(c=>"*DAGIL "+c.id+" · "+c.label).join("\n")}
