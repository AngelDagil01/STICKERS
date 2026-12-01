import {test} from 'node:test';import assert from 'node:assert/strict';import {readGroupDirectory,readGroupSnapshot,collectGroups} from './connection.js';
test('lectura ligera no serializa chats ni actualiza metadatos o mensajes',async()=>{
 const id='123@g.us',chat={id:{$1:id},formattedTitle:'Grupo Prueba',groupMetadata:{participants:{getModelsArray:()=>[{id:{_serialized:'x@c.us'},isAdmin:true}]}},serialize:()=>{throw Error('no serializar')}};
 global.window={require:key=>{assert.equal(key,'WAWebCollections');return {Chat:{get:()=>chat,getModelsArray:()=>[chat,{id:{_serialized:'x@c.us'}}]}}}};
 try{const rows=readGroupDirectory();assert.equal(rows.length,2);assert.equal(rows[1].isGroup,false);assert.equal(rows[0].name,'Grupo Prueba');const snapshot=readGroupSnapshot(id);assert.equal(snapshot.groupMetadata.participants[0].isAdmin,true);
 let expensive=false;const result=await collectGroups([['n',{getChats:()=>{expensive=true;throw Error('bloqueado')},pupPage:{evaluate:async fn=>fn()}}]],50);assert.equal(expensive,false);assert.equal(result.groups[0].id,id);
 }finally{delete global.window}
});
