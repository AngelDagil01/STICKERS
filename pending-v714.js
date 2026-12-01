const pending=new Map(),TTL=120000;
const textKinds={musica:'🎵 Escribe el nombre de la canción.',video:'🎬 Escribe el nombre del video.',imagen:'🖼️ Escribe qué imagen buscas.',buscar:'🔎 Escribe qué deseas buscar.'};
const mediaKinds={sticker:'Adjunta una imagen o video corto.',stickeraudio:'Adjunta un video con sonido (máx. 25 s).',toimg:'Envía un sticker.',imgpdf:'Adjunta una imagen.',wordpdf:'Adjunta un documento Word.',pdfword:'Adjunta un PDF.',comprimirpdf:'Adjunta un PDF.',pdfimg:'Adjunta un PDF.'};
export function pendingKey(n,id,sender){return JSON.stringify([n,id,sender])}
export function awaiting(key){const entry=pending.get(key);if(entry&&entry.until>Date.now())return entry;if(entry)pending.delete(key);return null}
export function cancelPending(key){return pending.delete(key)}
export function beginPending(key,q){const prompt=textKinds[q]||mediaKinds[q];if(!prompt)return null;for(const [k,v] of pending)if(v.until<=Date.now())pending.delete(k);if(pending.size>=500&&!pending.has(key))return null;pending.set(key,{q,media:!!mediaKinds[q],until:Date.now()+TTL});return prompt+'\nCancelar: *DAGIL cancelar'}
export function takePending(key,msg){const p=awaiting(key);if(!p)return null;const text=String(msg.body||'').trim();if(/^\*dagil/i.test(text))return null;if(p.media?!msg.hasMedia:(!text||msg.hasMedia||text.length>200))return null;pending.delete(key);return {command:p.q,args:p.media?[]:text.split(/\s+/)}}
export function canPrompt(q,msg,args){return !args.length&&(!!textKinds[q]||!!mediaKinds[q]&&!msg.hasMedia&&!msg.hasQuotedMsg)}
