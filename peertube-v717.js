const HOSTS=['framatube.org','video.blender.org','tilvids.com','peer.tube'];
const LIMIT=20*1024*1024;
const openLicense=l=>/^(?:attribution(?: - share alike)?|CC BY(?:-SA)?(?:\s|$)|CC0|public domain)$/i.test(String(l||'').trim())||/^(?:CC BY(?:-SA)?)(?:\s|$)/i.test(String(l||'').trim());
export function peerFileUrl(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&HOSTS.includes(u.hostname)&&/^\/(?:static\/(?:web-videos|videos|streaming-playlists)\/|download\/videos\/)/.test(u.pathname)}catch{return false}}
async function get(url,fetcher){const r=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{'User-Agent':'DAGILBot/7.17'}});if(!r.ok)throw Error('PeerTube HTTP '+r.status);return r.json()}
export async function peerRows(query,fetcher=fetch){const results=await Promise.allSettled(HOSTS.map(async host=>{
 const base='https://'+host;const p=new URLSearchParams({search:query,start:'0',count:'12',isLocal:'true',nsfw:'false'});const j=await get(base+'/api/v1/search/videos?'+p,fetcher);
 const candidates=(j.data||[]).filter(v=>/^[a-f0-9-]{36}$/i.test(v.uuid||'')&&v.isLocal===true&&v.nsfw===false&&!v.isLive&&v.duration>0&&v.duration<=300&&openLicense(v.licence?.label)).slice(0,4);
 const checks=await Promise.allSettled(candidates.map(async v=>{const d=await get(base+'/api/v1/videos/'+v.uuid,fetcher);if(d.downloadEnabled!==true||d.privacy?.id!==1||d.nsfw!==false||!openLicense(d.licence?.label)||d.isLive||d.duration>300)return null;
 const file=[...(d.files||[]),...(d.streamingPlaylists||[]).flatMap(x=>x.files||[])].filter(f=>Number(f.size)>0&&Number(f.size)<=LIMIT&&peerFileUrl(f.fileDownloadUrl||f.fileUrl)).sort((a,b)=>Number(b.resolution?.id||0)-Number(a.resolution?.id||0))[0];
 if(!file)return null;return {source:'peertube',id:v.uuid,title:String(d.name||v.name).slice(0,75),url:file.fileDownloadUrl||file.fileUrl,duration:d.duration,credit:[d.account?.displayName,d.licence?.label,base+'/videos/watch/'+v.uuid].filter(Boolean).join(' · ')};}));return checks.flatMap(x=>x.status==='fulfilled'&&x.value?[x.value]:[]);
 }));return results.flatMap(x=>x.status==='fulfilled'?x.value:[])}
