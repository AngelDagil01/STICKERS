import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
// Allow only known public media URL shapes, not arbitrary hosts or local resources.
export function directMedia(input){try{const u=new URL(input);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;const h=u.hostname.toLowerCase();let id,source,url;
if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(h)){id=h==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live)\/([\w-]{11})\/?$/)?.[1];if(!/^[\w-]{11}$/.test(id||''))return null;source='youtube';url='https://www.youtube.com/watch?v='+id;}
else if(['soundcloud.com','www.soundcloud.com'].includes(h)&&/^\/[\w-]+\/[\w-]+\/?$/.test(u.pathname)&&!u.pathname.includes('/sets/')){source='soundcloud';id=u.pathname;url='https://soundcloud.com'+u.pathname;}
else if(['vimeo.com','www.vimeo.com'].includes(h)&&/^\/\d+\/?$/.test(u.pathname)){source='vimeo';id=u.pathname.slice(1);url='https://vimeo.com/'+id;}
else if(['dailymotion.com','www.dailymotion.com','dai.ly'].includes(h)){id=h==='dai.ly'?u.pathname.match(/^\/([a-zA-Z0-9]+)\/?$/)?.[1]:u.pathname.match(/^\/video\/([a-zA-Z0-9]+)\/?$/)?.[1];if(!/^[a-zA-Z0-9]{3,20}$/.test(id||''))return null;source='dailymotion';url='https://www.dailymotion.com/video/'+id;}
else return null;return {source,id,url,title:'Archivo del enlace',duration:0};}catch{return null}}
export function scRows(data){const seen=new Set();return (data.entries||[]).flatMap(r=>{const item=directMedia(r?.webpage_url||r?.url||'');if(!item||item.source!=='soundcloud'||seen.has(item.url)||r.is_live||Number(r.duration)>600)return [];seen.add(item.url);return [{...item,title:String(r.title||'SoundCloud').slice(0,75),duration:Number(r.duration)||0}];});}
export function formatMediaError(stderr,timedOut=false){const e=String(stderr||'');
if(timedOut||/timed? ?out|timeout/i.test(e))return 'La fuente tardó demasiado. Prueba otro resultado.';
if(/sign in to confirm|not a bot|captcha|\b429\b/i.test(e))return 'El proveedor rechazó la conexión de Railway. Prueba una fuente alternativa o un enlace de descarga autorizado.';
if(/\b403\b|forbidden|private|members.only|login required|age.restrict|copyright|geo.restrict|not available in your country/i.test(e))return 'El proveedor no autoriza el acceso a este archivo.';
if(/impersonat.*(?:unavailable|not available|none of|no impersonate)|curl_cffi/i.test(e))return 'Falta un perfil compatible del extractor. Revisa curl_cffi y los perfiles disponibles en los registros de Railway.';
if(/javascript runtime|challenge solving|yt-dlp-ejs|nsig/i.test(e))return 'El extractor no pudo procesar el contenido. Comprueba el motor con *DAGIL musica diagnostico.';
if(/requested format|no video formats|no suitable formats|no audio|no formats found/i.test(e))return 'No hay pistas de audio o video compatibles.';
if(/ffmpeg|ffprobe|postprocess/i.test(e))return 'Error de conversión MP3/MP4.';
if(/unavailable|removed|not available/i.test(e))return 'Archivo no disponible.';
if(/max.filesize|larger than|match.filter/i.test(e))return 'El archivo excede el límite de tamaño o duración.';
return 'No se pudo descargar desde esta fuente. Prueba otro resultado.';}
export function safeMediaDetail(value){return String(value||'').replace(/https?:\/\/\S+/gi,'[URL]').replace(/(?:cookie|authorization|token|password|api[_-]?key)\s*[:=]\s*\S+/gi,'[dato oculto]').replace(/\/[^\s]+\/(?:[^\s]+)*/g,'[ruta]').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,220)}
function ffmpeg(args){return new Promise((resolve,reject)=>{let err='';const p=spawn(process.env.FFMPEG_PATH||'/usr/bin/ffmpeg',['-nostdin','-y','-v','error',...args],{stdio:['ignore','ignore','pipe']});let timed=false;const t=setTimeout(()=>{timed=true;p.kill('SIGKILL')},90000);p.stderr.on('data',b=>err=(err+b).slice(-1000));p.once('error',e=>{clearTimeout(t);reject(e)});p.once('close',code=>{clearTimeout(t);code===0&&!timed?resolve():reject(Error('Conversión MP4: '+(timed?'tiempo agotado':safeMediaDetail(err)||'FFmpeg código '+code)))});});}
export async function downloadYtdlp(row,dir,kind,run){
 const video=kind==='video',parsed=directMedia(row.url||(row.source==='youtube'?'https://www.youtube.com/watch?v='+row.id:''));if(!parsed)throw Error('Fuente no admitida.');
 const common=['--max-filesize',video?'40M':'20M','--match-filter',`duration <=? ${video?300:600} & !is_live`,...(process.env.FFMPEG_PATH==='ffmpeg'?[]:['--ffmpeg-location',process.env.FFMPEG_PATH||'/usr/bin/ffmpeg']),'--no-progress','--no-part'];
 if(!video){await run([...common,'-f','bestaudio/best','-x','--audio-format','mp3','--audio-quality','128K','-o',path.join(dir,'audio.%(ext)s'),'--',parsed.url],180000);return path.join(dir,'audio.mp3');}
 // Allow unknown resolution metadata, common on HLS sources. Do not retry access denials.
 const formats=['b[height<=?480][ext=mp4]/bv*[height<=?480]+ba/b[height<=?480]/b[height<=?720]/bv*[height<=?720]+ba','b/bv*+ba'];
 const output=path.join(dir,'source.%(ext)s');
 for(let i=0;i<formats.length;i++){
  try{await run([...common,'-f',formats[i],'--merge-output-format','mp4','-o',output,'--',parsed.url],180000);break;}
  catch(e){if(i===0&&(e.mediaCode==='FORMAT'||/requested format|no video formats|no suitable formats|no hay pistas/i.test(e.message))){for(const n of fs.readdirSync(dir))if(n.startsWith('source.'))fs.rmSync(path.join(dir,n),{force:true});continue;}throw e;}
 }
 const name=fs.readdirSync(dir).find(n=>/^source\.(mp4|webm|mkv|mov|flv|avi|m4v|3gp|ts|mpeg|mpg|ogv)$/i.test(n));if(!name)throw Error('Descarga: la fuente no entregó un archivo de video (límite 40 MB o 5 min).');
 const input=path.join(dir,name),out=path.join(dir,'video.mp4');if(fs.statSync(input).size>40*1024*1024)throw Error('Descarga: video original mayor de 40 MB.');
 await ffmpeg(['-protocol_whitelist','file,pipe','-i',input,'-map','0:v:0','-map','0:a:0?','-t','300','-vf','scale=trunc(iw*min(1\\,480/ih)/2)*2:trunc(ih*min(1\\,480/ih)/2)*2','-c:v','libx264','-threads','1','-preset','veryfast','-crf','27','-maxrate','400k','-bufsize','800k','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-movflags','+faststart',out]);
 return out;
}
