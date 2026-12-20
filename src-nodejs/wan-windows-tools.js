import pins from './wan-windows-tool-pins.json' with {type:'json'};
import {createHash} from 'node:crypto';
import {inflateRawSync} from 'node:zlib';
import {readFile,lstat,writeFile,link,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function withWindowsVideoTools(fn,{root=resolve('models/video/tool-cache'),signal,fetcher=fetch,onProgress=console.log,needSd=true,needFf=true}={}){
 await mkdir(root,{recursive:true});
 const dir=await mkdtemp(join(root,'.windows-wan-'));
 const tools={};
 try{
  for(const [key,p] of Object.entries(pins)){
   if(!(key==='sd'?needSd:needFf))continue;
   signal?.throwIfAborted();
   const dest=join(dir,key);await mkdir(dest);
   const cache=join(root,'win-x64-'+p.sha256+'.zip');
   let buf,cached=false;
   try{
    const st=await lstat(cache);
    if(!st.isFile()||st.size!==p.bytes)throw Error('Pinned archive cache size/type mismatch; move the file aside: '+cache);
    buf=await readFile(cache,{signal});cached=true;
   }catch(e){
    if(e.code!=='ENOENT')throw e;
    onProgress('Downloading pinned Windows x64 '+key+' tools ('+Math.ceil(p.bytes/1e6)+' MB)...');
    const response=await fetcher(p.url,{signal:AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(300000)])});
    if(!response.ok||!response.body)throw Error('Tools download HTTP '+response.status);
    buf=Buffer.alloc(p.bytes);let n=0;
    for await(const b of response.body){
     signal?.throwIfAborted();
     if(b.length+n>p.bytes)throw Error('Tool archive exceeds pinned size');
     buf.set(b,n);n+=b.length;
    }
    if(n!==p.bytes)throw Error('Tool archive size mismatch');
   }
   if(buf.length!==p.bytes||digest(buf)!==p.sha256)throw Error('Tool archive SHA-256 mismatch');
   // Offsets were measured from the exact immutable publisher archives. Do
   // not interpret or extract paths from ZIP headers. Only pinned slices
   // are inflated, with an exact output cap and a second per-file digest.
   for(const m of p.files){
    signal?.throwIfAborted();
    const bytes=inflateRawSync(buf.subarray(m.offset,m.offset+m.compressed),{maxOutputLength:m.bytes});
    if(bytes.length!==m.bytes||digest(bytes)!==m.sha256)throw Error('Tool member SHA-256 or size mismatch: '+m.name);
    await writeFile(join(dest,m.name),bytes,{flag:'wx',mode:0o700,signal});
   }
   if(!cached){
    const partial=join(dir,key+'.zip');await writeFile(partial,buf,{flag:'wx',mode:0o600,signal});
    try{await link(partial,cache);}catch(e){if(e.code!=='EEXIST')throw e;}
   }
   if(key==='sd')tools.exe=join(dest,'sd-cli.exe');
   else{tools.ffmpeg=join(dest,'ffmpeg.exe');tools.ffprobe=join(dest,'ffprobe.exe');}
  }
  signal?.throwIfAborted();
  return await fn(tools);
 }finally{await rm(dir,{recursive:true,force:true});}
}
