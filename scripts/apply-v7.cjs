const fs=require('node:fs');const path=require('node:path');const root=path.resolve(__dirname,'..');
function patch(file,changes){const p=path.join(root,file);let text=fs.readFileSync(p,'utf8');if(text.includes('/* DAGIL_V7_PATCH */'))return;for(const [label,from,to]of changes){let pos=text.indexOf(from);if(pos<0||text.indexOf(from,pos+from.length)>=0)throw Error(`${file}: ancla ${label} no coincide exactamente con V6. No se instala sobre una versión diferente.`);text=text.slice(0,pos)+to+text.slice(pos+from.length)}fs.writeFileSync(p,'/* DAGIL_V7_PATCH */\n'+text)}
const docs={ilovepdf:'Herramientas PDF',imgpdf:'Imágenes a PDF',wordpdf:'Word a PDF',pdfword:'PDF a Word',unirpdf:'Unir PDFs',dividirpdf:'Extraer páginas PDF',comprimirpdf:'Comprimir PDF',rotarpdf:'Rotar PDF',pdfimg:'PDF a imágenes'};
patch('commands.js',[
 ['registry','export const aliases=',`commands.push(...${JSON.stringify(Object.entries(docs).map(([id,label])=>({id,label,groupOnly:false})))});\nexport const aliases=`],
 ['aliases','bal:"balance"','bal:"balance",iloveped:"ilovepdf",imagenpdf:"imgpdf",imagenesapdf:"imgpdf",jpgpdf:"imgpdf",wordapdf:"wordpdf",pdfaword:"pdfword",pdfajpg:"pdfimg",mergepdf:"unirpdf"']
]);
patch('core.js',[
 ['voice',"'Toma, que no te lo voy a explicar con dibujitos 😂'", "'Toma, que no te lo voy a explicar con dibujitos 😂','Qué pendejada de día, pero aquí estamos 😂','Aquí va la respuesta, cerote 😂','Modo erudito activado 📚😂','Maldito teclado, hoy sí trabaja 😂','Qué comando tan anormal 😂','Hasta este bot estúpido y pendejo pudo hacerlo 😂','Listo, maje, sin tanta novela 😂','Puta, qué dramático 😂','DAGIL al rescate, no hagas un hueco en la pantalla 😂','Ahí está, animal de la tecnología 😂','Dejá de hacerte bolas, vos 😂','Misión cumplida, desgraciado 😂','Este bot maje y baboso sí trabaja 😂','Ni el teclado de mierda me detiene 😂','Modo payaso ignorante activado 😂','Qué pijazo de trabajo, puta madre 😂','Este bot bruto y menso salió erudito 😂','Alv, hasta este inútil lo logró 😂','Qué chafa sería rendirme, cerote 😂'"],
 ['permissions',"if(['buscar','imagen','musica','video','buscarayuda'].includes(q))return 'search';",`if(${JSON.stringify(Object.keys(docs))}.includes(q))return 'search';\n if(['buscar','imagen','musica','video','buscarayuda'].includes(q))return 'search';`]
]);
patch('server.js',[
 ['import',"import {interactiveMenu,musicCommand} from './interactive.js';","import {interactiveMenu,musicCommand} from './interactive.js';\nimport {documentCommand} from './documents-v7.js';"],
 ['version',"version:'6.0.0'","version:'7.0.0'"],
 ['music/video',"if(q==='musica')return musicCommand({args,key:sessionKey,reply,choices:(title,rows)=>c.sendChoices?c.sendChoices(groupId,title,rows):reply(title+'\\n'+rows.map(r=>r.id).join('\\n')),send:file=>c.sendMessage(groupId,MessageMedia.fromFilePath(file))});",`if(q==='musica'||q==='video')return musicCommand({kind:q,args,key:sessionKey,reply,choices:(title,rows)=>c.sendChoices?c.sendChoices(groupId,title,rows):null,send:(file,mime)=>c.sendMessage(groupId,new MessageMedia(mime,fs.readFileSync(file).toString('base64'),path.basename(file)),{sendMediaAsDocument:false,sendAudioAsVoice:false})});\nif(await documentCommand({q,args,msg,key:sessionKey,reply,allowed:id=>commandAllowed(g,id,isOwner),choices:(title,rows)=>c.sendChoices?c.sendChoices(groupId,title,rows):null,send:(file,mime)=>c.sendMessage(groupId,new MessageMedia(mime,fs.readFileSync(file).toString('base64'),path.basename(file)),{sendMediaAsDocument:true})}))return;`],
 ['menu choices',"if(q==='menu')return interactiveMenu({args,g,isOwner,isGroup,reply,choices:(title,rows)=>c.sendChoices?c.sendChoices(groupId,title,rows):reply(title+'\\n'+rows.map(r=>r.id).join('\\n'))});","if(q==='menu')return interactiveMenu({args,g,isOwner,isGroup,reply,choices:(title,rows)=>c.sendChoices?c.sendChoices(groupId,title,rows):null});"],
 ['sound engine',"if(['stickeraudio','stikeraudio','sa'].includes(q))return handleSoundSticker({msg,reply,sendSticker:async result=>{","if(['stickeraudio','stikeraudio','sa'].includes(q))return handleSoundSticker({msg,reply,sendSticker:async result=>{\nif(engine!=='baileys')throw Error('El sticker sonoro requiere motor Baileys');"]
]);
patch('sound-sticker.js',[
 ['audio stream',"'-vn','-c:a','libopus'","'-vn','-map','0:a:0','-c:a','libopus'"],
 ['video stream',"'-an','-vf',vf+',fps='+fps","'-an','-map','0:v:0','-vf',vf+',fps='+fps"],
 ['attachment priority','const source=msg.hasQuotedMsg?await msg.getQuotedMessage():msg;','const source=msg.hasMedia?msg:msg.hasQuotedMsg?await msg.getQuotedMessage():msg;'],
 ['help','Responde a un video con sonido usando *DAGIL stickeraudio, carajo 😂. Máximo 25 segundos de salida.','Adjunta un video con sonido y escribe *DAGIL stickeraudio en su descripción, o responde al video con ese comando. Máximo 25 segundos de salida.'],
 ['mime',"if(!media?.mimetype?.startsWith('video/'))throw Error('Necesito un video con sonido, cabrón 😂.');","if(!media?.data||(!media.mimetype?.startsWith('video/')&&!/\\.(mp4|mov|mkv|webm|3gp)$/i.test(media.filename||'')))throw Error('Necesito un video con sonido, cerote 😂.');"]
]);
patch('sender.js',[
 ['media preface',"await withTimeout(original(to,avatar,{caption:styled('Aquí está tu archivo.')}),20000,'No se pudo enviar el retrato');","try{await withTimeout(original(to,avatar,{caption:styled('Aquí está tu archivo.')}),10000,'No se pudo enviar el retrato')}catch(e){onError(e.message)}"],
]);
patch('baileys.js',[
 ['flow',"let flow;try{flow=JSON.parse(m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson||'{}').id}catch{}","let flow;try{const p=JSON.parse(m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson||'{}');flow=p.id||p.selected_row_id||p.selectedRowId||p.button_id||p.selected_id}catch{}"],
 ['seconds',"ptt:false,seconds:audio.duration","ptt:false,seconds:Math.max(1,Math.ceil(audio.duration))"],
 ['mime',"'.mp3':'audio/mpeg'","'.mp3':'audio/mpeg','.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.zip':'application/zip'"],
 ['native flow',"buttons:[{name:'single_select',buttonParamsJson:JSON.stringify({title:'Elegir opción',sections:[{title:'DAGIL',rows:rows.map(r=>({id:r.id,title:r.title.slice(0,80),description:r.description||r.id}))}]})}]", "buttons:[{name:'single_select',buttonParamsJson:JSON.stringify({title:'Elegir opción',sections:[{title:'DAGIL',rows:rows.slice(0,10).map(r=>({id:r.id,title:r.title.slice(0,80),description:r.description||r.id}))}]})}]"],
 ['button relay',"await sock.relayMessage(jid,msg.message,{messageId:msg.key.id});return msg;","await sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:[{tag:'biz',attrs:{},content:[{tag:'interactive',attrs:{type:'native_flow',v:'1'},content:[{tag:'native_flow',attrs:{v:'9',name:'mixed'}}]}]},...(!jid.endsWith('@g.us')?[{tag:'bot',attrs:{biz_bot:'1'}}]:[])]});return msg;"]
]);
console.log('DAGIL V7.1: actualización aplicada. Se conserva la sesión y el panel V6.');
