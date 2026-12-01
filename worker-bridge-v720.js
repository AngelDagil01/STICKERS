import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {directMedia,downloadYtdlp} from './multimedia-v716.js';
const LIMIT=20*1024*1024, TTL=300000;
const jobs=new Map();let lastSeen=0;
const token=()=>process.env.DAGIL_WORKER_TOKEN||'';
export function workerEnabled(){return token().length>=32}
export function workerStatus(){return !workerEnabled()?'sin configurar':Date.now()-lastSeen<20000?'conectado recientemente':'desconectado'}
function auth(req,res,next){const want=Buffer.from(token()),got=Buffer.from(req.get('authorization')||'');const expected=Buffer.from('Bearer '+token());if(want.length<32||got.length!==expected.length||!crypto.timingSafeEqual(got,expected))return res.status(401).json({error:'No autorizado'});next()}
function complete(j,error,file){if(!jobs.has(j.id))return;clearTimeout(j.timer);jobs.delete(j.id);error?j.reject(Error(error)):j.resolve(file)}
export function mountWorker(app,express){
 const r=express.Router();r.use(auth);
 r.post('/claim',(req,res)=>{lastSeen=Date.now();const j=[...jobs.values()].find(x=>!x.claim);if(!j)return res.json({job:null});j.claim=crypto.randomBytes(24).toString('hex');res.json({job:{id:j.id,claim:j.claim,kind:j.kind,url:j.url,title:j.title}})});
 function claimed(req,res,next){const j=jobs.get(req.params.id);if(!j||!j.claim||req.get('x-job-claim')!==j.claim)return res.status(409).json({error:'Trabajo vencido o inválido'});lastSeen=Date.now();req.workerJob=j;next()}
 r.post('/finish/:id',claimed,express.raw({type:'application/octet-stream',limit:LIMIT,inflate:false}), (req,res)=>{const j=req.workerJob;if(!jobs.has(j.id))return res.status(409).json({error:'Trabajo vencido'});const b=req.body;if(!Buffer.isBuffer(b)||b.length<16||b.length>LIMIT)return res.status(400).json({error:'Archivo inválido'});const mp4=b.subarray(4,8).toString()==='ftyp',mp3=b.subarray(0,3).toString()==='ID3'||(b[0]===255&&(b[1]&224)===224);if(j.kind==='video'?!mp4:!mp3)return res.status(400).json({error:'Formato incorrecto'});try{const f=path.join(j.dir,j.kind==='video'?'worker.mp4':'worker.mp3');fs.writeFileSync(f,b,{flag:'wx'});complete(j,null,f);res.json({ok:true})}catch(e){complete(j,'No se pudo guardar el archivo recibido');res.status(500).json({error:'No se pudo guardar'})}});
 r.post('/fail/:id',claimed,(req,res)=>{const j=req.workerJob;const code=req.body?.code;const reason={DENIED:'Descarga no autorizada en la PC.',ACCESS:'La fuente rechazó el acceso también desde la PC.',FAILED:'No se pudo obtener o convertir el archivo en la PC.',LIMIT:'El archivo supera 20 MB.'}[code]||'El trabajador no pudo completar la descarga.';complete(j,reason);res.json({ok:true})});
 r.use((err,req,res,next)=>res.status(err.status||400).json({error:'Solicitud de trabajador inválida'}));app.use('/worker/v720',r);
}
export async function downloadWithWorker(row,dir,kind,run){
 if(!workerEnabled()||(kind!=='video'&&process.env.DAGIL_WORKER_AUDIO!=='true'))return downloadYtdlp(row,dir,kind,run);
 const media=directMedia(row.url||(row.source==='youtube'?'https://www.youtube.com/watch?v='+row.id:''));if(!media)throw Error('Fuente no admitida.');
 if(Date.now()-lastSeen>=20000)throw Error('Motor Windows desconectado. Abre INICIAR-MOTOR.cmd en tu PC.');
 if(jobs.size>=2)throw Error('Motor Windows ocupado.');
 return new Promise((resolve,reject)=>{const id=crypto.randomBytes(16).toString('hex');const j={id,url:media.url,title:String(row.title||'Video').slice(0,100),kind,dir,resolve,reject};jobs.set(id,j);j.timer=setTimeout(()=>complete(j,'El motor Windows no terminó a tiempo.'),TTL);j.timer.unref?.()});
}
