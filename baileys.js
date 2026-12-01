import {installSoundEncoder,registerSound} from './sound-wire.js';
// Motor sin navegador: adaptador de @whiskeysockets/baileys con la misma superficie que usa server.js de whatsapp-web.js.
import {EventEmitter} from 'node:events';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';

export class LocalMedia{
 constructor(mimetype,data,filename=null){this.mimetype=mimetype;this.data=data;this.filename=filename}
 static fromFilePath(file){const ext=path.extname(file).toLowerCase(),mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.ogg':'audio/ogg','.mp3':'audio/mpeg'}[ext]||'application/octet-stream';return new LocalMedia(mime,fs.readFileSync(file).toString('base64'),path.basename(file))}
}
const withTimeout=(p,ms,label)=>{let t;return Promise.race([Promise.resolve(p),new Promise((_,r)=>{t=setTimeout(()=>r(Error(label)),ms)})]).finally(()=>clearTimeout(t))};

// ---- Identificadores: el servidor habla en formato whatsapp-web.js (@c.us, @g.us, @lid).
export const toWw=jid=>{if(!jid)return jid;const [user,server]=String(jid).split('@');return (user.split(':')[0])+'@'+(server==='s.whatsapp.net'?'c.us':server)};
export const toWa=id=>{if(!id)return id;const [user,server]=String(id).split('@');return user+'@'+(server==='c.us'?'s.whatsapp.net':server)};
const idObj=id=>({_serialized:id,user:id.split('@')[0],server:id.split('@')[1]});

// ---- Contenido de mensajes
export function unwrap(message){let m=message||{};for(let i=0;i<4;i++){const inner=m.ephemeralMessage?.message||m.viewOnceMessage?.message||m.viewOnceMessageV2?.message||m.documentWithCaptionMessage?.message||m.editedMessage?.message;if(!inner)break;m=inner}return m}
export function contentOf(message){
 const m=unwrap(message);
 const selected=m.buttonsResponseMessage?.selectedButtonId||m.listResponseMessage?.singleSelectReply?.selectedRowId;
 let flow;try{flow=JSON.parse(m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson||'{}').id}catch{}
 const action=selected||flow;if(typeof action==='string'&&/^\*dagil(?:\s|$)/i.test(action)&&action.length<=400)return {type:'chat',media:null,body:action,context:null};
 const kinds=[['imageMessage','image'],['videoMessage','video'],['audioMessage','audio'],['stickerMessage','sticker'],['documentMessage','document']];
 for(const [k,type] of kinds)if(m[k])return {type,media:m[k],body:String(m[k].caption||''),context:m[k].contextInfo};
 if(m.conversation!=null)return {type:'chat',media:null,body:String(m.conversation),context:null};
 if(m.extendedTextMessage)return {type:'chat',media:null,body:String(m.extendedTextMessage.text||''),context:m.extendedTextMessage.contextInfo};
 return {type:'unknown',media:null,body:'',context:null};
}
const num=v=>{if(v==null)return 0;if(typeof v==='number')return v;if(typeof v.toNumber==='function')return v.toNumber();return Number(v)||0};

export function buildMessage(client,raw){
 const key=raw.key||{},chat=key.remoteJid,me=client.info?.wid?._serialized;
 const content=contentOf(raw.message),ctx=content.context;
 const isGroup=String(chat).endsWith('@g.us');
 const chatId=toWw(chat),fromMe=!!key.fromMe;
 const author=isGroup?toWw(key.participant||raw.participant):undefined;
 const authorAlt=isGroup&&key.participantAlt?toWw(key.participantAlt):undefined;
 const msg={
  id:{_serialized:key.id,id:key.id,fromMe,remote:chatId},fromMe,body:content.body,type:content.type,
  from:fromMe?me:chatId,to:fromMe?chatId:me,author:fromMe?me:author,authorAlt,
  chatAlt:key.remoteJidAlt?toWw(key.remoteJidAlt):undefined,
  timestamp:num(raw.messageTimestamp),hasMedia:!!content.media,
  mentionedIds:(ctx?.mentionedJid||[]).map(toWw),
  hasQuotedMsg:!!ctx?.quotedMessage,
  _data:content.media?{size:num(content.media.fileLength),duration:num(content.media.seconds)}:{},
  raw
 };
 msg.getQuotedMessage=async()=>{if(!ctx?.quotedMessage)throw Error('El mensaje no responde a otro');return buildMessage(client,{key:{remoteJid:chat,id:ctx.stanzaId,fromMe:false,participant:ctx.participant},message:ctx.quotedMessage,messageTimestamp:raw.messageTimestamp})};
 msg.downloadMedia=async()=>{if(!content.media)return undefined;return client.download(raw,content)};
 msg.delete=async()=>client.deleteMessage(raw.key);
 msg.getChat=async()=>client.getChatById(chatId);
 return msg;
}

// ---- Conversión a sticker WebP (512x512) con ffmpeg y metadatos EXIF (nombre y autor del paquete)
function run(bin,args,timeout=60000){return new Promise((resolve,reject)=>{const p=spawn(bin,args,{stdio:['ignore','ignore','pipe']});let err='';const t=setTimeout(()=>p.kill('SIGKILL'),timeout);p.stderr.on('data',b=>err=(err+b).slice(-2000));p.once('error',e=>{clearTimeout(t);reject(e)});p.once('close',c=>{clearTimeout(t);c===0?resolve():reject(Error('ffmpeg no pudo convertir el archivo'))})})}
export function exifChunk(pack,author){
 const json=Buffer.from(JSON.stringify({'sticker-pack-id':'dagil.bot','sticker-pack-name':pack,'sticker-pack-publisher':author,emojis:['']}),'utf8');
 const head=Buffer.from([0x49,0x49,0x2a,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0,0,0,0,0x16,0x00,0x00,0x00]);head.writeUInt32LE(json.length,14);
 return Buffer.concat([head,json]);
}
// Inserta EXIF en un WebP con cabecera VP8X (si no la tiene se construye a partir del bitstream).
export function webpWithExif(webp,pack,author){
 if(webp.toString('ascii',0,4)!=='RIFF'||webp.toString('ascii',8,12)!=='WEBP')throw Error('WebP inválido');
 const exif=exifChunk(pack,author),chunks=[];let pos=12;
 while(pos+8<=webp.length){const id=webp.toString('ascii',pos,pos+4),size=webp.readUInt32LE(pos+4);chunks.push({id,data:webp.subarray(pos+8,pos+8+size)});pos+=8+size+(size&1)}
 let vp8x=chunks.find(c=>c.id==='VP8X');
 if(!vp8x){const first=chunks.find(c=>c.id==='VP8 '||c.id==='VP8L');if(!first)throw Error('WebP sin imagen');let w,h;
  if(first.id==='VP8 '){w=first.data.readUInt16LE(6)&0x3fff;h=first.data.readUInt16LE(8)&0x3fff}else{const b=first.data.readUInt32LE(1);w=(b&0x3fff)+1;h=((b>>14)&0x3fff)+1}
  const d=Buffer.alloc(10);d.writeUIntLE(w-1,4,3);d.writeUIntLE(h-1,7,3);vp8x={id:'VP8X',data:d};chunks.unshift(vp8x)}
 vp8x.data[0]|=0x08;
 const rest=chunks.filter(c=>c.id!=='EXIF'&&c.id!=='VP8X'),parts=[vp8x,...rest,{id:'EXIF',data:exif}];
 const body=Buffer.concat(parts.map(c=>{const h=Buffer.alloc(8);h.write(c.id,0,'ascii');h.writeUInt32LE(c.data.length,4);return Buffer.concat([h,c.data,c.data.length&1?Buffer.alloc(1):Buffer.alloc(0)])}));
 const out=Buffer.alloc(12);out.write('RIFF',0,'ascii');out.writeUInt32LE(body.length+4,4);out.write('WEBP',8,'ascii');return Buffer.concat([out,body]);
}
export async function toSticker(buffer,mimetype,{pack='DAGIL',author='BOT CREADO POR DAGIL',ffmpeg=process.env.FFMPEG_PATH||'/usr/bin/ffmpeg'}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dagil-stk-'));
 try{
  if(/webp/.test(mimetype))return webpWithExif(buffer,pack,author);
  const input=path.join(dir,'in.bin'),out=path.join(dir,'out.webp');fs.writeFileSync(input,buffer);
  const video=mimetype.startsWith('video/')||/gif/.test(mimetype),vf='scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';
  for(const [fps,q] of video?[[12,50],[8,35],[5,20]]:[[1,70]]){
   const args=['-nostdin','-y','-v','error','-threads','1','-i',input];if(video)args.push('-t','10','-an');else args.push('-frames:v','1');
   args.push('-vf',vf+(video?',fps='+fps:''),'-c:v','libwebp','-lossless','0','-q:v',String(q),'-loop','0',out);
   await run(ffmpeg,args);const webp=webpWithExif(fs.readFileSync(out),pack,author);if(webp.length<=1000000||!video)return webp;
  }
  throw Error('El sticker animado pesa demasiado. Usa un video más corto.');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

// ---- Cliente
// deps.makeSocket(config) -> socket de Baileys; deps.authState() -> {state,saveCreds}. Inyectables para pruebas.
export class BaileysClient extends EventEmitter{
 constructor({number,authDir,deps,log=()=>{},backoff=[2000,4000,8000,15000,30000,60000],stickerAuthor='BOT CREADO POR DAGIL'}){
  super();Object.assign(this,{number,authDir,deps,logger:log,backoffSteps:backoff,stickerAuthor});
  this.sock=null;this.info=null;this.closed=false;this.attempt=0;this.timer=null;this.groups=new Map();this.groupList=null;this.sent=new Set();this.recent=new Map();this.pairingRequested=false;
 }
 async initialize(){this.closed=false;await this.connect()}
 async connect(){
  if(this.closed||this.sock)return;
  const {state,saveCreds}=await this.deps.authState(this.authDir);
  if(this.closed)return;
  const sock=this.deps.makeSocket({auth:state});this.sock=sock;let opened=false;
  sock.ev.on('creds.update',()=>Promise.resolve(saveCreds()).catch(e=>this.logger('error al guardar credenciales',e.message)));
  sock.ev.on('connection.update',u=>{
   if(this.sock!==sock)return;
   if(u.qr)this.emit('qr',u.qr);
   if(u.connection==='open'){opened=true;this.attempt=0;const me=sock.user||state.creds?.me||{};this.info={wid:idObj(toWw(me.id||'')),lid:me.lid?toWw(me.lid):null,pushname:me.name};this.openedAt=Date.now();this.emit('authenticated');this.emit('open')}
   if(u.receivedPendingNotifications&&this.info)this.emit('ready');
   if(u.connection==='close'){opened=false;this.onClose(sock,u.lastDisconnect?.error)}
  });
  sock.ev.on('messages.upsert',({messages,type})=>{if(this.sock!==sock||type!=='notify')return;for(const raw of messages)this.onRaw(raw)});
  sock.ev.on('group-participants.update',e=>{this.groups.delete(e.id);this.groupList=null;if(e.action==='add'){const me=this.info?.wid?.user;this.emit('group_join',{chatId:toWw(e.id),recipientIds:e.participants.map(p=>toWw(typeof p==='string'?p:p.id)),self:e.participants.some(p=>(typeof p==='string'?p:p.id).split('@')[0].split(':')[0]===me)})}});
  sock.ev.on('groups.update',()=>{this.groupList=null});
 }
 onRaw(raw){
  if(!raw?.message||!raw.key?.remoteJid)return;
  const jid=raw.key.remoteJid;if(jid==='status@broadcast'||jid.endsWith('@broadcast')||jid.endsWith('@newsletter'))return;
  if(this.sent.has(raw.key.id)){this.sent.delete(raw.key.id);return}
  this.recent.set(raw.key.id,raw);if(this.recent.size>300)this.recent.delete(this.recent.keys().next().value);
  const msg=buildMessage(this,raw);this.emit('message_create',msg);if(!msg.fromMe)this.emit('message',msg);
 }
 onClose(sock,error){
  if(this.sock!==sock)return;this.sock=null;try{sock.ev.removeAllListeners?.()}catch{}
  const code=error?.output?.statusCode,reasons=this.deps.DisconnectReason||{};
  if(this.closed)return;
  if(code===reasons.loggedOut){this.emit('disconnected','LOGOUT',{fatal:true});return}
  if(code===reasons.restartRequired){this.emit('reconnecting',0,'restartRequired');this.connect().catch(e=>this.emit('disconnected',e.message,{fatal:false}));return}
  if(code===reasons.badSession||code===reasons.multideviceMismatch){this.emit('disconnected','Sesión Baileys inválida ('+code+'). No se borró nada; revisa /data/baileys.',{fatal:true});return}
  if(code===reasons.connectionReplaced){this.emit('disconnected','Otra sesión reemplazó esta conexión',{fatal:true});return}
  if(this.qrPhase&&!this.info){/* QR agotado */}
  const delay=this.backoffSteps[Math.min(this.attempt++,this.backoffSteps.length-1)];
  this.emit('reconnecting',delay,String(error?.message||code||'conexión cerrada'));
  this.timer=setTimeout(()=>{this.timer=null;this.connect().catch(e=>this.emit('disconnected',e.message,{fatal:false}))},delay);this.timer.unref?.();
 }
 async destroy(){this.closed=true;clearTimeout(this.timer);const s=this.sock;this.sock=null;if(s){try{s.ev.removeAllListeners?.()}catch{}try{s.end?.(undefined)}catch{}}}
 requireSock(){if(!this.sock||!this.info)throw Error('WhatsApp no está conectado');return this.sock}
 async requestPairingCode(number){if(!this.sock)throw Error('Sin conexión activa');return this.sock.requestPairingCode(String(number).replace(/\D/g,''))}
 async getContactLidAndPhone(ids){const out=[];for(const id of ids){if(id===this.info?.wid?._serialized&&this.info.lid)out.push({lid:this.info.lid,pn:id});else{const g=[...this.groups.values()].flatMap(x=>x.participants).find(p=>p.ids.includes(id));if(g){const pn=g.ids.find(x=>x.endsWith('@c.us')),lid=g.ids.find(x=>x.endsWith('@lid'));if(pn&&lid)out.push({lid,pn})}}}return out}
 // ---- Grupos
 normalizeGroup(meta){
  const participants=(meta.participants||[]).map(p=>{const ids=[...new Set([p.id,p.lid,p.phoneNumber].filter(Boolean).map(toWw))];const pn=ids.find(x=>x.endsWith('@c.us')),main=pn||ids[0];return {id:idObj(main),ids,raw:p.id,isAdmin:!!(p.isAdmin||p.admin),isSuperAdmin:!!(p.isSuperAdmin||p.admin==='superadmin')}});
  return {id:idObj(toWw(meta.id)),isGroup:true,name:String(meta.subject||'Grupo'),formattedTitle:String(meta.subject||'Grupo'),participants,announce:!!meta.announce};
 }
 async getChatById(chatId){
  const sock=this.requireSock(),jid=toWa(chatId);if(!jid.endsWith('@g.us'))return {id:idObj(chatId),isGroup:false,name:chatId.split('@')[0],participants:[]};
  let hit=this.groups.get(chatId);if(!hit||Date.now()-hit.at>60000){const meta=await sock.groupMetadata(jid);hit={at:Date.now(),...this.normalizeGroup(meta)};this.groups.set(chatId,hit)}
  const self=this,find=id=>hit.participants.find(p=>p.ids.includes(id)||p.id._serialized===id);
  return {...hit,
   removeParticipants:async ids=>self.requireSock().groupParticipantsUpdate(jid,ids.map(id=>find(id)?.raw||toWa(id)),'remove'),
   setMessagesAdminsOnly:async v=>{await self.requireSock().groupSettingUpdate(jid,v?'announcement':'not_announcement');self.groups.delete(chatId)},
   getInviteCode:async()=>{const c=await self.requireSock().groupInviteCode(jid);if(!c)throw Error('No se pudo obtener el enlace');return c}};
 }
 async getChats(){
  const sock=this.requireSock();if(!this.groupList||Date.now()-this.groupList.at>30000){const all=await sock.groupFetchAllParticipating();this.groupList={at:Date.now(),rows:Object.values(all).map(g=>({id:{_serialized:toWw(g.id)},isGroup:true,name:String(g.subject||'Grupo')}))};for(const g of Object.values(all))this.groups.set(toWw(g.id),{at:Date.now(),...this.normalizeGroup(g)})}
  return this.groupList.rows;
 }
 // ---- Medios
 async download(raw,content){
  const buf=await this.deps.downloadMedia(raw,{reuploadRequest:this.sock?.updateMediaMessage});
  return new LocalMedia(String(content.media.mimetype||'application/octet-stream'),Buffer.from(buf).toString('base64'),content.media.fileName||null);
 }
 async setProfilePicture(media){const sock=this.requireSock();await sock.updateProfilePicture(toWa(this.info.wid._serialized),Buffer.from(media.data,'base64'));return true}
 async deleteMessage(key){await this.requireSock().sendMessage(key.remoteJid,{delete:key})}
 // ---- Envío
 async sendChoices(to,title,rows){
  if(!rows.length)return this.sendMessage(to,title);
  const b=await import('@whiskeysockets/baileys'),sock=this.requireSock(),jid=toWa(to);
  const text=title+'\n\n'+rows.map(r=>r.title+' · '+r.id).join('\n');
  const payload={viewOnceMessage:{message:{interactiveMessage:{body:{text},footer:{text:'SOY ESAU UN BOT IGNORANTE HAHAAHA · BOT CREADO POR DAGIL'},nativeFlowMessage:{buttons:[{name:'single_select',buttonParamsJson:JSON.stringify({title:'Elegir opción',sections:[{title:'DAGIL',rows:rows.map(r=>({id:r.id,title:r.title.slice(0,80),description:r.description||r.id}))}]})}]}}}}};
  const msg=b.generateWAMessageFromContent(jid,payload,{userJid:sock.user.id});this.sent.add(msg.key.id);await sock.relayMessage(jid,msg.message,{messageId:msg.key.id});return msg;
 }
 async sendMessage(to,content,options={}){
  const sock=this.requireSock(),jid=toWa(to),extra={};
  const quoted=options.quotedMessageId?this.recent.get(options.quotedMessageId):null;if(quoted)extra.quoted=quoted;
  let payload;
  if(typeof content==='string'){payload={text:content};if(options.mentions?.length)payload.mentions=options.mentions.map(toWa)}
  else{
   const mime=String(content.mimetype||'').split(';')[0],buf=Buffer.from(content.data,'base64'),caption=options.caption||undefined;
   if(options.stickerAudio){const audio=options.stickerAudio;if(!Number.isFinite(audio.duration)||audio.duration<=0||audio.duration>25||audio.data.length>3000000)throw Error('Audio inválido: máximo 25 segundos');const b=await import('@whiskeysockets/baileys');installSoundEncoder(b.proto);const prepared=await b.prepareWAMessageMedia({audio:Buffer.from(audio.data,'base64'),mimetype:'audio/ogg; codecs=opus',ptt:false,seconds:audio.duration},{upload:sock.waUploadToServer});const sticker=await toSticker(buf,mime,{author:this.stickerAuthor,pack:'DAGIL'});const release=registerSound(sticker,prepared.audioMessage);try{const sent=await sock.sendMessage(jid,{sticker},extra);if(sent?.key?.id)this.sent.add(sent.key.id);return sent}finally{release()}}
   if(options.sendMediaAsSticker){payload={sticker:await toSticker(buf,mime,{author:this.stickerAuthor,pack:options.stickerName||'DAGIL'})}}
   else if(options.sendMediaAsDocument)payload={document:buf,mimetype:mime,fileName:content.filename||'archivo',caption};
   else if(mime.startsWith('image/'))payload={image:buf,caption,mimetype:mime};
   else if(mime.startsWith('video/'))payload={video:buf,caption,mimetype:mime};
   else if(mime.startsWith('audio/'))payload={audio:buf,mimetype:mime,ptt:/opus|ogg/.test(mime)&&!!options.sendAudioAsVoice};
   else payload={document:buf,mimetype:mime,fileName:content.filename||'archivo',caption};
  }
  const sent=await sock.sendMessage(jid,payload,extra);
  if(sent?.key?.id){this.sent.add(sent.key.id);if(this.sent.size>300)this.sent.delete(this.sent.values().next().value);return buildMessage(this,sent)}
  return sent;
 }
}

export async function createBaileysClient({number,dataDir,log}){
 const b=await import('@whiskeysockets/baileys');const makeWASocket=b.default?.default||b.default||b.makeWASocket;
 const {default:pino}=await import('pino');const logger=pino({level:'silent'});
 let versionOpt={};try{versionOpt={version:(await withTimeout(b.fetchLatestBaileysVersion(),5000,'sin versión')).version}}catch{}
 return new BaileysClient({number,authDir:path.resolve(dataDir,'baileys',number),log,deps:{
  DisconnectReason:b.DisconnectReason,
  authState:async dir=>{fs.mkdirSync(dir,{recursive:true,mode:0o700});return b.useMultiFileAuthState(dir)},
  makeSocket:({auth})=>makeWASocket({...versionOpt,auth:{creds:auth.creds,keys:b.makeCacheableSignalKeyStore(auth.keys,logger)},logger,browser:b.Browsers.macOS('Desktop'),printQRInTerminal:false,markOnlineOnConnect:false,syncFullHistory:false,generateHighQualityLinkPreview:false,shouldSyncHistoryMessage:()=>false,getMessage:async()=>undefined}),
  downloadMedia:(raw,opts)=>b.downloadMediaMessage(raw,'buffer',{},{logger,reuploadRequest:opts.reuploadRequest})
 }});
}
export function hasCreds(dataDir,number){return fs.existsSync(path.join(dataDir,'baileys',number,'creds.json'))}
