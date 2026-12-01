import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {EventEmitter} from 'node:events';
import {BaileysClient,toWw,toWa,webpWithExif,buildMessage,LocalMedia} from './baileys.js';
const DR={loggedOut:401,restartRequired:515,badSession:500,connectionReplaced:440,multideviceMismatch:411};
function harness(opts={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bz-')),sockets=[];fs.writeFileSync(path.join(dir,'creds.json'),'{"x":1}');
 const deps={DisconnectReason:DR,authState:async()=>({state:{creds:{me:{id:'50235029477:7@s.whatsapp.net',lid:'999:7@lid'}},keys:{}},saveCreds:()=>{}}),
  makeSocket:()=>{const sock={ev:new EventEmitter(),user:{id:'50235029477:7@s.whatsapp.net',lid:'999:7@lid'},sent:[],ended:0,
   sendMessage:async(jid,payload,extra)=>{const key={id:'OUT'+sock.sent.length,remoteJid:jid,fromMe:true};sock.sent.push({jid,payload,extra});return {key,message:{conversation:'x'},messageTimestamp:Math.floor(Date.now()/1000)}},
   groupMetadata:async jid=>({id:jid,subject:'Grupo X',participants:[{id:'111@lid',phoneNumber:'50211111111@s.whatsapp.net',admin:'admin'},{id:'222@lid',phoneNumber:'50222222222@s.whatsapp.net',admin:null},{id:'999@lid',phoneNumber:'50235029477@s.whatsapp.net',admin:'superadmin'}]}),
   groupFetchAllParticipating:async()=>({'1@g.us':{id:'1@g.us',subject:'Uno',participants:[]}}),groupParticipantsUpdate:async(...a)=>{sock.removed=a},groupSettingUpdate:async(...a)=>{sock.setting=a},groupInviteCode:async()=>'CODE',
   end(){sock.ended++}};sockets.push(sock);return sock},downloadMedia:async()=>Buffer.from('media')};
 const c=new BaileysClient({number:'50235029477',authDir:dir,deps,backoff:[5,10],...opts});return {c,sockets,dir};
}
const open=sock=>{sock.ev.emit('connection.update',{connection:'open'});sock.ev.emit('connection.update',{receivedPendingNotifications:true})};
const raw=(o={})=>({key:{id:'M'+Math.random(),remoteJid:'123@g.us',participant:'222@lid',participantAlt:'50222222222@s.whatsapp.net',fromMe:false,...o.key},message:o.message||{conversation:'*DAGIL ping'},messageTimestamp:Math.floor(Date.now()/1000)});

test('ciclo de vida: un solo socket, QR, apertura lista, 515 reconecta, backoff, destroy',async()=>{
 const {c,sockets}=harness();const ev=[];for(const e of ['qr','authenticated','ready','reconnecting','disconnected'])c.on(e,(...a)=>ev.push([e,...a]));
 await c.initialize();await c.initialize();assert.equal(sockets.length,1,'no abre dos sockets');
 sockets[0].ev.emit('connection.update',{qr:'QRDATA'});assert.deepEqual(ev[0],['qr','QRDATA']);
 open(sockets[0]);assert.equal(c.info.wid._serialized,'50235029477@c.us');assert.equal(c.info.lid,'999@lid');assert.ok(ev.some(e=>e[0]==='ready'));
 sockets[0].ev.emit('connection.update',{connection:'close',lastDisconnect:{error:{output:{statusCode:515}}}});await new Promise(r=>setTimeout(r,20));assert.equal(sockets.length,2);
 sockets[1].ev.emit('connection.update',{connection:'close',lastDisconnect:{error:{message:'red'}}});assert.equal(ev.at(-1)[0],'reconnecting');assert.equal(ev.at(-1)[1],5);await new Promise(r=>setTimeout(r,30));assert.equal(sockets.length,3);
 await c.destroy();assert.equal(sockets[2].ended,1);sockets[2].ev.emit('connection.update',{connection:'close'});await new Promise(r=>setTimeout(r,30));assert.equal(sockets.length,3,'destroy no reconecta');
});
test('logout es fatal, no reconecta y no borra credenciales',async()=>{
 const {c,sockets,dir}=harness();const ev=[];c.on('disconnected',(...a)=>ev.push(a));await c.initialize();open(sockets[0]);
 sockets[0].ev.emit('connection.update',{connection:'close',lastDisconnect:{error:{output:{statusCode:401}}}});await new Promise(r=>setTimeout(r,30));
 assert.deepEqual(ev[0],['LOGOUT',{fatal:true}]);assert.equal(sockets.length,1);assert.ok(fs.existsSync(path.join(dir,'creds.json')));
});
test('enrutado: ajenos y propios, historial ignorado, estados ignorados, sin eco de mensajes del bot',async()=>{
 const {c,sockets}=harness();const got=[],created=[];c.on('message',m=>got.push(m));c.on('message_create',m=>created.push(m));await c.initialize();open(sockets[0]);
 const up=(messages,type='notify')=>sockets[0].ev.emit('messages.upsert',{messages,type});
 up([raw()]);assert.equal(got.length,1);const m=got[0];assert.equal(m.from,'123@g.us');assert.equal(m.author,'222@lid');assert.equal(m.authorAlt,'50222222222@c.us');assert.equal(m.fromMe,false);assert.equal(m.body,'*DAGIL ping');
 up([raw({key:{fromMe:true,participant:undefined,remoteJid:'50212345678@s.whatsapp.net'}})]);assert.equal(got.length,1);assert.equal(created.length,2);assert.equal(created[1].fromMe,true);assert.equal(created[1].to,'50212345678@c.us');assert.equal(created[1].from,'50235029477@c.us');
 up([raw()],'append');up([raw({key:{remoteJid:'status@broadcast'}})]);assert.equal(created.length,2,'historial y estados ignorados');
 up([raw({key:{remoteJid:'777@lid',remoteJidAlt:'50233333333@s.whatsapp.net',participant:undefined}})]);assert.equal(got.at(-1).from,'777@lid');assert.equal(got.at(-1).chatAlt,'50233333333@c.us');
 const sent=await c.sendMessage('123@g.us','hola');up([{key:sent.id?{id:sent.id._serialized,remoteJid:'123@g.us',fromMe:true}:{},message:{conversation:'*DAGIL ping'},messageTimestamp:Math.floor(Date.now()/1000)}]);assert.equal(created.length,3,'el eco del propio envío no se procesa');
});
test('envío: texto con respuesta y menciones, imagen, documento, sticker de audio honesto',async()=>{
 const {c,sockets}=harness();await c.initialize();open(sockets[0]);const s=sockets[0];
 const incoming=raw({key:{id:'Q1'}});sockets[0].ev.emit('messages.upsert',{messages:[incoming],type:'notify'});
 await c.sendMessage('123@g.us','hola',{quotedMessageId:'Q1',mentions:['50222222222@c.us']});assert.equal(s.sent[0].jid,'123@g.us');assert.equal(s.sent[0].payload.text,'hola');assert.deepEqual(s.sent[0].payload.mentions,['50222222222@s.whatsapp.net']);assert.equal(s.sent[0].extra.quoted,incoming);
 await c.sendMessage('50212345678@c.us',new LocalMedia('image/png',Buffer.from('img').toString('base64')),{caption:'cap'});assert.equal(s.sent[1].jid,'50212345678@s.whatsapp.net');assert.equal(s.sent[1].payload.caption,'cap');assert.ok(Buffer.isBuffer(s.sent[1].payload.image));
 await c.sendMessage('123@g.us',new LocalMedia('video/mp4',Buffer.from('v').toString('base64'),'a.mp4'),{sendMediaAsDocument:true});assert.ok(s.sent[2].payload.document);assert.equal(s.sent[2].payload.fileName,'a.mp4');
 await assert.rejects(c.sendMessage('123@g.us',new LocalMedia('image/webp','AA=='),{sendMediaAsSticker:true,stickerAudio:{data:'AA',mimetype:'audio/ogg',duration:3}}),/sin navegador.*audio nativo/);
});
test('grupos: participantes con lid y pn, administración, caché y listado',async()=>{
 const {c,sockets}=harness();await c.initialize();open(sockets[0]);const s=sockets[0];
 const chat=await c.getChatById('123@g.us');assert.equal(chat.participants.length,3);const admin=chat.participants.find(p=>p.id._serialized==='50211111111@c.us');assert.ok(admin.isAdmin);assert.ok(admin.ids.includes('111@lid'));
 assert.ok(chat.participants.find(p=>p.ids.includes('999@lid')).isSuperAdmin);
 await chat.removeParticipants(['50222222222@c.us']);assert.deepEqual(s.removed,['123@g.us',['222@lid'],'remove']);await chat.setMessagesAdminsOnly(true);assert.equal(s.setting[1],'announcement');assert.equal(await chat.getInviteCode(),'CODE');
 assert.deepEqual((await c.getChats()).map(g=>g.id._serialized),['1@g.us']);assert.deepEqual(await c.getContactLidAndPhone(['50235029477@c.us']),[{lid:'999@lid',pn:'50235029477@c.us'}]);
});
test('descarga y mensaje citado',async()=>{
 const {c,sockets}=harness();await c.initialize();open(sockets[0]);
 const r=raw({message:{extendedTextMessage:{text:'*DAGIL sticker',contextInfo:{stanzaId:'Q',participant:'111@lid',mentionedJid:['222@lid'],quotedMessage:{imageMessage:{mimetype:'image/jpeg',fileLength:100}}}}}});
 const m=buildMessage(c,r);assert.equal(m.hasQuotedMsg,true);assert.deepEqual(m.mentionedIds,['222@lid']);const q=await m.getQuotedMessage();assert.equal(q.hasMedia,true);const media=await q.downloadMedia();assert.equal(media.mimetype,'image/jpeg');assert.equal(Buffer.from(media.data,'base64').toString(),'media');
});
test('conversión de jids y EXIF de sticker en WebP VP8L simple',()=>{
 assert.equal(toWw('50235029477:7@s.whatsapp.net'),'50235029477@c.us');assert.equal(toWa('1@c.us'),'1@s.whatsapp.net');assert.equal(toWa('5@lid'),'5@lid');
 const vp8l=Buffer.concat([Buffer.from([0x2f]),Buffer.from([0xff,0x01,0x00,0x00]),Buffer.alloc(8)]);const hdr=Buffer.alloc(8);hdr.write('VP8L',0,'ascii');hdr.writeUInt32LE(vp8l.length,4);
 const body=Buffer.concat([Buffer.from('WEBP'),hdr,vp8l]);const riff=Buffer.alloc(8);riff.write('RIFF',0,'ascii');riff.writeUInt32LE(body.length,4);
 const out=webpWithExif(Buffer.concat([riff,body]),'DAGIL','BOT CREADO POR DAGIL');assert.equal(out.toString('ascii',12,16),'VP8X');assert.ok(out[20]&0x08);assert.ok(out.includes(Buffer.from('BOT CREADO POR DAGIL')));assert.equal(out.readUInt32LE(4),out.length-8);
});
