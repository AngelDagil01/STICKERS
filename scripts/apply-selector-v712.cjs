const fs=require('node:fs');
function patch(file,fn){let s=fs.readFileSync(file,'utf8');if(s.includes('/* DAGIL_V712 */'))return;fs.writeFileSync(file,fn(s)+'\n/* DAGIL_V712 */\n')}
function rep(s,a,b){if(!s.includes(a))throw Error('Ancla ausente V7.12: '+a);return s.replace(a,b)}
patch('baileys.js',s=>{
 const start=s.indexOf(' async sendChoices(to,title,rows){'),end=s.indexOf(' async sendMessage(to,content,options={}){',start);
 if(start<0||end<0)throw Error('No se encontró sendChoices');
 const method=` async sendChoices(to,title,rows){
  if(!rows.length)return null;
  const b=await import('@whiskeysockets/baileys'),sock=this.requireSock(),jid=toWa(to);
  const mode=this.menuFormats?.get(to)||'classic',name=this.chatBrandName?.(to)||'DAGIL';
  try{return await relaySelector({sock,jid,title,rows,name,mode,generate:b.generateWAMessageFromContent,sent:this.sent,timeout:withTimeout})}
  catch(e){this.logger('selector '+mode+' rechazado',e.message);throw e}
 }
`;
 return "import {relaySelector} from './selector-v712.js';\n"+s.slice(0,start)+method+s.slice(end);
});
patch('server.js',s=>{
 s=rep(s,"version:'7.11.0'","version:'7.12.0'");
 const start=s.indexOf('async function deliverMenu('),end=s.indexOf("app.post('/api/test',",start);
 if(start<0||end<0)throw Error('No se encontró deliverMenu V7.11');
 const helper=`async function deliverMenu(c,n,id,g,isOwner,args=[],test=false){
  if(['original','clasico'].includes(args[0])){c.menuFormats??=new Map();c.menuFormats.set(id,args[0]==='original'?'native':'classic');args=args.slice(1)}
  const reply=t=>c.sendMessage(id,t);
  return interactiveMenu({args,g,isOwner,isGroup:id.endsWith('@g.us'),reply,choices:async(title,rows)=>{
   if(!c.sendChoices)return null;
   // For the test/root menu, keep the configured portrait, but do not print the choices as text.
   if((test||args.length===0)&&g.branding?.showPhoto!==false){try{await reply(test?'✅ Prueba de envío. Abre el selector Elegir opción.':'🤖 Abre el selector Elegir opción.')}catch(e){log(n,'retrato del menú',e.message)}}
   try{const sent=await c.sendChoices(id,(test?'✅ Prueba de envío\\n':'')+title,rows);if(!sent)return null;states.get(n).lastReplyAt=Date.now();states.get(n).sendError=null;return sent}catch(e){states.get(n).sendError='Selector: '+e.message;log(n,'selector fallido',e.message);return null}
  }});
}
`;
 return s.slice(0,start)+helper+s.slice(end);
});
patch('public/app.js',s=>rep(s,"toast('Prueba enviada. Revisa el selector o usa los comandos del mensaje.')","toast('Prueba enviada. Revisa Elegir opción en WhatsApp.')"));
console.log('V7.12: lista clásica por defecto; selector original opcional; sin menú textual previo.');
