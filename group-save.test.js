import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dagil-save-'));process.env.ADMIN_PASSWORD='prueba-guardado-123456';process.env.DATA_DIR=dir;const {app,clients,states,knownGroups}=await import('./server.js');
test('guardar no consulta WhatsApp; persiste switches y rechaza grupos no observados',async()=>{
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 try{const login=await fetch(base+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:process.env.ADMIN_PASSWORD})});const cookie=login.headers.get('set-cookie').split(';')[0];const n='50235029477',id='123@g.us';let queried=false;clients.set(n,{getChatById:()=>{queried=true;return new Promise(()=>{})}});states.get(n).status='conectado';knownGroups.set(id,{numbers:[n],at:Date.now()});
 const post=body=>fetch(base+'/api/group',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(2000)});
 const r=await post({id,primary:n,enabled:true,permissions:{games:false,stickers:true}});assert.equal(r.status,200);assert.equal(queried,false);const saved=JSON.parse(fs.readFileSync(path.join(dir,'state.json')));assert.equal(saved.groups[id].enabled,true);assert.equal(saved.groups[id].permissions.games,false);
 assert.equal((await post({id:'456@g.us',primary:n,enabled:true})).status,400);
 knownGroups.set(id,{numbers:['otra'],at:Date.now()});assert.equal((await post({id,primary:n,enabled:true})).status,400);
 knownGroups.set(id,{numbers:[n],at:Date.now()-1800001});assert.equal((await post({id,primary:n,enabled:true})).status,400);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));clients.clear();fs.rmSync(dir,{recursive:true,force:true})}
});
