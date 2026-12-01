import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dagil-contact-api-'));process.env.ADMIN_PASSWORD='prueba-contacto-123456';process.env.DATA_DIR=dir;const {app,clients,states,db}=await import('./server.js');
test('contactos y comandos individuales se guardan en API sin enviar mensajes',async()=>{
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 try{const login=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:process.env.ADMIN_PASSWORD})}),cookie=login.headers.get('set-cookie').split(';')[0];const post=(route,body)=>fetch(base+'/api/'+route,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});const n='50235029477';let sends=0;clients.set(n,{sendMessage:()=>{sends++},getChats:async()=>[]});states.get(n).status='conectado';
 assert.equal((await post('contact',{phone:'50287654321',primary:n,name:'Amiga'})).status,200);const id='50287654321@c.us';assert.equal(db.groups[id].enabled,false);assert.equal(sends,0);
 assert.equal((await post('group',{id,primary:n,enabled:true,commands:{sticker:false,ping:true,kick:false}})).status,200);const saved=JSON.parse(fs.readFileSync(path.join(dir,'state.json')));assert.equal(saved.groups[id].commands.sticker,false);assert.equal(saved.groups[id].commands.ping,true);
 const list=await (await fetch(base+'/api/groups',{headers:{cookie}})).json();assert.equal(list.groups[0].id,id);assert.equal(list.groups[0].isGroup,false);
 assert.equal((await post('group',{id:'123@newsletter',primary:n,enabled:true})).status,400);assert.equal(sends,0);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));clients.clear();fs.rmSync(dir,{recursive:true,force:true})}
});
