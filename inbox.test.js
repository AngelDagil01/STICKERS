import {test} from 'node:test';import assert from 'node:assert/strict';import {readRecentMessages} from './connection.js';import ww from 'whatsapp-web.js';import {parseCommand,acceptMessage} from './core.js';
test('respaldo lee comandos recientes propios y ajenos sin mensajes antiguos y crea Message real',()=>{
 const now=Math.floor(Date.now()/1000),make=(id,t,fromMe=false)=>({id:{fromMe,remote:'123@g.us',id,_serialized:id},body:'*DAGIL ping',t,type:'chat',from:fromMe?'50235029477@c.us':'123@g.us',to:fromMe?'123@g.us':'50235029477@c.us'});
 const rows=[make('old',now-600),make('friend',now),make('owner',now,true)];global.window={require:()=>({Msg:{getModelsArray:()=>rows}}),WWebJS:{getMessageModel:m=>m}};
 try{const result=readRecentMessages(now-120);assert.equal(result.length,2);for(const data of result){const message=new ww.Message({},data);assert.equal(acceptMessage(message),true);assert.equal(parseCommand(message.body).command,'ping')}}finally{delete global.window}
});
