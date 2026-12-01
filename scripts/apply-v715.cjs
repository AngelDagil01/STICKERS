const fs=require('node:fs');function patch(file,fn){let s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_V715 */'))return;fs.writeFileSync(file,fn(s)+'\n/* DAGIL_V715 */\n')}
function rep(s,a,b){if(!s.includes(a))throw Error('V7.15 ancla ausente: '+a);return s.replace(a,b)}
patch('core.js',s=>{s="import {nextHumor} from './humor-v715.js';\n"+s;return rep(s,"intros[Math.floor(random()*intros.length)%intros.length]","(random===Math.random?nextHumor():intros[Math.floor(random()*intros.length)%intros.length])")});
patch('extras.js',s=>{
 s=rep(s,'export async function extra({q,args,msg,key,reply,sendMedia,ffmpeg=',`async function showTrivia(g,reply,choices,prefix=''){const rows=g.options.split('\\n').map((title,i)=>({title,id:'*DAGIL respuesta '+['A','B','C'][i]}));let sent;try{sent=await choices?.(prefix+g.question,rows)}catch{}return sent||reply(prefix+g.question+'\\n'+g.options+'\\nResponde: *DAGIL respuesta A/B/C')}
export async function extra({q,args,msg,key,reply,choices,sendMedia,ffmpeg=`);
 s=rep(s,"games.set(key,{type:'trivia',answer:x[2],until:Date.now()+ttl});return reply(x[0]+'\\n'+x[1]+'\\nResponde: *DAGIL respuesta A/B/C')","const g={type:'trivia',question:x[0],options:x[1],answer:x[2],until:Date.now()+ttl};games.set(key,g);return showTrivia(g,reply,choices)");
 s=rep(s,"games.set(key,{type:'riddle',answer:x[1],until:Date.now()+ttl});","games.set(key,{type:'riddle',question:x[0],answer:x[1],until:Date.now()+ttl});");
 s=rep(s,"games.delete(key);return reply(a===g.answer?'¡Correcto, cabrón! 😂':'Fallaste, no jodas 😂. La respuesta era: '+g.answer)","if(a===g.answer){games.delete(key);return reply('✅ ¡Correcto! Partida finalizada.')}g.until=Date.now()+ttl;return g.type==='trivia'?showTrivia(g,reply,choices,'❌ Incorrecto, prueba otra vez.\\n'):reply('❌ Incorrecto. Intenta otra vez.\\n'+g.question+'\\n*DAGIL respuesta texto')");
 s=rep(s,"if(!msg.hasMedia){await reply('Adjunta el archivo que te pedí o usa *DAGIL cancelar.');return true}","if(!msg.hasMedia)return false;");
 return s;
});
patch('server.js',s=>{
 s=rep(s,"version:'7.14.0'","version:'7.16.0'");
 s=rep(s,"import {documentCommand} from './documents-v7.js';","import {documentCommand,activeDocument} from './documents-v7.js';");
 s=rep(s,"import {interactiveMenu,musicCommand} from './interactive.js';","import {interactiveMenu,musicCommand,selections} from './interactive.js';");
 s=rep(s,"const continued=!cmd?takePending(inputKey,msg):null;", "const batchKind=activeDocument(sessionKey);const continued=!cmd?(batchKind&&msg.hasMedia&&commandAllowed(g,batchKind,isOwner)?{command:batchKind,args:['agregar']}:takePending(inputKey,msg)):null;");
 s=rep(s,"if(cmd?.command==='cancelar'&&awaiting(inputKey)){cancelPending(inputKey);return quickReply('Búsqueda cancelada.')}","if(cmd?.command==='cancelar'){cancelPending(inputKey);selections.delete(sessionKey+':musica');selections.delete(sessionKey+':video');}");
 s=rep(s,"return !!awaiting(pendingKey(n,id,msg.fromMe?c.info?.wid?._serialized:(msg.author||id)))", "const who=msg.fromMe?c.info?.wid?._serialized:(msg.author||id);return !!awaiting(pendingKey(n,id,who))||!!(msg.hasMedia&&activeDocument(id+':'+who))");
 s=rep(s,"if(!continued&&Date.now()-(cooldown.get(k)||0)<1000)","if(!continued&&!batchKind&&Date.now()-(cooldown.get(k)||0)<1000)");
 s=rep(s,"if(['stickeraudio','stikeraudio','sa'].includes(q))return handleSoundSticker({msg,reply,sendSticker:async result=>{","if(['stickeraudio','stikeraudio','sa'].includes(q))return handleSoundSticker({msg,reply:t=>c.sendMessage(groupId,t,{dagilCompact:true}),sendSticker:async result=>{");
 s=rep(s,"if(await extra({q,args,msg,key:sessionKey,reply,sendMedia:","if(await extra({q,args,msg,key:sessionKey,reply,choices:(title,rows)=>c.sendChoices?c.sendChoices(groupId,title,rows):null,sendMedia:");
 // Keep the compact response mode for document batches and final replies, not for all commands.
 s=rep(s,"if(await documentCommand({q,args,msg,key:sessionKey,reply,allowed:","if(await documentCommand({q,args,msg,key:sessionKey,reply:t=>c.sendMessage(groupId,t,{dagilCompact:true}),allowed:");
 s=rep(s,"{sendMediaAsDocument:true})}))return;","{sendMediaAsDocument:true,dagilCompact:true})}))return;");
 return s;
});
patch('sound-sticker.js',s=>{s=rep(s,"await reply('Preparando sticker con audio EXPERIMENTAL. Si supera 25 segundos, recorto el inicio a 25.');","await reply('⏳ Preparando sticker con audio…');");return rep(s,"await reply('Solicitud de envío aceptada'+(result.trimmed?' · Recortado a 25 segundos.':'.')+' Revisa si aparece la bocinita y reproduce audio: la compatibilidad del receptor aún debe comprobarse.');","await reply('✅ Proceso finalizado.'+(result.trimmed?' Recortado a 25 segundos.':'')+' Audio experimental: comprueba la reproducción.');")});
console.log('V7.15: humor rotativo, reintentos de trivia, lotes PDF y cierre de operaciones.');
