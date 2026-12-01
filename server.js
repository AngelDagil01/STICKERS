import {checkBrowser,retryAllowed} from './supervision.js';
import {pathToFileURL} from 'node:url';
import {withTimeout,collectGroups,readGroupSnapshot} from './connection.js';
import {handleSoundSticker} from './sound-sticker.js';
import {extra,incomingMedia,wrongCommand} from './extras.js';
import express from 'express';import QRCode from 'qrcode';import ww from 'whatsapp-web.js';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {parseCommand,chosenBot,configGroup,menu,styled,commandAllowed,acceptMessage} from './core.js';
const {Client,LocalAuth,MessageMedia}=ww;const password=process.env.ADMIN_PASSWORD;if(!password||password.length<12){console.error('Configura ADMIN_PASSWORD con al menos 12 caracteres.');process.exit(1)}
const numbers=(process.env.BOT_NUMBERS||'50235029477,50245502314').split(',').map(n=>n.replace(/\D/g,'')).filter(Boolean);if(numbers.length>2||numbers.some(n=>!/^\d{10,15}$/.test(n)))throw Error('BOT_NUMBERS inválido');
const dataDir=process.env.DATA_DIR||'./data';fs.mkdirSync(dataDir,{recursive:true});let db={groups:{},coins:{},daily:{}};const file=path.join(dataDir,'state.json');if(fs.existsSync(file))db=JSON.parse(fs.readFileSync(file,'utf8'));function save(){const temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify(db));fs.renameSync(temp,file)}
const avatar=MessageMedia.fromFilePath(path.resolve('public/avatar.png'));
function installSender(c){
 const original=c.sendMessage.bind(c);
 c.sendMessage=async(to,content,options={})=>{
  if(typeof content==='string'){
   const caption=styled(content);
   if(options.sendAvatar!==true)return original(to,caption,options);
   try { if(caption.length<=900)return await original(to,avatar,{...options,caption}); }
   catch { return original(to,caption,options); }
   await original(to,avatar);
   return original(to,caption,options);
  }
  if(options.caption)return original(to,content,{...options,caption:styled(options.caption)});
  const result=await original(to,content,options);
  await c.sendMessage(to,'Aquí está tu archivo.');
  return result;
 };
}
const clients=new Map(),states=new Map(numbers.map(n=>[n,{status:'detenido',qr:null,code:null,error:null}])),sessions=new Map(),loginAttempts=new Map(),cooldown=new Map(),spam=new Map(),broadcast=new Map(),processed=new Map();const app=express();app.disable('x-powered-by');app.set('trust proxy',1);app.use(express.json({limit:'8kb'}));app.use((req,res,next)=>{res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'"});next()});
app.get('/health',(req,res)=>res.json({ok:true}));app.use(express.static('public'));
app.post('/api/login',(req,res)=>{let ip=req.ip,now=Date.now(),rate=loginAttempts.get(ip);if(!rate||rate.until<now)rate={n:0,until:now+900000};rate.n++;loginAttempts.set(ip,rate);if(rate.n>8)return res.status(429).json({error:'Espera 15 minutos antes de volver a intentar.'});const input=Buffer.from(String(req.body.password||'')),expected=Buffer.from(password);if(input.length!==expected.length||!crypto.timingSafeEqual(input,expected))return res.status(401).json({error:'Contraseña incorrecta'});const token=crypto.randomBytes(32).toString('hex');sessions.set(token,now+8*3600000);res.cookie('panel',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',maxAge:8*3600000});res.json({ok:true})});
app.use('/api',(req,res,next)=>{if(req.method!=='GET'&&req.headers.origin){const origin=new URL(req.headers.origin);if(origin.host!==req.get('host'))return res.status(403).json({error:'Origen no permitido'})}const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('panel='))?.slice(6);if(!token||!sessions.has(token)||sessions.get(token)<Date.now())return res.status(401).json({error:'Inicia sesión en el panel'});req.panelToken=token;next()});
app.post('/api/logout',(req,res)=>{sessions.delete(req.panelToken);res.clearCookie('panel');res.json({ok:true})});app.get('/api/status',(req,res)=>res.json({numbers:numbers.map(number=>({number,...states.get(number)})),name:'DAGIL',version:'5.3.0'}));
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
app.post('/api/start',asyncRoute(async(req,res)=>{let n=String(req.body.number);if(!numbers.includes(n))return res.status(400).json({error:'Número no configurado'});if(clients.has(n))return res.status(409).json({error:'La sesión ya está iniciando o activa. Revisa su estado.'});start(n);res.json({ok:true})}));
app.post('/api/code',asyncRoute(async(req,res)=>{const n=String(req.body.number),c=clients.get(n),s=states.get(n);if(!c||!s?.qr)throw Error('Primero inicia la conexión y espera a que aparezca el QR');if(s.status==='conectado')throw Error('Ya está vinculado');s.code=await withTimeout(c.requestPairingCode(n,true),20000,'WhatsApp no respondió al código. Prueba el QR.');res.json({code:s.code})}));
app.post('/api/stop',asyncRoute(async(req,res)=>{const n=String(req.body.number);if(!numbers.includes(n))throw Error('Número inválido');await stop(n);res.json({ok:true})}));
const knownGroups=new Map();
app.get('/api/groups',asyncRoute(async(req,res)=>{
 const entries=[...clients].filter(([number])=>states.get(number)?.status==='conectado');
 if(!entries.length)return res.json({groups:[],warnings:[{error:'No hay un número conectado todavía. Revisa su estado arriba.'}]});
 const result=await collectGroups(entries,8000);
 for(const g of result.groups)knownGroups.set(g.id,{numbers:g.numbers,name:g.name,at:Date.now()});
 const rows=new Map(result.groups.map(g=>[g.id,g]));
 for(const [id,g] of knownGroups){const available=g.numbers.filter(n=>states.get(n)?.status==='conectado');if(!rows.has(id)&&available.length&&Date.now()-g.at<1800000)rows.set(id,{id,name:g.name||'Grupo detectado',numbers:available})}
 res.json({...result,groups:[...rows.values()].map(g=>({...configGroup(db,g.id),...g}))});
}));
app.post('/api/group',asyncRoute(async(req,res)=>{const {id,primary,enabled,welcome,antilink,antispam,permissions}=req.body;if(!/^\d[\d-]*@g\.us$/.test(id||''))throw Error('Grupo inválido');const c=clients.get(primary);if(!c||states.get(primary)?.status!=='conectado')throw Error('Selecciona un número conectado');const observed=knownGroups.get(id);if(!observed||Date.now()-observed.at>1800000||!observed.numbers.includes(primary))throw Error('Actualiza los grupos antes de guardar; hay que confirmar que ese número pertenece al grupo.');Object.assign(configGroup(db,id),{primary,enabled:!!enabled,welcome:!!welcome,antilink:!!antilink,antispam:!!antispam});if(permissions){for(const k of ['stickers','games','search','humor','coins'])if(typeof permissions[k]==='boolean')configGroup(db,id).permissions[k]=permissions[k]}save();res.json({ok:true})}));
const reconnectTimers=new Map(),recoveryHistory=new Map(),recovering=new Set();
function log(n,event,detail=''){console.log('[WhatsApp '+n.slice(-4)+'] '+event+' '+String(detail).replace(/https?:\/\/\S+/g,'[url]').slice(0,400))}
async function stop(n){clearTimeout(reconnectTimers.get(n));reconnectTimers.delete(n);const c=clients.get(n);clients.delete(n);if(c){clearTimeout(c.dagilWatchdog);clearInterval(c.dagilHeartbeat);const proc=c.pupBrowser?.process?.();await withTimeout(c.destroy(),10000).catch(()=>{if(proc&&!proc.killed)proc.kill('SIGKILL')})}states.set(n,{status:'detenido',qr:null,code:null,error:null})}
function start(n){
 const s=states.get(n);Object.assign(s,{diagnostic:null,lastProbe:null,status:'iniciando',qr:null,code:null,error:null,progress:null,updatedAt:Date.now()});
 const c=new Client({authStrategy:new LocalAuth({clientId:n,dataPath:path.resolve(dataDir,'sessions')}),authTimeoutMs:60000,webVersionCache:{type:'none'},puppeteer:{headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']},ffmpegPath:process.env.FFMPEG_PATH||'/usr/bin/ffmpeg'});
 const current=()=>clients.get(n)===c;
 function arm(){clearTimeout(c.dagilWatchdog);c.dagilWatchdog=setTimeout(()=>{if(!current()||s.status==='conectado')return;fail('WhatsApp no terminó de cargar en 3 minutos. Pulsa Reiniciar conexión; se conserva la sesión.').catch(()=>{})},180000);c.dagilWatchdog.unref()}
 async function fail(message){if(!current())return;clearTimeout(c.dagilWatchdog);clearInterval(c.dagilHeartbeat);clients.delete(n);Object.assign(s,{status:'error',error:message,qr:null,code:null,updatedAt:Date.now()});log(n,'error',message);await withTimeout(c.destroy(),10000).catch(()=>{})}
 installSender(c);clients.set(n,c);arm();log(n,'iniciando');
 c.on('qr',async qr=>{try{const image=await QRCode.toDataURL(qr);if(current()){Object.assign(s,{status:'esperando vinculación',qr:image,code:null,updatedAt:Date.now()});arm()}}catch{s.error='No se pudo generar el QR'}});
 c.on('loading_screen',(percent,message)=>{if(current()){s.progress=Number(percent);s.detail=String(message||'Cargando WhatsApp');s.updatedAt=Date.now();log(n,'carga',percent)}});
 c.on('change_state',state=>{if(current()){s.waState=state;log(n,'estado',state)}});
 c.on('authenticated',()=>{if(current()){Object.assign(s,{status:'autenticado; cargando',qr:null,code:null,updatedAt:Date.now()});arm();log(n,'autenticado')}});
 c.on('ready',async()=>{if(!current())return;const actual=String(c.info?.wid?.user||'').split(':')[0];if(actual!==n){await fail('Vinculaste un número distinto al seleccionado. Detén esa vinculación desde tu teléfono y usa el número correcto.');return}clearTimeout(c.dagilWatchdog);
 try{const diagnostic=await checkBrowser(c);if(!current())return;Object.assign(s,{status:'conectado',qr:null,code:null,error:null,progress:100,updatedAt:Date.now(),diagnostic,lastProbe:Date.now()});log(n,'conectado; puente de mensajes verificado');
 clearInterval(c.dagilHeartbeat);let busy=false;c.dagilHeartbeat=setInterval(async()=>{if(busy||!current())return;busy=true;try{s.diagnostic=await checkBrowser(c);s.lastProbe=Date.now()}catch(e){if(current())recover(n,e.message).catch(()=>{})}finally{busy=false}},30000);c.dagilHeartbeat.unref();
 }catch(e){if(current())recover(n,e.message).catch(()=>{})}});
 c.on('auth_failure',()=>{fail('WhatsApp rechazó la vinculación. Revisa Dispositivos vinculados en el teléfono.').catch(()=>{})});
 c.on('disconnected',reason=>{if(!current())return;clearTimeout(c.dagilWatchdog);clearInterval(c.dagilHeartbeat);clients.delete(n);Object.assign(s,{status:'desconectado',qr:null,code:null,error:String(reason),updatedAt:Date.now()});log(n,'desconectado',reason);withTimeout(c.destroy(),10000).catch(()=>{}).finally(()=>{if(states.get(n)===s&&!clients.has(n)){const t=setTimeout(()=>{if(states.get(n)===s&&!clients.has(n))start(n)},15000);t.unref();reconnectTimers.set(n,t)}})});
 c.on('dagil_browser_error',error=>{log(n,'navegación fallida',error.message);if(current())recover(n,error.message).catch(()=>{})});
 c.on('message_create',msg=>{if(parseCommand(msg.body)){s.lastCommandAt=Date.now();s.lastCommand=parseCommand(msg.body).command;log(n,'comando recibido',s.lastCommand)}handle(c,n,msg).catch(e=>{s.commandError=e.message;log(n,'comando fallido',e.message)})});
 c.on('group_join',async notice=>{try{let id=notice.chatId,g=db.groups[id];if(!g?.enabled||!g.welcome||chosenBot(g,ready())!==n)return;await c.sendMessage(id,'👋 ¡Bienvenido/a! Escribe *DAGIL menu para ver las funciones.')}catch{}});
 c.initialize().catch(e=>fail('No se pudo iniciar WhatsApp Web: '+String(e?.message||e).slice(0,250)).catch(()=>{}));
}
async function recover(n,reason){
 if(recovering.has(n))return;recovering.add(n);
 try{const quota=retryAllowed(recoveryHistory.get(n)||[]);recoveryHistory.set(n,quota.history);await stop(n);
 if(!quota.allowed){states.set(n,{status:'error',qr:null,code:null,error:'Se detuvo la recuperación tras 3 intentos en 10 minutos. Revisa Deploy Logs y memoria de Railway. Último error: '+String(reason).slice(0,160)});log(n,'recuperación detenida',reason);return}
 quota.history.push(Date.now());states.get(n).status='recuperando';states.get(n).error='Reiniciando WhatsApp sin borrar la sesión: '+String(reason).slice(0,160);log(n,'recuperación automática',reason);
 const t=setTimeout(()=>{if(states.get(n)?.status==='recuperando'&&!clients.has(n))start(n)},3000);t.unref();reconnectTimers.set(n,t);
 }finally{recovering.delete(n)}
}
app.post('/api/probe',asyncRoute(async(req,res)=>{const n=String(req.body.number);if(!numbers.includes(n))throw Error('Número inválido');const c=clients.get(n);if(!c)throw Error('Inicia la conexión primero');try{const diagnostic=await checkBrowser(c);states.get(n).diagnostic=diagnostic;states.get(n).lastProbe=Date.now();res.json({ok:true,...diagnostic,lastCommandAt:states.get(n).lastCommandAt||null})}catch(e){await recover(n,e.message);res.status(503).json({error:'La conexión falló y se inició su recuperación: '+e.message})}}));
app.post('/api/restart',asyncRoute(async(req,res)=>{const n=String(req.body.number);if(!numbers.includes(n))throw Error('Número inválido');await stop(n);start(n);res.json({ok:true})}));
const ready=()=>numbers.filter(n=>states.get(n)?.status==='conectado');
async function handle(c,n,msg){if(!acceptMessage(msg))return;const groupId=msg.fromMe?msg.to:msg.from;
 if(states.get(n)?.status!=='conectado')return;
 const observed=knownGroups.get(groupId);knownGroups.set(groupId,{name:observed?.name||'Grupo '+groupId.split('@')[0],numbers:[...new Set([...(observed?.numbers||[]),n])],at:Date.now()});
 const activation=parseCommand(msg.body);
 if(msg.fromMe&&activation?.command==='activar'){
  const activationKey=msg.id._serialized;if(processed.has(activationKey))return;processed.set(activationKey,Date.now());
  const config=configGroup(db,groupId);Object.assign(config,{enabled:true,primary:n});save();return c.sendMessage(groupId,'Grupo activado para este número. Usa *DAGIL menu. Puedes ajustar los permisos desde el panel.');
 }
 const g=db.groups[groupId];if(!g?.enabled||chosenBot(g,ready())!==n)return;const key=msg.id._serialized;if(processed.has(key))return;processed.set(key,Date.now());const chat=c.pupPage?new ww.GroupChat(c,await withTimeout(c.pupPage.evaluate(readGroupSnapshot,groupId),8000)):await withTimeout(msg.getChat(),15000),isOwner=!!msg.fromMe,sender=isOwner?c.info.wid._serialized:(msg.author||groupId);const isAdmin=chat.participants.some(p=>p.id._serialized===sender&&(p.isAdmin||p.isSuperAdmin));const ownIds=new Set([c.info.wid._serialized]);if(!chat.participants.some(p=>ownIds.has(p.id._serialized))){try{for(const row of await withTimeout(c.getContactLidAndPhone([c.info.wid._serialized]),5000)){if(row.lid)ownIds.add(row.lid);if(row.pn)ownIds.add(row.pn)}}catch{}}const botAdmin=chat.participants.some(p=>ownIds.has(p.id._serialized)&&(p.isAdmin||p.isSuperAdmin));const text=msg.body||'';
if(!isOwner&&!isAdmin&&g.antilink&&/chat\.whatsapp\.com\//i.test(text)){if(botAdmin)await msg.delete(true);return c.sendMessage(groupId,'⚠️ No se permiten enlaces de invitación a otros grupos.')}
if(!isOwner&&!isAdmin&&g.antispam){let k=groupId+sender,a=(spam.get(k)||[]).filter(t=>Date.now()-t<10000);a.push(Date.now());spam.set(k,a);if(a.length>6){if(botAdmin)await msg.delete(true);if(a.length===7)await c.sendMessage(groupId,'⚠️ Envía los mensajes con más calma, por favor.');return}}
const sessionKey=groupId+':'+sender;
const quickReply=t=>c.sendMessage(groupId,t,{quotedMessageId:msg.id._serialized});
const cmd=parseCommand(text);
if(!cmd){if(/^\*dagil/i.test(text))return quickReply(wrongCommand());if(isOwner||g.permissions?.stickers!==false)await incomingMedia({msg,key:sessionKey,reply:quickReply});return;}
const k=groupId+sender;if(Date.now()-(cooldown.get(k)||0)<3000)return;cooldown.set(k,Date.now());const {command:q,args}=cmd;if(!commandAllowed(g,q,isOwner))return quickReply('Esta función está desactivada para miembros o solo la puede usar el número vinculado.');const reply=t=>c.sendMessage(groupId,t,{quotedMessageId:msg.id._serialized});const admin=()=>{if(!isOwner)throw Error('Solo el número vinculado puede usar este comando, incluso si eres administrador')};const target=async()=>{let ids=msg.mentionedIds||[];if(ids.length!==1)throw Error('Menciona exactamente a una persona');let p=chat.participants.find(p=>p.id._serialized===ids[0]);if(!p)throw Error('La persona no está en el grupo');return p};try{
if(['stickeraudio','stikeraudio','sa'].includes(q))return handleSoundSticker({msg,reply,sendSticker:async result=>{
const image=new MessageMedia('image/webp',fs.readFileSync(result.webp).toString('base64'),'dagil.webp');
return c.sendMessage(groupId,image,{sendMediaAsSticker:true,stickerName:'DAGIL',stickerAuthor:'BOT CREADO POR DAGIL',waitUntilMsgSent:true,stickerAudio:{data:fs.readFileSync(result.audio).toString('base64'),mimetype:'audio/ogg; codecs=opus',duration:result.duration}});
}});
if(await extra({q,args,msg,key:sessionKey,reply,sendMedia:(file,caption)=>c.sendMessage(groupId,MessageMedia.fromFilePath(file),{caption}),ffmpeg:process.env.FFMPEG_PATH||'/usr/bin/ffmpeg'})!==false)return;
if(['menu','help','h'].includes(q))return c.sendMessage(groupId,menu,{quotedMessageId:msg.id._serialized,sendAvatar:true});if(q==='ping')return reply('🏓 Pong. Bot conectado.');if(['info','infobot'].includes(q))return reply('DAGIL · No sabía el sabor umami · Dos sesiones independientes · Solo grupos autorizados');
if(q==='principal'){admin();g.primary=n;save();return reply('Este número será el bot principal del grupo.')}
if(['bot','welcome','antilink','antispam'].includes(q)){admin();if(!['on','off'].includes(args[0]))return reply('*DAGIL '+q+' on/off');g[q==='bot'?'enabled':q]=args[0]==='on';save();return reply('Configuración guardada.')}
if(['warn','warns','unwarn'].includes(q)){admin();const p=await target(),id=p.id._serialized;if(q==='warn')g.warnings[id]=(g.warnings[id]||0)+1;if(q==='unwarn')g.warnings[id]=Math.max(0,(g.warnings[id]||0)-1);save();return reply('Advertencias: '+(g.warnings[id]||0)+'. La expulsión se realiza manualmente con *DAGIL kick.')}
if(q==='kick'){admin();if(!botAdmin)throw Error('Haz administrador al bot primero');const p=await target();if(p.isAdmin||p.isSuperAdmin||ownIds.has(p.id._serialized))throw Error('No se expulsa a administradores ni al bot');await chat.removeParticipants([p.id._serialized]);return reply('Integrante retirado.')}
if(['abrir','cerrar'].includes(q)){admin();if(!botAdmin)throw Error('El bot necesita ser administrador');await chat.setMessagesAdminsOnly(q==='cerrar');return reply(q==='cerrar'?'Grupo cerrado: solo administradores.':'Grupo abierto.')}
if(q==='link'){admin();if(!botAdmin)throw Error('El bot necesita ser administrador');return reply('https://chat.whatsapp.com/'+await chat.getInviteCode())}
if(q==='todos'){admin();if(Date.now()-(broadcast.get(groupId)||0)<300000)throw Error('Espera 5 minutos entre menciones generales');broadcast.set(groupId,Date.now());return c.sendMessage(groupId,(args.join(' ').slice(0,500)||'Atención al grupo')+'\n'+chat.participants.map(p=>'@'+p.id.user).join(' '),{mentions:chat.participants.map(p=>p.id._serialized)})}
if(q==='dado')return reply('🎲 '+(crypto.randomInt(6)+1));if(q==='moneda')return reply(crypto.randomInt(2)?'🪙 Cara':'🪙 Cruz');if(q==='8ball')return reply(['Sí.','No.','Tal vez.','Pregunta después.'][crypto.randomInt(4)]);if(q==='ppt'){const options=['piedra','papel','tijera'],pick=args[0]?.toLowerCase(),a=options.indexOf(pick);if(a<0)return reply(wrongCommand('ppt'));const b=crypto.randomInt(3);return reply('Yo: '+options[b]+'. '+(a===b?'Empate.':(a-b+3)%3===1?'¡Ganaste!':'Gané esta vez.'))}
const coinKey=groupId+':'+sender;if(q==='daily'){const now=Date.now();if(now-(db.daily[coinKey]||0)<86400000)return reply('La recompensa se puede reclamar cada 24 horas.');db.daily[coinKey]=now;db.coins[coinKey]=(db.coins[coinKey]||0)+100;save();return reply('💰 Recibiste 100 monedas virtuales.')}if(['balance','bal'].includes(q))return reply('💰 Saldo: '+(db.coins[coinKey]||0)+' monedas virtuales.');if(q==='top'){const arr=Object.entries(db.coins).filter(([k])=>k.startsWith(groupId+':')).sort((a,b)=>b[1]-a[1]).slice(0,10);return reply('🏆 Monedas virtuales\n'+arr.map(([k,v],i)=>`${i+1}. ${k.split(':').at(-1).split('@')[0]} · ${v}`).join('\n'))}
if(['s','sticker','toimg'].includes(q)){const source=msg.hasQuotedMsg?await msg.getQuotedMessage():msg;if(!source.hasMedia)return reply('Responde a una imagen o video corto con *DAGIL sticker, o a un sticker con *DAGIL toimg.');if(source._data?.size>8*1024*1024)throw Error('Usa un archivo de menos de 8 MB');const media=await source.downloadMedia();if(!media||media.data.length>12*1024*1024)throw Error('Archivo demasiado grande');if(q==='toimg'){if(!media.mimetype.startsWith('image/'))throw Error('Responde a un sticker de imagen');return c.sendMessage(groupId,media,{sendMediaAsDocument:true,caption:'Imagen del sticker'})}if(!/^(image|video)\//.test(media.mimetype))throw Error('Solo imágenes o videos cortos');if(media.mimetype.startsWith('video/')&&Number(source._data?.duration||0)>10)throw Error('Usa videos de máximo 10 segundos');return c.sendMessage(groupId,media,{sendMediaAsSticker:true,stickerName:'DAGIL',stickerAuthor:'Mi grupo'})}
return reply(wrongCommand(q));
}catch(e){return reply('⚠️ '+e.message+'\nUsa *DAGIL menu para revisar cómo se escribe, carajo 😂.')}}
app.use((err,req,res,next)=>res.status(400).json({error:err.message||'No se pudo completar la acción'}));const timer=setInterval(()=>{const now=Date.now();for(const [k,v]of processed)if(now-v>300000)processed.delete(k);for(const [k,v]of sessions)if(v<now)sessions.delete(k);for(const [k,v]of loginAttempts)if(v.until<now)loginAttempts.delete(k);for(const [k,v]of cooldown)if(now-v>300000)cooldown.delete(k);for(const [k,v]of spam)if(!v.length||now-v.at(-1)>60000)spam.delete(k)},60000);timer.unref();export {app,handle,db,states,clients,knownGroups};
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){app.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Panel listo; vincula tus números desde la web.'));for(const n of numbers)if(fs.existsSync(path.join(dataDir,'sessions','session-'+n)))start(n);process.on('SIGTERM',async()=>{for(const c of clients.values())await c.destroy().catch(()=>{});process.exit(0)});}
