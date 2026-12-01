const fs=require('node:fs');function patch(file,fn){let s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_V714 */'))return;fs.writeFileSync(file,fn(s)+'\n/* DAGIL_V714 */\n')}function rep(s,a,b){if(!s.includes(a))throw Error('Ancla V7.14 ausente: '+a);return s.replace(a,b)}
patch('core.js',s=>{
 s=rep(s,"return {command:canonical(command.toLowerCase()),args};",`const q=canonical(command.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,''));
 const lower=v=>String(v).toLowerCase();
 if(q==='menu'||['bot','welcome','antilink','antispam','ppt','letra'].includes(q))for(let i=0;i<args.length;i++)args[i]=lower(args[i]);
 if(['musica','video'].includes(q)&&['elegir','pagina'].includes(lower(args[0])))args[0]=lower(args[0]);
 return {command:q,args};`);
 return rep(s,'export const intros=[',"export const intros=['¡Qué desmadre, cerote! 😂','Este bot de mierda sigue trabajando 😂','Puta madre, qué pijazo de trabajo 😂','Hasta este pendejo de bot lo logró 😂','Alv, este bot maje no se rinde 😂','Qué chingadera 😂',");
});
patch('server.js',s=>{
 s="import {imageCommand} from './sources-v714.js';\nimport {pendingKey,awaiting,beginPending,takePending,cancelPending,canPrompt} from './pending-v714.js';\n"+s;
 s=rep(s,"version:'7.13.0'","version:'7.14.0'");
 s=rep(s,"async function handle(c,n,msg){if(!acceptMessage(msg))return;const rawId=msg.fromMe?msg.to:msg.from;const groupId=db.chatAliases?.[n+':'+rawId]||rawId;",`async function handle(c,n,msg){const rawId=msg.fromMe?msg.to:msg.from;const groupId=db.chatAliases?.[n+':'+rawId]||rawId;const inputKey=pendingKey(n,groupId,msg.fromMe?c.info?.wid?._serialized:(msg.author||groupId));
 if(!acceptMessage(msg)&&!(msg.fromMe&&isChatId(rawId)&&awaiting(inputKey)&&Number.isFinite(Number(msg.timestamp))&&Math.abs(Date.now()/1000-msg.timestamp)<=120))return;`);
 s=rep(s,'const cmd=parseCommand(text);\nif(!cmd)',`let cmd=parseCommand(text);const continued=!cmd?takePending(inputKey,msg):null;if(continued)cmd=continued;
 if(cmd?.command==='cancelar'&&awaiting(inputKey)){cancelPending(inputKey);return quickReply('Búsqueda cancelada.')}
 if(cmd&&!continued)cancelPending(inputKey);
if(!cmd)`);
 s=rep(s,'if(Date.now()-(cooldown.get(k)||0)<1000)', 'if(!continued&&Date.now()-(cooldown.get(k)||0)<1000)');
 s=rep(s,"const reply=t=>c.sendMessage(groupId,t,{quotedMessageId:msg.id._serialized});const admin=",`const reply=t=>c.sendMessage(groupId,t,{quotedMessageId:msg.id._serialized});
 if(canPrompt(q,msg,args)){const prompt=beginPending(inputKey,q);if(prompt){cancelPending(inputKey);const sent=await c.sendMessage(groupId,prompt,{quotedMessageId:msg.id._serialized,dagilCompact:true});beginPending(inputKey,q);return sent}}
 if(q==='imagen')return imageCommand({args,reply:t=>c.sendMessage(groupId,t,{dagilCompact:true}),send:(file,mime,caption)=>c.sendMessage(groupId,new MessageMedia(mime,fs.readFileSync(file).toString('base64'),path.basename(file)),{caption,dagilCompact:true})});
 const admin=`);
 s=rep(s,"const current=()=>clients.get(n)===c;installSender(c,n);clients.set(n,c);log(n,'iniciando (Baileys, sin navegador)');","const current=()=>clients.get(n)===c;installSender(c,n);clients.set(n,c);c.acceptPending=msg=>{const raw=msg.fromMe?msg.to:msg.from;const id=db.chatAliases?.[n+':'+raw]||raw;return !!awaiting(pendingKey(n,id,msg.fromMe?c.info?.wid?._serialized:(msg.author||id)))};log(n,'iniciando (Baileys, sin navegador)');");
 s=rep(s,"if(['s','sticker','toimg'].includes(q)){const source=msg.hasQuotedMsg?await msg.getQuotedMessage():msg;","if(['s','sticker','toimg'].includes(q)){const source=msg.hasMedia?msg:msg.hasQuotedMsg?await msg.getQuotedMessage():msg;");
 return s;
});
patch('baileys.js',s=>rep(s,"if(type==='append'&&(!/^\\*dagil(?:\\*|\\s|$)/i.test(contentOf(raw.message).body.trim())||Math.abs(Date.now()/1000-num(raw.messageTimestamp))>30))continue;", "if(type==='append'&&(Math.abs(Date.now()/1000-num(raw.messageTimestamp))>30||(!/^\\*dagil(?:\\*|\\s|$)/i.test(contentOf(raw.message).body.trim())&&!this.acceptPending?.(buildMessage(this,raw)))))continue;"));
console.log('V7.14: búsqueda guiada, fuentes alternativas y comandos sin distinción de mayúsculas.');
