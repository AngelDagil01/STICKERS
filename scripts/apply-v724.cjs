const fs=require('node:fs');function patch(f,fn){const s=fs.readFileSync(f,'utf8');if(s.includes('/* DAGIL_V724 */'))return;fs.writeFileSync(f,fn(s)+'\n/* DAGIL_V724 */\n')}function rep(s,a,b){if(!s.includes(a))throw Error('V7.24 ancla ausente: '+a);return s.replace(a,b)}
patch('commands.js',s=>rep(s,'export const aliases=',`commands.push({id:'ver',label:'Solicitar reenvío voluntario',groupOnly:true},{id:'antiver',label:'Permitir solicitudes de reenvío',groupOnly:true},{id:'antidelete',label:'Avisos voluntarios de borrado',groupOnly:true},{id:'consentir',label:'Consentimiento para avisos',groupOnly:true});\nexport const aliases=`));
patch('core.js',s=>{s=rep(s,"const match=String(text||'')","if(/^\\.ver(?:\\s|$)/i.test(String(text||'').trim()))text=String(text).trim().replace(/^\\.ver/i,'*DAGIL ver');\n const match=String(text||'')");return rep(s,"'link','todos'].includes(q))return 'owner'","'link','todos','antiver'].includes(q)||q==='antidelete')return 'owner'")});
patch('baileys.js',s=>{s="import {rememberNotice,revokeNotice} from './consent-v724.js';\n"+s;s=rep(s,'  this.recent.set(raw.key.id,raw);',`  const protocol=raw.message?.protocolMessage;
  if(protocol?.type===0&&protocol.key?.id){revokeNotice(this.number,protocol.key,(chat,author)=>!!this.noticeAllowed?.(chat,author),(chat,text)=>this.sendMessage(chat,text,{dagilCompact:true})).catch(e=>this.logger('aviso borrado',e.message));return;}
  rememberNotice(this.number,raw,(chat,author)=>!!this.noticeAllowed?.(chat,author));
  this.recent.set(raw.key.id,raw);`);return s});
patch('server.js',s=>{s="import {viewRequest,clearNotices} from './consent-v724.js';\n"+s;s=rep(s,"version:'7.23.0'","version:'7.24.0'");s=rep(s,'c.acceptPending=msg=>{',`c.noticeAllowed=(chat,author)=>{const g=db.groups[chat];return !!(g?.enabled&&g.primary===n&&g.antidelete==='on'&&g.commands?.antidelete!==false&&g.noticeConsent?.[author]===true)};c.acceptPending=msg=>{`);s=rep(s,"if(q==='imagen')return imageCommand",`if(['ver','antiver','antidelete','consentir'].includes(q)){
  const compact=t=>c.sendMessage(groupId,t,{dagilCompact:true});if(!isGroup)return compact('Solo disponible en grupos.');const mode=String(args[0]||'').toLowerCase();
  if(q==='ver')return viewRequest({account:n,chat:groupId,sender,msg,args,reply:compact,enabled:g.antiver==='on'});
  if(!['on','off'].includes(mode))return compact('Uso: *DAGIL '+q+' on/off');
  if(q==='consentir'){g.noticeConsent??={};if(mode==='on')g.noticeConsent[sender]=true;else{delete g.noticeConsent[sender];clearNotices(n,groupId,sender)}save();return compact(mode==='on'?'Autorizaste avisos de borrado de tus propios mensajes. No se guarda contenido.':'Consentimiento retirado.');}
  if(!isOwner)return compact('Solo el número vinculado puede modificar este ajuste.');g[q]=mode;if(q==='antidelete'&&mode==='off')clearNotices(n,groupId);save();return compact(q+' '+mode+' · '+(q==='antidelete'?'Cada miembro debe autorizar con *DAGIL consentir on.':'El remitente siempre decide si reenvía.'));
 }
 if(q==='imagen')return imageCommand`);return s});
patch('interactive.js',s=>rep(s,"utilidades:['ping'","utilidades:['ver','consentir','antiver','antidelete','ping'"));
patch('command-help-v723.js',s=>rep(s,'const examples={','const examples={ver:"ver",antiver:"antiver on",antidelete:"antidelete on",consentir:"consentir on",'));
