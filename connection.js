export function withTimeout(promise,ms,label='La operación tardó demasiado'){
 let timer;return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms)})]).finally(()=>clearTimeout(timer));
}
export async function collectGroups(entries,timeout=20000){
 const tasks=entries.map(async([number,c])=>({number,chats:await withTimeout(c.getChats(),timeout,'WhatsApp aún no responde al consultar grupos. Reinicia la conexión sin borrar la sesión.')}));
 const results=await Promise.allSettled(tasks),groups=new Map(),warnings=[];
 results.forEach((r,i)=>{if(r.status==='rejected'){warnings.push({number:entries[i][0],error:r.reason.message});return}for(const g of r.value.chats.filter(x=>x.isGroup)){const id=g.id?._serialized||g.id?.$1;if(!id)continue;let row=groups.get(id)||{id,name:g.name||'Grupo',numbers:[]};row.numbers.push(r.value.number);groups.set(id,row)}});
 return {groups:[...groups.values()],warnings};
}
