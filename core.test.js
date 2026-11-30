import {test} from 'node:test';import assert from 'node:assert/strict';import {parseCommand,chosenBot,configGroup,signed,styled,signature} from './core.js';
test('no interpreta mensajes normales como comandos',()=>{assert.equal(parseCommand('hola'),null);assert.deepEqual(parseCommand('*DaGiL PPT piedra'),{command:'ppt',args:['piedra']})});test('un solo bot responde y no toma relevo si el principal no está',()=>{assert.equal(chosenBot({primary:'a'},['a','b']),'a');assert.equal(chosenBot({primary:'a'},['b']),null);assert.equal(chosenBot({},['b','a']),'a')});test('grupos desactivados por defecto y configuración persistente',()=>{let db={groups:{}};let g=configGroup(db,'x');assert.equal(g.enabled,false);g.enabled=true;assert.equal(configGroup(db,'x').enabled,true)});

test('DAGIL admite mayúsculas, menú por defecto y rechaza prefijos parecidos',()=>{
 for(const text of ['*dagil','*DAGIL','*Dagil'])assert.equal(parseCommand(text).command,'menu');
 assert.equal(parseCommand('*DAGILsticker'),null);assert.equal(parseCommand('#menu'),null);
 assert.deepEqual(parseCommand('*DAGIL STICKER'),{command:'sticker',args:[]});
});
test('firma exacta una sola vez y personalidad variable',()=>{
 const once=signed('Hola');assert.equal(signed(once),once);
 assert.equal(once.split('BOT CREADO POR DAGIL').length,2);
 assert.ok(styled('Menú',()=>0).endsWith(signature));
 assert.notEqual(styled('Menú',()=>0),styled('Menú',()=>0.7));
});
