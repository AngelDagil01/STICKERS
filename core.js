export function parseCommand(text){
 const match=String(text||'').match(/^\*dagil(?:\s+([\s\S]*))?$/i);
 if(!match)return null;
 const [command='menu',...args]=(match[1]||'menu').trim().split(/\s+/);
 return {command:command.toLowerCase(),args};
}
export const signature='SOY ESAU UN BOT IGNORANTE HAHAAHA\nBOT CREADO POR DAGIL';
export function signed(text){
 const clean=String(text??'').split('\n').filter(line=>!['SOY ESAU UN BOT IGNORANTE HAHAAHA','BOT CREADO POR DAGIL'].includes(line.trim())).join('\n').trim();
 return clean+'\n\n'+signature;
}
export const intros=['Aquí está, cabrón 😂','Ahí lo tienes, no jodas 😂','Listo, carajo. Hasta yo pude hacerlo 😂','Toma, que no te lo voy a explicar con dibujitos 😂'];
export function styled(text,random=Math.random){return signed(intros[Math.floor(random()*intros.length)%intros.length]+'\n\n'+text)}
export function chosenBot(group,ready){if(group.primary)return ready.includes(group.primary)?group.primary:null;return ready.slice().sort()[0]||null}
export function configGroup(db,id){return db.groups[id]??={enabled:false,primary:null,welcome:false,antilink:false,antispam:false,warnings:{},limit:3}}
export const menu=`🤖 *DAGIL · MENÚ*\nNo sabía el sabor umami
*DAGIL menu · *DAGIL ping · *DAGIL info

🛡️ *Administración* (admins)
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

Solo responde en los grupos activados desde el panel.
Esta primera versión no incluye IA, descargas, gacha ni stickers con audio.`;
