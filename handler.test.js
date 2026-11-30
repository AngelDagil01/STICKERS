import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dagil-handler-'));process.env.ADMIN_PASSWORD='solo-pruebas-12345678';process.env.DATA_DIR=dir;const {handle,db,states}=await import('./server.js');
test('flujo real del handler: kick solo propio, switches y grupo principal',async()=>{
 const n='50235029477',group='123@g.us',owner=n+'@c.us',member='222@c.us',victim='333@c.us',sent=[];let kicks=0;
 const chat={participants:[{id:{_serialized:owner},isAdmin:true},{id:{_serialized:member},isAdmin:true},{id:{_serialized:victim},isAdmin:false}],removeParticipants:async ids=>{assert.deepEqual(ids,[victim]);kicks++}};
 const c={info:{wid:{_serialized:owner}},sendMessage:async(to,text)=>{assert.equal(to,group);sent.push(text)}};
 states.get(n).status='conectado';db.groups[group]={enabled:true,primary:n,warnings:{},permissions:{games:false}};
 let id=0;const msg=(body,fromMe,author=member)=>({body,fromMe,author,from:fromMe?owner:group,to:fromMe?group:owner,timestamp:Date.now()/1000,id:{_serialized:String(++id)},mentionedIds:[victim],getChat:async()=>chat});
 await handle(c,n,msg('*DAGIL kick @victima',false));assert.equal(kicks,0);assert.match(sent.at(-1),/número vinculado/);
 await handle(c,n,msg('*DAGIL kick @victima',true));assert.equal(kicks,1);
 await handle(c,n,msg('*DAGIL dado',false,'444@c.us'));assert.match(sent.at(-1),/desactivada/);
 db.groups[group].primary='50245502314';await handle(c,n,msg('*DAGIL kick @victima',true));assert.equal(kicks,1);
 fs.rmSync(dir,{recursive:true,force:true});
});
