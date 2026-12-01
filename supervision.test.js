import {test} from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';import ww from 'whatsapp-web.js';import {checkBrowser,retryAllowed} from './supervision.js';
test('diagnóstico rechaza página cerrada y puente de mensajes ausente',async()=>{
 await assert.rejects(checkBrowser({pupPage:{isClosed:()=>true}}),/cerrada/);
 await assert.rejects(checkBrowser({pupPage:{isClosed:()=>false,evaluate:async()=>({injected:true,bridge:false})}}),/recepción/);
 const result=await checkBrowser({pupPage:{isClosed:()=>false,evaluate:async()=>({injected:true,bridge:true,groupsLoaded:4})}});assert.equal(result.groupsLoaded,4);
});
test('diagnóstico no espera indefinidamente a Chromium',async()=>{await assert.rejects(checkBrowser({pupPage:{isClosed:()=>false,evaluate:()=>new Promise(()=>{})}},15),/dejó de responder/)});
test('recuperación se limita a tres intentos y renueva la ventana',()=>{assert.equal(retryAllowed([1,2,3],100).allowed,false);assert.equal(retryAllowed([1,2,3],600004).allowed,true)});
test('el manejador real de la biblioteca captura navegación destruida sin promesa no manejada',async()=>{
 const client=new ww.Client();const page=new EventEmitter();page.evaluate=async()=>{throw Error('Execution context was destroyed')};client.pupPage=page;
 client._registerFramenavigatedHandler();client._registerFramenavigatedHandler();assert.equal(page.listenerCount('framenavigated'),1);
 const error=new Promise(resolve=>client.once('dagil_browser_error',resolve));page.emit('framenavigated',{parentFrame:()=>null,url:()=> 'https://web.whatsapp.com/'});assert.match((await error).message,/context was destroyed/);
});
