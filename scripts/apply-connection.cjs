const fs=require('node:fs');
function patch(file, changes){let s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_CONNECTION_V77 */'))return;for(const [a,b] of changes){if(!s.includes(a))throw Error('Ancla ausente en '+file+': '+a);s=s.replace(a,b)}fs.writeFileSync(file,s+'\n/* DAGIL_CONNECTION_V77 */\n')}
patch('baileys.js',[
 ["this.sock=null;this.info=null;this.closed=false;", "this.sock=null;this.info=null;this.socketOpen=false;this.closed=false;"],
 ["if(u.connection==='open'){opened=true;", "if(u.connection==='open'){opened=true;this.socketOpen=true;"],
 ["if(u.receivedPendingNotifications&&this.info)this.emit('ready');", "if(u.receivedPendingNotifications&&this.socketOpen&&this.info)this.emit('ready');"],
 ["if(this.sock!==sock)return;this.sock=null;try", "if(this.sock!==sock)return;this.socketOpen=false;this.info=null;this.sock=null;try"],
 ["async destroy(){this.closed=true;", "async destroy(){this.closed=true;this.socketOpen=false;this.info=null;"],
 ["if(!this.sock||!this.info)throw Error('WhatsApp no está conectado')", "if(!this.sock||!this.socketOpen||!this.info)throw Error('WhatsApp no está conectado')"]
]);
patch('server.js',[
 ["readyTimer=setTimeout(()=>c.emit('ready'),20000);readyTimer.unref()", "if(c.socketOpen&&current())c.emit('ready')"],
 ["clearTimeout(readyTimer);if(!current()||s.status==='conectado'||!c.info)return;", "clearTimeout(readyTimer);if(!current()||s.status==='conectado'||!c.socketOpen||!c.info)return;"],
 ["c.on('reconnecting',(delay,reason)=>{if(!current())return;", "c.on('reconnecting',(delay,reason)=>{clearTimeout(readyTimer);if(!current())return;"],
 ["if(!c.sock||!c.info)throw Error('Baileys no tiene un socket abierto')", "if(!c.sock||!c.socketOpen||!c.info)throw Error('Baileys no tiene un socket abierto')"]
]);
console.log('V7.7: conexión confirmada al abrir el socket autenticado; no se borran credenciales.');
