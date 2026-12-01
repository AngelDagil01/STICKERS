const fs=require('node:fs');
function patch(file,fn){const s=fs.readFileSync(file,'utf8');if(s.includes('DAGIL_V711_FINAL'))return;fs.writeFileSync(file,fn(s)+(file.endsWith('.html')?'\n<!-- DAGIL_V711_FINAL -->':'\n/* DAGIL_V711_FINAL */\n'))}
function rep(s,a,b){if(!s.includes(a))throw Error('Ancla ausente: '+a);return s.replace(a,b)}
// Restaurar menú y relé originales de V7.4. No aplicar apply-reception ni apply-test-menu anteriores.
patch('public/index.html',s=>rep(s,'<script src="/app.js"></script><script src="/branding.js"></script>','<script src="/branding.js?v=711"></script><script src="/app.js?v=711"></script>'));
patch('public/app.js',s=>{
 s=rep(s,';filterChats()}catch(e){toast(e.message)}finally{loadingGroups=false',';window.dagilMountBranding(groups);filterChats()}catch(e){toast(e.message)}finally{loadingGroups=false');
 s=rep(s,'Enviar prueba con retrato','Enviar prueba con menú');
 s=rep(s,"toast('WhatsApp aceptó el envío de prueba. Revisa el chat.')","toast('Prueba enviada. Revisa el selector o usa los comandos del mensaje.')");
 return s;
});
patch('core.js',s=>rep(s,'.match(/^\\*dagil(?:\\s+([\\s\\S]*))?$/i)','.match(/^\\*dagil\\*?(?:\\s+([\\s\\S]*))?$/i)'));
patch('baileys.js',s=>{
 s=rep(s,'lid:me.lid?toWw(me.lid):null','lid:(me.lid||state.creds?.me?.lid)?toWw(me.lid||state.creds.me.lid):null');
 s=rep(s,"if(this.sock!==sock||type!=='notify')return;for(const raw of messages)this.onRaw(raw)","if(this.sock!==sock||!['notify','append'].includes(type))return;for(const raw of messages){if(type==='append'&&(!/^\\*dagil(?:\\*|\\s|$)/i.test(contentOf(raw.message).body.trim())||Math.abs(Date.now()/1000-num(raw.messageTimestamp))>30))continue;this.onRaw(raw)}");
 // Retain the original V7.4 selector payload, additionalNodes and reply IDs; add only diagnostics and a deadline.
 s=rep(s,"await sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:","await withTimeout(sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:");
 s=rep(s,"attrs:{biz_bot:'1'}}]:[])]});return msg;","attrs:{biz_bot:'1'}}]:[])]}),15000,'WhatsApp no confirmó el selector');return msg;");
 s=rep(s,"async getContactLidAndPhone(ids){","async resolvePhoneForLid(id){if(!id?.endsWith('@lid'))return null;const map=this.sock?.signalRepository?.lidMapping;if(!map?.getPNForLID)return null;try{const pn=await withTimeout(map.getPNForLID(toWa(id)),2500,'Sin alias');return pn?toWw(pn):null}catch{return null}}\n async getContactLidAndPhone(ids){");
 return s;
});
patch('server.js',s=>{
 s=rep(s,"version:'7.0.0'","version:'7.11.0'");
 // Same transport as before, but map the private chat's LID to its already-configured phone ID.
 s=rep(s,"if(msg.chatAlt&&msg.from?.endsWith?.('@lid')&&msg.chatAlt.endsWith('@c.us')&&db.groups[msg.chatAlt]&&!db.chatAliases?.[n+':'+msg.from]){db.chatAliases??={};db.chatAliases[n+':'+msg.from]=msg.chatAlt;save()}",`const rawChat=msg.fromMe?msg.to:msg.from;
  if(rawChat?.endsWith('@lid')&&(parseCommand(msg.body)||msg.hasMedia)){
   const pn=msg.chatAlt?.endsWith('@c.us')?msg.chatAlt:rawChat===c.info?.lid?n+'@c.us':await c.resolvePhoneForLid?.(rawChat);
   if(pn?.endsWith('@c.us')&&db.groups[pn]&&db.chatAliases?.[n+':'+rawChat]!==pn){db.chatAliases??={};db.chatAliases[n+':'+rawChat]=pn;save()}
  }`);
 s=rep(s,"const g=db.groups[groupId];if(!g?.enabled||chosenBot(g,ready())!==n)return;","const g=db.groups[groupId];if(!g?.enabled||chosenBot(g,ready())!==n){if(activation){const why=!g?'Chat no configurado; añade o activa el contacto correcto.':!g.enabled?'Bot desactivado en este chat.':'El chat tiene otro bot principal.';states.get(n).commandError=why;log(n,'comando omitido',why)}return;}");
 // Send a known-good text/portrait menu before the native selector for tests and self-chat.
 const helper=`async function deliverMenu(c,n,id,g,isOwner,args=[],test=false){
  const self=id===n+'@c.us'||id===c.info?.wid?._serialized||id===c.info?.lid;
  const reply=t=>c.sendMessage(id,t);
  return interactiveMenu({args,g,isOwner,isGroup:id.endsWith('@g.us'),reply,choices:async(title,rows)=>{
   if(!c.sendChoices)return null;
   if(test||self){const preview=(test?'✅ Prueba de envío.\\n':'')+title+'\\n\\n'+rows.map(r=>r.title+'\\n'+r.id).join('\\n')+'\\n\\nSi no aparece Elegir opción, escribe uno de los comandos.';await reply(preview)}
   try{const sent=await c.sendChoices(id,title,rows);states.get(n).lastReplyAt=Date.now();states.get(n).sendError=null;return sent}catch(e){states.get(n).sendError='Selector: '+e.message;log(n,'selector fallido',e.message);if(test||self)return {fallback:true};return null}
  }});
}
`;
 s=rep(s,"app.post('/api/test',",helper+"app.post('/api/test',");
 s=rep(s,"await c.sendMessage(id,'Prueba de envío DAGIL. El bot puede enviar mensajes a este chat.');res.json({ok:true})","if(!commandAllowed(g,'menu',false))throw Error('Activa el comando menu en este chat');await deliverMenu(c,g.primary,id,g,id===g.primary+'@c.us',[],true);res.json({ok:true})");
 s=rep(s,"if(q==='menu')return interactiveMenu({args,g,isOwner,isGroup,reply,choices:(title,rows)=>c.sendChoices?c.sendChoices(groupId,title,rows):null});","if(q==='menu')return deliverMenu(c,n,groupId,g,isOwner,args);");
 return s;
});
console.log('V7.11: interfaz restaurada, selector V7.4, prueba utilizable y alias de contactos.');
