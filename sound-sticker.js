import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
let processing=false;
export function boundedSeconds(v){const n=Number(v);if(!Number.isFinite(n)||n<=0)throw Error('No se pudo leer la duración del video');return Math.min(25,n)}
export function command(bin,args,timeout=120000){return new Promise((resolve,reject)=>{const p=spawn(bin,args,{stdio:['ignore','pipe','pipe']});let out='',err='';const t=setTimeout(()=>p.kill('SIGKILL'),timeout);p.stdout.on('data',b=>out=(out+b).slice(-20000));p.stderr.on('data',b=>err=(err+b).slice(-3000));p.once('error',e=>{clearTimeout(t);reject(e)});p.once('close',code=>{clearTimeout(t);if(code===0)resolve(out);else reject(Error('No se pudo convertir el archivo. Usa un MP4 con pista de sonido.'))})})}
export async function convertSoundSticker(input,dir,{ffmpeg='/usr/bin/ffmpeg',ffprobe='/usr/bin/ffprobe'}={}){
 const info=JSON.parse(await command(ffprobe,['-v','error','-show_format','-show_streams','-of','json',input]));
 if(!info.streams?.some(s=>s.codec_type==='video'))throw Error('El archivo no tiene video');
 if(!info.streams.some(s=>s.codec_type==='audio'))throw Error('Este video no tiene audio. Adjunta uno con sonido.');
 const duration=boundedSeconds(info.format?.duration);
 const audio=path.join(dir,'sound.ogg'),webp=path.join(dir,'sticker.webp');
 await command(ffmpeg,['-nostdin','-y','-v','error','-threads','1','-i',input,'-t',String(duration),'-vn','-c:a','libopus','-b:a','48k','-ac','1','-ar','48000',audio]);
 const vf='scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';
 for(const [fps,quality]of [[12,55],[8,35],[5,20]]){
  await command(ffmpeg,['-nostdin','-y','-v','error','-threads','1','-i',input,'-t',String(duration),'-an','-vf',vf+',fps='+fps,'-c:v','libwebp','-lossless','0','-q:v',String(quality),'-compression_level','4','-loop','0',webp]);
  if(fs.statSync(webp).size<=950000)return {webp,audio,duration,trimmed:Number(info.format.duration)>25};
 }
 throw Error('La animación ocupa demasiado. Usa un video más corto o con menos movimiento.');
}
export async function handleSoundSticker({msg,reply,sendSticker}){
 if(processing)return reply('Ya estoy convirtiendo otro sticker, cabrón 😂. Vuelve a intentar cuando termine.');
 processing=true;let dir;
 try{
  const source=msg.hasQuotedMsg?await msg.getQuotedMessage():msg;
  if(!source.hasMedia)return reply('Responde a un video con sonido usando *DAGIL stickeraudio, carajo 😂. Máximo 25 segundos de salida.');
  if(source._data?.size>16*1024*1024)throw Error('Video demasiado pesado. Máximo 16 MB.');
  const media=await source.downloadMedia();
  if(!media?.mimetype?.startsWith('video/'))throw Error('Necesito un video con sonido, cabrón 😂.');
  if(media.data.length>22400000)throw Error('Video demasiado pesado. Máximo 16 MB.');
  dir=fs.mkdtempSync(path.join(os.tmpdir(),'dagil-sound-'));const input=path.join(dir,'input.bin');fs.writeFileSync(input,Buffer.from(media.data,'base64'));
  await reply('Preparando sticker con audio EXPERIMENTAL. Si supera 25 segundos, recorto el inicio a 25.');
  const result=await convertSoundSticker(input,dir,{ffmpeg:process.env.FFMPEG_PATH||'/usr/bin/ffmpeg',ffprobe:process.env.FFPROBE_PATH||'/usr/bin/ffprobe'});
  const sent=await sendSticker(result);
  if(!sent)throw Error('WhatsApp no confirmó el envío del sticker.');
  await reply('Solicitud de envío aceptada'+(result.trimmed?' · Recortado a 25 segundos.':'.')+' Revisa si aparece la bocinita y reproduce audio: la compatibilidad del receptor aún debe comprobarse.');
 }catch(e){await reply('No pude enviar el sticker con audio: '+e.message+' No lo sustituí por un video.');}
 finally{if(dir)fs.rmSync(dir,{recursive:true,force:true});processing=false}
}
