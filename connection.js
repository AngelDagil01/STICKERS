export function withTimeout(promise,ms,label='La operación tardó demasiado'){
 let timer;return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms)})]).finally(()=>clearTimeout(timer));
}
export async function collectGroups(entries,timeout=20000){
 const tasks=entries.map(async([number,c])=>({number,chats:await withTimeout(c.pupPage?c.pupPage.evaluate(readGroupDirectory):c.getChats(),timeout,'WhatsApp no respondió a la lectura de grupos. Desde el número vinculado escribe *DAGIL activar dentro del grupo para activarlo directamente.')}));
 const results=await Promise.allSettled(tasks),groups=new Map(),warnings=[];
 results.forEach((r,i)=>{if(r.status==='rejected'){warnings.push({number:entries[i][0],error:r.reason.message});return}for(const g of r.value.chats.filter(x=>x.isGroup)){const id=g.id?._serialized||g.id?.$1;if(!id)continue;let row=groups.get(id)||{id,name:g.name||'Grupo',numbers:[]};row.numbers.push(r.value.number);groups.set(id,row)}});
 return {groups:[...groups.values()],warnings};
}

// Se ejecuta dentro de WhatsApp Web: únicamente datos ya cargados, sin consultas de red.
export function readGroupDirectory(){
 const collection=window.require('WAWebCollections').Chat;
 const idOf=x=>typeof x==='string'?x:(x?._serialized||x?.$1||'');
 return collection.getModelsArray().filter(g=>idOf(g.id).endsWith('@g.us')).map(g=>({id:{_serialized:idOf(g.id)},isGroup:true,name:String(g.formattedTitle||g.name||g.groupMetadata?.subject||'Grupo')}));
}
export function readGroupSnapshot(id){
 const collection=window.require('WAWebCollections').Chat;
 const idOf=x=>typeof x==='string'?x:(x?._serialized||x?.$1||'');
 const chat=collection.get(id)||collection.getModelsArray().find(g=>idOf(g.id)===id);
 if(!chat||!id.endsWith('@g.us'))throw Error('Este grupo todavía no está cargado en WhatsApp.');
 const metadata=chat.groupMetadata;
 const participants=metadata?.participants?.getModelsArray?.()||metadata?.participants?.models||[];
 return {id:{_serialized:id,user:id.split('@')[0],server:'g.us'},isGroup:true,formattedTitle:String(chat.formattedTitle||chat.name||'Grupo'),groupMetadata:{participants:participants.map(p=>{const value=idOf(p.id);return {id:{_serialized:value,user:value.split('@')[0],server:value.split('@')[1]},isAdmin:!!p.isAdmin,isSuperAdmin:!!p.isSuperAdmin}})}};
}
