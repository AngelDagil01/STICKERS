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
