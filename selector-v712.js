// Two selectable list transports; no separate text menu on successful relay.
export function selectorEnvelope({title,rows,name='DAGIL',mode='classic',group=false}){
 const footer='SOY '+name+' UN BOT IGNORANTE HAHAAHA · BOT CREADO POR DAGIL';
 const description=String(title).replace(/\bDAGIL BOT\b/g,()=>name+' BOT').slice(0,1000);
 const list=rows.slice(0,10).map(r=>({title:String(r.title).slice(0,72),description:String(r.description||r.id).slice(0,120),rowId:String(r.id)}));
 if(mode==='classic')return {payload:{listMessage:{title:'Selecciona una opción',description,buttonText:'Elegir opción',listType:1,sections:[{title:name,rows:list}],footerText:footer}},nodes:[{tag:'biz',attrs:{},content:[{tag:'list',attrs:{type:'product_list',v:'2'}}]}]};
 return {payload:{viewOnceMessage:{message:{messageContextInfo:{deviceListMetadata:{},deviceListMetadataVersion:2},interactiveMessage:{body:{text:description},footer:{text:footer},nativeFlowMessage:{buttons:[{name:'single_select',buttonParamsJson:JSON.stringify({title:'Elegir opción',sections:[{title:name,rows:list.map(({rowId,...r})=>({...r,id:rowId}))}]})}]}}}}},nodes:[...(!group?[{tag:'bot',attrs:{biz_bot:'1'}}]:[]),{tag:'biz',attrs:{},content:[{tag:'interactive',attrs:{type:'native_flow',v:'1'},content:[{tag:'native_flow',attrs:{v:'9',name:'mixed'}}]}]}]};
}
export async function relaySelector({sock,jid,title,rows,name,mode,generate,sent,timeout}){
 const {payload,nodes}=selectorEnvelope({title,rows,name,mode,group:jid.endsWith('@g.us')});
 const msg=generate(jid,payload,{userJid:sock.user.id});
 if(!msg?.key?.id)throw Error('No se pudo generar el selector');
 sent.add(msg.key.id);if(sent.size>300)sent.delete(sent.values().next().value);
 await timeout(sock.relayMessage(jid,msg.message,{messageId:msg.key.id,additionalNodes:nodes}),15000,'WhatsApp no confirmó el selector');
 return msg;
}
