import {directMedia,downloadYtdlp,formatMediaError,scRows} from './multimedia-v716.js';
import {alternativeRows,downloadAlternative} from './sources-v714.js';
import {commands,groupCommand} from './commands.js';
import {commandAllowed} from './core.js';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
const groups={multimedia:['musica','video','sticker','stickeraudio','audiosticker','fragmento','toimg','cancelar'],documentos:['ilovepdf','imgpdf','wordpdf','pdfword','unirpdf','dividirpdf','comprimirpdf','rotarpdf','pdfimg'],juegos:['juegos','trivia','adivinanza','respuesta','ahorcado','letra','dado','moneda','8ball','ppt'],utilidades:['ping','info','buscar','imagen','buscarayuda','chiste','nsfw','daily','balance','top'],administracion:['activar','principal','bot','welcome','antilink','antispam','warn','warns','unwarn','kick','abrir','cerrar','link','todos']};
const labels={multimedia:'🎵 Multimedia',documentos:'📄 Herramientas PDF',juegos:'🎮 Juegos',utilidades:'✨ Utilidades',administracion:'⚙️ Administración'};
export function menuRows(section,g,owner,isGroup,page=1){const visible=id=>commandAllowed(g,id,owner)&&(isGroup||!groupCommand(id));const ids=groups[section];if(!ids)return Object.keys(groups).filter(k=>groups[k].some(visible)).map(k=>({title:labels[k],id:'*DAGIL menu '+k}));const all=commands.filter(c=>ids.includes(c.id)&&visible(c.id));const pages=Math.max(1,Math.ceil(all.length/7));const p=Math.max(1,Math.min(pages,Math.floor(Number(page)||1)));const rows=all.slice((p-1)*7,p*7).map(c=>({title:c.label,id:'*DAGIL '+(['musica','video','imagen','buscar','sticker','stickeraudio','toimg','imgpdf','wordpdf','pdfword','comprimirpdf','pdfimg','trivia','adivinanza','ahorcado','dado','moneda','unirpdf'].includes(c.id)?c.id:'menu ayuda '+c.id)}));if(p>1)rows.push({title:'← Anterior',id:`*DAGIL menu ${section} ${p-1}`});if(p<pages)rows.push({title:'Siguiente →',id:`*DAGIL menu ${section} ${p+1}`});if(visible('menu'))rows.push({title:'↩ Menú principal',id:'*DAGIL menu'});return rows}
export async function present(title,rows,reply,choices){const fallback=title+'\n\n'+rows.map((r,i)=>`${i+1}. ${r.title}\n${r.id}`).join('\n\n');if(!rows.length)return reply('No hay funciones activas en esta categoría.');try{if(choices){const sent=await choices(title,rows);if(sent)return sent}}catch(e){console.error('[menu]',e.message)}return reply(fallback+'\n\nSi no aparecen los botones, usa el comando escrito.');}
export async function interactiveMenu({args,g,isOwner,isGroup,reply,choices}){if(args[0]==='ayuda'){const id=args[1],section=Object.keys(groups).find(k=>groups[k].includes(id));if(!commands.some(c=>c.id===id)||!commandAllowed(g,id,isOwner)||(!isGroup&&groupCommand(id)))return reply('Función no disponible.');const help={"musica": "Escribe *DAGIL musica diabla y selecciona un resultado.", "video": "Escribe *DAGIL video diabla y selecciona un resultado.", "stickeraudio": "Adjunta un video con sonido y escribe *DAGIL stickeraudio en la descripción. Máximo 25 segundos; experimental.", "sticker": "Adjunta una imagen o video con *DAGIL sticker.", "toimg": "Responde a un sticker con *DAGIL toimg.", "imgpdf": "Envía tus imágenes y termina con *DAGIL imgpdf listo.", "wordpdf": "Responde a un Word con *DAGIL wordpdf.", "pdfword": "Responde a un PDF con *DAGIL pdfword.", "dividirpdf": "Responde a un PDF con *DAGIL dividirpdf 1-3.", "rotarpdf": "Responde a un PDF con *DAGIL rotarpdf 90.", "comprimirpdf": "Responde a un PDF con *DAGIL comprimirpdf.", "pdfimg": "Responde a un PDF con *DAGIL pdfimg.", "buscar": "Escribe *DAGIL buscar texto.", "imagen": "Escribe *DAGIL imagen texto.", "8ball": "Escribe *DAGIL 8ball pregunta.", "ppt": "Escribe *DAGIL ppt piedra.", "respuesta": "Escribe *DAGIL respuesta tu respuesta.", "letra": "Escribe *DAGIL letra a."};return present('🤖 *'+(commands.find(c=>c.id===id)?.label||id)+'*\n\n'+(help[id]||('Escribe *DAGIL '+id+' y sigue las instrucciones.')),[{title:'Ejecutar comando',id:'*DAGIL '+id},{title:'Volver a categoría',id:'*DAGIL menu '+(section||'')},{title:'Menú principal',id:'*DAGIL menu'}],reply,choices)}const rows=menuRows(args[0],g,isOwner,isGroup,args[1]);return present('🤖 *DAGIL BOT*\n'+(labels[args[0]]||'Elige una categoría')+'\nNo sabía el sabor umami',rows,reply,choices)}
// Search and download are separate; pagination reuses the same search results.
export function mediaError(stderr,timedOut=false){return formatMediaError(stderr,timedOut)}
export function execute(args,timeout=45000){return new Promise((resolve,reject)=>{
 const p=spawn(process.env.YTDLP_PATH||'/opt/ytdlp/bin/yt-dlp',['--ignore-config','--js-runtimes','node:/usr/local/bin/node','--no-playlist','--socket-timeout','15','--retries','2','--fragment-retries','2','--no-colors',...args],{stdio:['ignore','pipe','pipe']});
 let out='',err='',timedOut=false,overflow=false;const t=setTimeout(()=>{timedOut=true;p.kill('SIGKILL')},timeout);
 p.stdout.on('data',d=>{out+=d;if(out.length>2500000){overflow=true;p.kill('SIGKILL')}});p.stderr.on('data',d=>err=(err+d).slice(-4000));
 p.once('error',e=>{clearTimeout(t);reject(Error('Descargador no disponible: '+e.code))});
 p.once('close',code=>{clearTimeout(t);if(code===0&&!overflow&&!timedOut)return resolve(out);console.error('[yt-dlp]',err.replace(/https?:\/\/\S+/g,'[url]'));reject(Error(overflow?'Respuesta de búsqueda demasiado grande.':mediaError(err,timedOut)))})
})}
export const selections=new Map();let busy=false;let searches=0;
const PAGE_SIZE=7,MAX_RESULTS=30,SESSION_MS=15*60*1000;
function showDuration(n){if(!Number.isFinite(n)||n<=0)return '';return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
export function mediaPage(session,kind,page=0){
 const pages=Math.ceil(session.rows.length/PAGE_SIZE);const p=Math.max(0,Math.min(pages-1,Math.floor(Number(page)||0)));
 const start=p*PAGE_SIZE,rows=session.rows.slice(start,start+PAGE_SIZE).map((r,i)=>({title:`${start+i+1}. ${r.title}`.slice(0,72),description:[r.source==='jamendo'?'Jamendo':r.source==='commons'?'Wikimedia':r.source==='archive'?'Internet Archive':r.source==='soundcloud'?'SoundCloud':r.source==='vimeo'?'Vimeo':r.source==='peertube'?'PeerTube':'YouTube',showDuration(r.duration)].filter(Boolean).join(' · '),id:`*DAGIL ${kind} elegir ${session.token} ${start+i}`}));
 if(p>0)rows.push({title:'← Anteriores',id:`*DAGIL ${kind} pagina ${session.token} ${p-1}`});
 if(p+1<pages)rows.push({title:'Más resultados →',id:`*DAGIL ${kind} pagina ${session.token} ${p+1}`});
 rows.push({title:'↩ Multimedia',id:'*DAGIL menu multimedia'});
 return {title:`${kind==='video'?'🎬':'🎵'} ${session.query} · ${p+1}/${pages} (${session.rows.length} resultados)`,rows};
}
export async function musicCommand({args,key,reply,choices,send,run=execute,alternatives=alternativeRows,download=downloadAlternative,kind='musica'}){
 let dir;const video=kind==='video',noun=video?'video':'audio',sessionKey=key+':'+kind;
 const show=(session,page=0,prefix='')=>{const {title,rows}=mediaPage(session,kind,page);return present(prefix+title,rows,reply,choices)};
 try{
  if(!args.length)return reply(`Escribe *DAGIL ${kind} nombre o enlace autorizado.`);
  if(args.length===1&&args[0].toLowerCase()==='diagnostico'){try{const v=(await run(['--version'],15000)).trim();return reply('yt-dlp '+v+' · '+(video?'MP4':'MP3')+' · Diagnóstico del motor correcto.')}catch(e){return reply('Motor: '+e.message)}}
  if(['elegir','pagina'].includes(args[0])){
   const session=selections.get(sessionKey),index=Number(args[2]);
   if(!session||session.token!==args[1]||session.until<Date.now()||!Number.isInteger(index)||index<0)return reply('Selección vencida. Busca otra vez.');
   session.until=Date.now()+SESSION_MS;
   if(args[0]==='pagina')return show(session,index);
   if(!session.rows[index])return reply('Resultado inválido. Busca otra vez.');
   if(busy)return reply('Hay otra descarga en curso. Intenta nuevamente.');busy=true;
   try{
    const row=session.rows[index];dir=fs.mkdtempSync(path.join(os.tmpdir(),'dagil-media-'));
    await reply(`⬇️ Preparando ${noun}…`);
    let file;if(['commons','jamendo','archive','peertube'].includes(row.source)){file=await download(row,dir,kind);}else{file=await downloadYtdlp(row,dir,kind,run);}
    if(!fs.existsSync(file)||fs.statSync(file).size===0||fs.statSync(file).size>20*1024*1024)throw Error('Archivo no disponible o supera 20 MB.');
    const sent=await send(file,video?'video/mp4':'audio/mpeg');if(!sent)throw Error('WhatsApp no confirmó el envío.');
    if(row.credit)await reply('Fuente: '+row.credit).catch(()=>{});
    selections.delete(sessionKey);return sent; // Completed: discard the used selection.
   }catch(e){return await show(session,Math.floor(index/PAGE_SIZE),'⚠️ '+e.message+'\n\n')}finally{busy=false}
  }
  let query=args.join(' ').trim().slice(0,300);const explicitYoutube=/^youtube\s+/i.test(query);if(explicitYoutube)query=query.replace(/^youtube\s+/i,'');const direct=directMedia(query);if(/https?:\/\//i.test(query)&&!direct)return reply('Enlace no admitido. Usa un enlace autorizado de YouTube, SoundCloud o Vimeo, o busca por nombre.');
  for(const [k,s]of selections)if(s.until<Date.now())selections.delete(k);
  if((selections.size>=100&&!selections.has(sessionKey))||searches>=2)throw Error('Hay demasiadas búsquedas activas. Intenta de nuevo.');
  if(direct){const session={rows:[direct],token:crypto.randomBytes(6).toString('hex'),until:Date.now()+SESSION_MS,query:'Enlace directo'};selections.set(sessionKey,session);return show(session);}
  searches++;let alt=[],youtube=[],sc=[],errors=[];try{
    const jobs=[['alt',()=>alternatives(query,kind)]];
    if(!video&&!explicitYoutube)jobs.push(['sc',()=>run(['--dump-single-json','--flat-playlist','--playlist-end','30','--','scsearch30:'+query],45000)]);
    if(explicitYoutube)jobs.push(['yt',()=>run(['--dump-single-json','--flat-playlist','--playlist-end','30','--','ytsearch30:'+query],60000)]);
    const results=await Promise.allSettled(jobs.map(([,job])=>job()));
    results.forEach((r,i)=>{if(r.status==='rejected'){errors.push(r.reason?.message);return}try{if(jobs[i][0]==='alt')alt=r.value;else if(jobs[i][0]==='sc')sc=scRows(JSON.parse(r.value));else youtube=(JSON.parse(r.value).entries||[]).filter(v=>v&&/^[\w-]{11}$/.test(v.id)&&!v.is_live&&(!v.duration||v.duration<=(video?300:600))).map(v=>({source:'youtube',id:v.id,title:String(v.title||noun).slice(0,75),duration:v.duration}));}catch(e){errors.push(e.message)}});
  }finally{searches--}
  const rows=[],seen=new Set();for(let i=0;rows.length<MAX_RESULTS&&i<MAX_RESULTS;i++){for(const list of [alt,sc,youtube]){const row=list[i],id=row?.source+':'+row?.id;if(row&&!seen.has(id)&&rows.length<MAX_RESULTS){seen.add(id);rows.push(row)}}}
  if(!rows.length)return reply('No encontré archivos descargables de '+(video?'PeerTube, Wikimedia o Internet Archive':'SoundCloud, Wikimedia, Internet Archive o Jamendo')+'. Prueba otro título o un enlace autorizado.'+(errors.length?' '+errors[0]:''));
  const session={rows,token:crypto.randomBytes(6).toString('hex'),until:Date.now()+SESSION_MS,query};selections.set(sessionKey,session);return show(session);
 }catch(e){return reply('⚠️ '+e.message)}finally{if(dir)fs.rmSync(dir,{recursive:true,force:true})}
}
