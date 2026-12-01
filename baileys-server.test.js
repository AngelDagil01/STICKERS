import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {EventEmitter} from 'node:events';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bs-'));process.env.ADMIN_PASSWORD='prueba-baileys-123456';process.env.DATA_DIR=dir;process.env.WHATSAPP_ENGINE='baileys';
const {handle,db,states,installSender,clients}=await import('./server.js');const {BaileysClient}=await import('./baileys.js');
const n='50235029477',sent=[];let setting;
const sock={ev:new EventEmitter(),user:{id:n+':1@s.whatsapp.net',lid:'999:1@lid'},sendMessage:async(jid,payload)=>{sent.push({jid,payload});return {key:{id:'O'+sent.length,remoteJid:jid,fromMe:true},message:{},messageTimestamp:1}},
 groupMetadata:async jid=>({id:jid,subject:'G',participants:[{id:'111@lid',phoneNumber:'50211111111@s.whatsapp.net',admin:'admin'},{id:'222@lid',phoneNumber:'50222222222@s.whatsapp.net'},{id:'999@lid',phoneNumber:n+'@s.whatsapp.net',admin:'superadmin'}]}),groupSettingUpdate:async(...a)=>{setting=a},end(){}};
const c=new BaileysClient({number:n,authDir:dir,deps:{DisconnectReason:{},authState:async()=>({state:{creds:{},keys:{}},saveCreds(){}}),makeSocket:()=>sock,downloadMedia:async()=>Buffer.alloc(0)}});
await c.initialize();sock.ev.emit('connection.update',{connection:'open'});installSender(c,n);clients.set(n,c);states.get(n).status='conectado';
const incoming=(chat,body,o={})=>{const msgs=[];c.once('message_create',m=>msgs.push(m));sock.ev.emit('messages.upsert',{type:'notify',messages:[{key:{id:'I'+Math.random(),remoteJid:chat,fromMe:!!o.fromMe,participant:chat.endsWith('@g.us')&&!o.fromMe?(o.from||'222@lid'):undefined},message:{conversation:body},messageTimestamp:Math.floor(Date.now()/1000)}]});return msgs[0]};
const total=()=>sent.length;
test('respuesta con retrato y firma, en grupo y en privado lid',async()=>{
 db.groups['500@g.us']={enabled:true,primary:n,commands:{},permissions:{}};db.groups['777@lid']={enabled:true,primary:n,commands:{},permissions:{}};
 await handle(c,n,incoming('500@g.us','*DAGIL ping'));const r=sent.at(-1);assert.equal(r.jid,'500@g.us');assert.ok(r.payload.image,'retrato adjunto');assert.match(r.payload.caption,/Pong/);assert.match(r.payload.caption,/SOY ESAU UN BOT IGNORANTE HAHAAHA\nBOT CREADO POR DAGIL/);
 await handle(c,n,incoming('777@lid','*DAGIL ping'));assert.equal(sent.at(-1).jid,'777@lid');
});
test('grupo no habilitado, bot no principal y switch por comando no responden o bloquean',async()=>{
 const before=total();await handle(c,n,incoming('501@g.us','*DAGIL ping'));assert.equal(total(),before);
 db.groups['502@g.us']={enabled:true,primary:'50245502314',commands:{},permissions:{}};await handle(c,n,incoming('502@g.us','*DAGIL ping'));assert.equal(total(),before);
 db.groups['503@g.us']={enabled:true,primary:n,commands:{ping:false},permissions:{}};await handle(c,n,incoming('503@g.us','*DAGIL ping'));assert.match(sent.at(-1).payload.caption,/desactivada/);
});
test('administración solo para el número vinculado, incluso si el autor es admin del grupo',async()=>{
 db.groups['504@g.us']={enabled:true,primary:n,commands:{},permissions:{}};
 await handle(c,n,incoming('504@g.us','*DAGIL cerrar',{from:'111@lid'}));assert.match(sent.at(-1).payload.caption,/Solo el número vinculado|solo la puede usar/i);assert.equal(setting,undefined);
 await handle(c,n,incoming('504@g.us','*DAGIL cerrar',{fromMe:true}));assert.deepEqual(setting,['504@g.us','announcement']);
});
test('mensajes antiguos no se responden',async()=>{
 const before=total();const old=incoming('500@g.us','*DAGIL ping');old.timestamp=Math.floor(Date.now()/1000)-600;await handle(c,n,old);assert.equal(total(),before);
});
fs.rmSync(dir,{recursive:true,force:true});
