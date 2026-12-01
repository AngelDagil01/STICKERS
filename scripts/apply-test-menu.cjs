const fs=require('node:fs');
function patch(file,changes){let s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_V79 */'))return;for(const [a,b] of changes){if(!s.includes(a))throw Error('Ancla ausente '+file+': '+a);s=s.replace(a,b)}fs.writeFileSync(file,s+'\n/* DAGIL_V79 */\n')}
patch('server.js',[
 ["await c.sendMessage(id,'Prueba de envío DAGIL. El bot puede enviar mensajes a este chat.');res.json({ok:true})", "if(!commandAllowed(g,'menu',false))throw Error('Activa el comando menu en este chat');const isGroup=id.endsWith('@g.us'),isOwner=id===c.info?.wid?._serialized||id===c.info?.lid;if(g.branding?.showPhoto!==false&&c.sendChoices){try{await c.sendMessage(id,'✅ Prueba de envío. Elige una opción en el menú siguiente.')}catch(e){log(g.primary,'retrato de prueba',e.message)}}await interactiveMenu({args:[],g,isOwner,isGroup,reply:t=>c.sendMessage(id,t),choices:(title,rows)=>c.sendChoices?c.sendChoices(id,'✅ Prueba de envío · Selecciona una opción\\n'+title,rows):null});res.json({ok:true})"]
]);
patch('baileys.js',[
 ["const text=title+'\\n\\n'+rows.map(r=>r.id).join('\\n');", "const name=this.chatBrandName?.(to)||'DAGIL';const text=title.replace(/\\bDAGIL BOT\\b/g,()=>name+' BOT')+'\\n\\n'+rows.map(r=>r.title+' · '+r.id).join('\\n');"],
 ["flow=p.id||p.selected_row_id||p.selectedRowId||p.button_id||p.selected_id", "flow=p.id||p.selected_row_id||p.selectedRowId||p.button_id||p.selected_id||p.selectedId"],
]);
patch('public/app.js',[["Enviar prueba con retrato","Enviar prueba con menú"],["WhatsApp aceptó el envío de prueba. Revisa el chat.","WhatsApp aceptó el envío del menú de prueba. Revisa el chat."]]);
console.log('V7.10: selector original V7.4 restaurado; prueba con retrato separado.');
