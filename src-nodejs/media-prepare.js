import {checkImageSpace} from "./image-health.js";
import {createHash,randomUUID} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,stat,link,rm} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
export async function prepareAssets(entries,{root='models/media',budget=20*1024**3,fetcher=fetch,signal,onProgress=()=>{}}={}){
 if(!Array.isArray(entries)||!Number.isSafeInteger(budget)||budget<0)throw Error('Invalid asset plan');
 const base=resolve(root),results=[];let remaining=budget;
 for(const e of entries){
  signal?.throwIfAborted();
  const u=new URL(e.url);if(u.origin!=='https://huggingface.co'||! /\/resolve\/[a-f0-9]{40}\//.test(u.pathname)||u.username||u.password)throw Error('Require pinned Hugging Face URL');
  if(typeof e.file!=='string'||!e.file||!Number.isSafeInteger(e.bytes)||e.bytes<=0||! /^[a-f0-9]{64}$/.test(e.sha256))throw Error('Invalid asset metadata');
  const path=resolve(base,e.file);if(!path.startsWith(base+sep))throw Error('Asset outside model directory');
  const verify=async()=>{const s=await stat(path);if(s.size!==e.bytes)throw Error('Existing asset size mismatch');const h=createHash('sha256');for await(const b of createReadStream(path))h.update(b);if(h.digest('hex')!==e.sha256)throw Error('Existing asset checksum mismatch');};
  try{onProgress(`Checking cached asset: ${e.file}`);await verify();onProgress(`Verified cached weights: ${e.file}`);results.push({file:e.file,status:'cached'});continue;}catch(err){if(err.code!=='ENOENT')throw err;}
  if(e.bytes>remaining)throw Error('Download budget exceeded');
  await mkdir(dirname(path),{recursive:true});await checkImageSpace(dirname(path),e.bytes);const tmp=path+'.'+randomUUID()+'.partial';
  try{onProgress(`Downloading ${e.file} (${(e.bytes/2**20).toFixed(1)} MiB)`);let last=0;const r=await fetcher(u,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(3600000)]):AbortSignal.timeout(3600000)});if(!r.ok||!r.body)throw Error('Download failed: '+r.status);let n=0;const h=createHash('sha256');await pipeline(Readable.fromWeb(r.body),new Transform({transform(b,_,cb){n+=b.length;if(n>e.bytes)return cb(Error('Asset exceeds declared size'));h.update(b);if(n===e.bytes||Date.now()-last>=1000){last=Date.now();onProgress(`${e.file}: ${(n/2**20).toFixed(1)} / ${(e.bytes/2**20).toFixed(1)} MiB (${(100*n/e.bytes).toFixed(1)}%)`);}cb(null,b);}}),createWriteStream(tmp,{flags:'wx'}),{signal});if(n!==e.bytes||h.digest('hex')!==e.sha256)throw Error('Asset integrity mismatch');await link(tmp,path);onProgress(`SHA-256 verified: ${e.file}`);remaining-=n;results.push({file:e.file,status:'downloaded'});}finally{await rm(tmp,{force:true});}
 }
 return results;
}
