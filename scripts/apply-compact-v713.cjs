const fs=require('node:fs');
function patch(file,fn){const s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_V713 */'))return;fs.writeFileSync(file,fn(s)+'\n/* DAGIL_V713 */\n')}
function rep(s,a,b){if(!s.includes(a))throw Error('Ancla ausente V7.13: '+a);return s.replace(a,b)}
patch('server.js',s=>{
 s=rep(s,"version:'7.12.0'","version:'7.13.0'");
 s=rep(s,"if(q==='musica'||q==='video')return musicCommand({kind:q,args,key:sessionKey,reply,choices:","if(q==='musica'||q==='video')return musicCommand({kind:q,args,key:sessionKey,reply:t=>c.sendMessage(groupId,t,{quotedMessageId:msg.id._serialized,dagilCompact:true}),choices:");
 return rep(s,'{sendMediaAsDocument:false,sendAudioAsVoice:false})});','{sendMediaAsDocument:false,sendAudioAsVoice:false,dagilCompact:true})});');
});
patch('sender.js',s=>rep(s,"options={sendSeen:false,...options};const brand=identity(to)||{}", "options={sendSeen:false,...options};const compact=options.dagilCompact;delete options.dagilCompact;if(compact)return withTimeout(original(to,content,options),60000,'WhatsApp no respondió');const brand=identity(to)||{}"));
console.log('V7.13: multimedia breve, sin retrato repetido, y paginación.');
