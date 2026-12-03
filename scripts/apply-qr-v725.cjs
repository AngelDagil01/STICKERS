const fs=require('node:fs');
function patch(file,fn){const s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_QR_V725 */'))return;fs.writeFileSync(file,fn(s)+'\n/* DAGIL_QR_V725 */\n')}
function rep(s,a,b){if(!s.includes(a))throw Error('V7.25 ancla ausente: '+a);return s.replace(a,b)}
patch('baileys.js',s=>{
 s=rep(s,"sock.ev.on('creds.update',()=>Promise.resolve(saveCreds()).catch(e=>this.logger('error al guardar credenciales',e.message)));", "sock.ev.on('creds.update',()=>{if(this.closed||this.sock!==sock)return;this.credentialWrite=Promise.resolve(this.credentialWrite).then(()=>saveCreds()).catch(e=>this.logger('error al guardar credenciales',e.message));});");
 s=rep(s,"if(code===reasons.loggedOut){", "if(code!=null&&code===reasons.loggedOut){");
 return s;
});
patch('server.js',s=>{
 s=rep(s,'async function startBaileys(n){',`const qrResetAttempts=new Set();
async function startBaileys(n){`);
 s=rep(s,"c.on('open',async()=>{if(!current())return;const actual=", "c.on('open',async()=>{if(!current())return;qrResetAttempts.delete(n);const actual=");
 const original="c.on('disconnected',(reason,info)=>{clearTimeout(readyTimer);fatal(info?.fatal===false?'error':'desconectado',reason==='LOGOUT'?'WhatsApp cerró la sesión de este dispositivo. La sesión local no se borró; vuelve a vincular escaneando un QR nuevo desde el panel.':String(reason).slice(0,200)).catch(()=>{})});";
 return rep(s,original,`c.on('disconnected',(reason,info)=>{
 clearTimeout(readyTimer);
 if(reason!=='LOGOUT'){fatal(info?.fatal===false?'error':'desconectado',String(reason).slice(0,200)).catch(()=>{});return;}
 if(!current()||c.dagilResetting)return;c.dagilResetting=true;
 (async()=>{
  Object.assign(s,{status:'recuperando',qr:null,code:null,error:'Sesión invalidada por WhatsApp; preparando nuevo QR.',updatedAt:Date.now()});
  await c.destroy();await c.credentialWrite;
  if(!current()||states.get(n)!==s)return;
  if(!numbers.includes(n)||!/^\\d{7,15}$/.test(n))throw Error('Número inválido para reiniciar credenciales');
  // Only confirmed LOGOUT; no reset for temporary disconnects or other accounts.
  const dir=path.resolve(dataDir,'baileys',n);
  fs.rmSync(dir,{recursive:true,force:true});
  clients.delete(n);
  if(qrResetAttempts.has(n)){Object.assign(s,{status:'desconectado',error:'WhatsApp volvió a cerrar la vinculación. Pulsa Iniciar conexión para solicitar otro QR.'});return;}
  qrResetAttempts.add(n);
  const t=setTimeout(()=>{reconnectTimers.delete(n);if(states.get(n)===s&&!clients.has(n))start(n)},1500);t.unref();reconnectTimers.set(n,t);
 })().catch(e=>fatal('error','No se pudo preparar el QR: '+String(e.message).slice(0,180)).catch(()=>{}));
});`);
});
console.log('V7.25: regeneración de QR después de LOGOUT confirmado.');
