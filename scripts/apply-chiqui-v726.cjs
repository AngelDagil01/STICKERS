const fs=require('node:fs');
function patch(file,fn){const s=fs.readFileSync(file,'utf8');if(s.includes('DAGIL_CHIQUI_V726'))return;fs.writeFileSync(file,fn(s)+'\n/* DAGIL_CHIQUI_V726 */\n')}
function rep(s,a,b){if(!s.includes(a))throw Error('V7.26 ancla ausente: '+a);return s.replace(a,b)}
patch('server.js',s=>{
 s=rep(s,"version:'7.23.0'","version:'7.26.0'");
 s=rep(s,"const b=db.groups[to]?.branding||{};return {name:b.name||'',showPhoto:b.showPhoto!==false,avatar:","const b=db.groups[to]?.branding||{};if(to.endsWith('@g.us')&&b.chiqui===true)return {chiqui:true,name:'Chiqui',showPhoto:true,avatar:new MessageMedia('image/jpeg',fs.readFileSync(path.join('public','chiqui.jpg')).toString('base64'),'chiqui.jpg')};return {name:b.name||'',showPhoto:b.showPhoto!==false,avatar:");
 s=rep(s,"c.chatBrandName=to=>db.groups[to]?.branding?.name;","c.chatBrandName=to=>to.endsWith('@g.us')&&db.groups[to]?.branding?.chiqui===true?'Chiqui':db.groups[to]?.branding?.name;");
 return rep(s,"app.get('/api/commands'",`app.post('/api/chiqui',asyncRoute(async(req,res)=>{const {id,enabled}=req.body;const g=db.groups[id];if(typeof id!=='string'||!id.endsWith('@g.us')||!isChatId(id)||!g?.primary||typeof enabled!=='boolean')throw Error('Guarda primero la configuración del grupo');g.branding??={};g.branding.chiqui=enabled;save();res.json({ok:true,enabled})}));\napp.get('/api/commands'`);
});
patch('sender.js',s=>{
 s="import {chiquiLine} from './chiqui-v726.js';\n"+s;
 // Keep actual command output intact; separate fictional line from it. Compact media replies remain unchanged.
 return rep(s,'const format=t=>styled(t).replace(',"const format=t=>brand.chiqui?String(t)+'\\n\\n'+chiquiLine(to)+'\\nBOT CREADO POR DAGIL':styled(t).replace(");
});

const htmlFile='public/index.html';
const html=fs.readFileSync(htmlFile,'utf8');
const updated=html.replace(/src="\/branding\.js(?:\?[^" ]*)?"/g,'src="/branding.js?v=727"');
if(!updated.includes('src="/branding.js?v=727"'))throw Error('V7.27: no se encontró el script branding.js');
fs.writeFileSync(htmlFile,updated);
const serverFile='server.js';
const server=fs.readFileSync(serverFile,'utf8');
fs.writeFileSync(serverFile,server.replace("version:'7.26.0'","version:'7.27.0'"));
