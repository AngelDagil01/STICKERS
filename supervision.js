import {withTimeout} from './connection.js';
export function browserProbe(){
 const models=window.require('WAWebCollections').Chat.getModelsArray();
 return {bridge:typeof window.onAddMessageEvent==='function',injected:typeof window.WWebJS!=='undefined',groupsLoaded:models.filter(g=>String(g.id?._serialized||g.id?.$1||g.id||'').endsWith('@g.us')).length};
}
export async function checkBrowser(c,timeout=8000){
 if(!c.pupPage||c.pupPage.isClosed())throw Error('La página de WhatsApp está cerrada');
 if(c.pupBrowser&&!c.pupBrowser.isConnected())throw Error('Chromium está desconectado');
 const probe=await withTimeout(c.pupPage.evaluate(browserProbe),timeout,'Chromium dejó de responder');
 if(!probe.injected||!probe.bridge)throw Error('WhatsApp no terminó de instalar la recepción de mensajes');
 return probe;
}
export function retryAllowed(history,now=Date.now()){const recent=history.filter(t=>now-t<600000);return {allowed:recent.length<3,history:recent}}
import fs from 'node:fs';
// Medición de memoria sin datos sensibles: cgroup v2 y RSS por proceso (solo nombre del proceso, nunca argumentos).
export function memorySample(cg='/sys/fs/cgroup',proc='/proc'){
 const num=f=>{try{return Number(fs.readFileSync(cg+'/'+f,'utf8').trim())}catch{return null}};
 let kill=null;try{kill=Number(/oom_kill (\d+)/.exec(fs.readFileSync(cg+'/memory.events','utf8'))?.[1])}catch{}
 const rows=[];try{for(const pid of fs.readdirSync(proc).filter(x=>/^\d+$/.test(x))){try{const st=fs.readFileSync(proc+'/'+pid+'/status','utf8');const kb=Number(/VmRSS:\s+(\d+)/.exec(st)?.[1]||0);const name=/Name:\s+(\S+)/.exec(st)?.[1]||'?';rows.push({pid,name,mb:Math.round(kb/1024)})}catch{}}}catch{}
 rows.sort((a,b)=>b.mb-a.mb);const mb=v=>v==null?null:Math.round(v/1048576);
 return {currentMb:mb(num('memory.current')),maxMb:mb(num('memory.max')),oomKill:kill,top:rows.slice(0,5).map(r=>r.name+':'+r.mb)};
}
