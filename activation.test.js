import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dagil-activate-'));process.env.ADMIN_PASSWORD='prueba-activar-123456';process.env.DATA_DIR=dir;const {handle,db,states,knownGroups}=await import('./server.js');
test('solo la cuenta propia activa un grupo sin depender de getChats ni getChat',async()=>{
 const n='50235029477',id='998@g.us',sent=[];states.get(n).status='conectado';let sequence=0;
 const c={info:{wid:{_serialized:n+'@c.us'}},sendMessage:async(to,text)=>{assert.equal(to,id);sent.push(text)},pupPage:{evaluate:async(fn,group)=>({id:{_serialized:group},isGroup:true,groupMetadata:{participants:[]}})}};
 const msg=(body,own)=>({body,fromMe:own,from:own?n+'@c.us':id,to:own?id:n+'@c.us',author:'other@c.us',timestamp:Date.now()/1000,id:{_serialized:'activate'+(++sequence)},getChat:()=>{throw Error('consulta pesada prohibida')}});
 await handle(c,n,msg('*DAGIL activar',false));assert.equal(db.groups[id],undefined);assert.equal(sent.length,0);
 await handle(c,n,msg('*DaGiL activar',true));assert.equal(db.groups[id].enabled,true);assert.equal(db.groups[id].primary,n);assert.equal(knownGroups.get(id).numbers[0],n);assert.match(sent.at(-1),/activado/);
 await handle(c,n,msg('*DAGIL ping',true));assert.match(sent.at(-1),/Pong/);
 assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'state.json'))).groups[id].enabled,true);
 fs.rmSync(dir,{recursive:true,force:true});
});
