const fs=require('node:fs');
function patch(file,changes){let s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_V79 */'))return;for(const [a,b] of changes){if(!s.includes(a))throw Error('Ancla ausente '+file+': '+a);s=s.replace(a,b)}fs.writeFileSync(file,s+'\n/* DAGIL_V79 */\n')}
patch('server.js',[
 ["c.chatBrandName=to=>db.groups[to]?.branding?.name;", "c.chatBrandName=to=>db.groups[to]?.branding?.name;c.chatMenuAvatar=to=>{const b=db.groups[to]?.branding||{};return b.showPhoto===false?null:b.photo?new MessageMedia('image/jpeg',b.photo.split(',')[1],'bot.jpg'):avatar};"],
 ["await c.sendMessage(id,'Prueba de envío DAGIL. El bot puede enviar mensajes a este chat.');res.json({ok:true})", "if(!commandAllowed(g,'menu',false))throw Error('Activa el comando menu en este chat');const isGroup=id.endsWith('@g.us'),isOwner=id===c.info?.wid?._serialized||id===c.info?.lid;await interactiveMenu({args:[],g,isOwner,isGroup,reply:t=>c.sendMessage(id,t),choices:(title,rows)=>c.sendChoices?c.sendChoices(id,'✅ Prueba de envío · Selecciona una opción\\n'+title,rows):null});res.json({ok:true})"]
]);
patch('baileys.js',[
 ["const text=title+'\\n\\n'+rows.map(r=>r.id).join('\\n');", "const name=this.chatBrandName?.(to)||'DAGIL';const text=title.replace(/\\bDAGIL BOT\\b/g,()=>name+' BOT')+'\\n\\n'+rows.map(r=>r.title+' · '+r.id).join('\\n');let header={hasMediaAttachment:false};const portrait=this.chatMenuAvatar?.(to);if(portrait){try{const media=await withTimeout(b.prepareWAMessageMedia({image:Buffer.from(portrait.data,'base64')},{upload:sock.waUploadToServer}),15000,'No se pudo adjuntar imagen al menú');if(media.imageMessage)header={hasMediaAttachment:true,imageMessage:media.imageMessage}}catch(e){this.logger('menú sin imagen',e.message)}}"],
 ["interactiveMessage:{body:{text},footer:", "interactiveMessage:{header,body:{text},footer:"],
 ["flow=p.id||p.selected_row_id||p.selectedRowId||p.button_id||p.selected_id", "flow=p.id||p.selected_row_id||p.selectedRowId||p.button_id||p.selected_id||p.selectedId"],
 ["this.sent.add(msg.key.id);await sock.relayMessage(jid,msg.message,{messageId:msg.key.id});return msg;", "this.sent.add(msg.key.id);try{await sock.relayMessage(jid,msg.message,{messageId:msg.key.id});return msg}catch(e){this.sent.delete(msg.key.id);throw e}"]
]);
patch('public/app.js',[["Enviar prueba con retrato","Enviar prueba con menú"],["WhatsApp aceptó el envío de prueba. Revisa el chat.","WhatsApp aceptó el envío del menú de prueba. Revisa el chat."]]);
console.log('V7.9: prueba con menú interactivo y foto opcional.');
