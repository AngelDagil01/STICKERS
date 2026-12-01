const fs=require('node:fs');
function patch(file,changes){let s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_V78 */'))return;for(const [a,b] of changes){if(!s.includes(a))throw Error('Ancla ausente '+file+': '+a);s=s.replace(a,b)}fs.writeFileSync(file,s+'\n/* DAGIL_V78 */\n')}
patch('baileys.js',[
 ["if(this.sock!==sock||type!=='notify')return;for(const raw of messages)this.onRaw(raw)","if(this.sock!==sock||!['notify','append'].includes(type))return;for(const raw of messages){if(type==='append'&&(!/^\\*?dagil(?:\\*|\\s|$)/i.test(contentOf(raw.message).body.trim())||Date.now()/1000-num(raw.messageTimestamp)>30))continue;this.onRaw(raw)}"],
 ["const action=selected||flow;", "const action=selected||flow;"],
 ["flow=JSON.parse(m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson||'{}').id", "const p=JSON.parse(m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson||'{}');flow=p.id||p.selectedRowId||p.selectedId"],
 ["const text=title+'\\n\\n'+rows.map(r=>r.title+' · '+r.id).join('\\n');", "const text=title+'\\n\\n'+rows.map(r=>r.id).join('\\n');"]
]);
patch('core.js',[[".match(/^\\*dagil(?:\\s+([\\s\\S]*))?$/i)",".match(/^\\*?dagil\\*?(?:\\s+([\\s\\S]*))?$/i)"]]);
patch('server.js',[
 ["if(msg.chatAlt&&msg.from?.endsWith?.('@lid')&&msg.chatAlt.endsWith('@c.us')&&db.groups[msg.chatAlt]&&!db.chatAliases?.[n+':'+msg.from]){db.chatAliases??={};db.chatAliases[n+':'+msg.from]=msg.chatAlt;save()}","const rawChat=msg.fromMe?msg.to:msg.from;if(msg.chatAlt&&rawChat?.endsWith('@lid')&&msg.chatAlt.endsWith('@c.us')&&db.groups[msg.chatAlt]&&db.chatAliases?.[n+':'+rawChat]!==msg.chatAlt){db.chatAliases??={};db.chatAliases[n+':'+rawChat]=msg.chatAlt;save()}"],
 ["if(states.get(n)?.status!=='conectado')return;\n const observed=", "if(states.get(n)?.status!=='conectado')return;\n const observed="],
 ["const g=db.groups[groupId];if(!g?.enabled||chosenBot(g,ready())!==n)return;", "const g=db.groups[groupId];if(!g?.enabled||chosenBot(g,ready())!==n){if(activation)log(n,'comando no autorizado',!g?'chat sin configurar':!g.enabled?'chat desactivado':'otro bot principal');return;}"]
]);
