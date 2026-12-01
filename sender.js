import {withTimeout} from './connection.js';import {styled} from './core.js';
export function portraitSender(original,avatar,onError=()=>{}){
 return async(to,content,options={})=>{options={sendSeen:false,...options};
  if(typeof content==='string'){
   const caption=styled(content);
   try{if(caption.length<=900)return await withTimeout(original(to,avatar,{...options,caption}),20000,'No se pudo enviar el retrato');
    await withTimeout(original(to,avatar,{caption:styled('DAGIL')}),20000,'No se pudo enviar el retrato');
   }catch(e){onError(e.message)}
   return withTimeout(original(to,caption,options),20000,'WhatsApp no respondió al envío del texto');
  }
  await withTimeout(original(to,avatar,{caption:styled('Aquí está tu archivo.')}),20000,'No se pudo enviar el retrato');
  return withTimeout(original(to,content,options.caption?{...options,caption:styled(options.caption)}:options),60000,'WhatsApp no respondió al envío del archivo');
 };
}
