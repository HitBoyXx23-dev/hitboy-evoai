import {open,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const MAX_HEADER=32*1024*1024;
export function parseHeader(buf){
 const h=JSON.parse(buf.toString()); const out=[];
 for(const [name,t] of Object.entries(h)){if(name==='__metadata__')continue;
 if(!Array.isArray(t.shape)||!t.shape.every(x=>Number.isSafeInteger(x)&&x>=0)||!Array.isArray(t.data_offsets)||t.data_offsets.length!==2||!t.data_offsets.every(x=>Number.isSafeInteger(x)&&x>=0)||t.data_offsets[1]<t.data_offsets[0])throw Error('Invalid tensor '+name);
 const m=name.match(/(?:^|\.)experts\.(\d+)(?:\.|$)/); const l=name.match(/(?:layers|blocks)\.(\d+)/);
 out.push({name,dtype:t.dtype,shape:t.shape,start:t.data_offsets[0],end:t.data_offsets[1],bytes:t.data_offsets[1]-t.data_offsets[0],expert:m?Number(m[1]):null,layer:l?Number(l[1]):null,packed:!m&&/(?:^|\.)experts\./.test(name)});
 } return out;
}
export async function range(source,start,end){
 const size=end-start+1;if(size<1||size>MAX_HEADER)throw Error('Invalid range size');
 if(source.startsWith('https://')){const u=new URL(source);if(u.hostname!=='huggingface.co')throw Error('Use a huggingface.co resolve URL');
 const r=await fetch(u,{headers:{Range:`bytes=${start}-${end}`},signal:AbortSignal.timeout(120000)});
 if(r.status!==206||!r.headers.get('content-range')?.startsWith(`bytes ${start}-${end}/`)){await r.body?.cancel();throw Error('Server did not honor exact range');}
 const chunks=[];let n=0;for await(const c of r.body){n+=c.length;if(n>size)throw Error('Oversized response');chunks.push(c);}if(n!==size)throw Error('Short range');return Buffer.concat(chunks);
 }
 const f=await open(source,'r');try{const b=Buffer.alloc(size);let n=0;while(n<size){const r=await f.read(b,n,size-n,start+n);if(!r.bytesRead)throw Error('Short file');n+=r.bytesRead;}return b;}finally{await f.close();}
}
export async function inspect(source){const b=await range(source,0,7);const n=Number(b.readBigUInt64LE());if(!Number.isSafeInteger(n)||n<2||n>MAX_HEADER)throw Error('Unsupported header size');const tensors=parseHeader(await range(source,8,7+n));return {source,base:8+n,tensors};}
export function select(info,layer,expert){return info.tensors.filter(t=>t.layer===layer&&t.expert===expert&&!t.packed);}
export async function extract(info,layer,expert,dir,budget=256*1024*1024){const ts=select(info,layer,expert);if(!ts.length)throw Error('No individually indexed expert tensors; packed experts not supported');const total=ts.reduce((a,t)=>a+t.bytes,0);if(total>budget)throw Error(`Selection ${total} bytes exceeds budget ${budget}`);await mkdir(dir,{recursive:true});const manifest={source:info.source,layer,expert,bytes:total,tensors:[]};for(const t of ts){const name=createHash('sha256').update(t.name).digest('hex')+'.bin';const path=join(dir,name);const f=await open(path+'.partial','wx');const hash=createHash('sha256');try{for(let p=t.start;p<t.end;p+=8*1024*1024){const b=await range(info.source,info.base+p,info.base+Math.min(t.end,p+8*1024*1024)-1);await f.writeFile(b);hash.update(b);}await f.close();await rename(path+'.partial',path);}catch(e){await f.close().catch(()=>{});await rm(path+'.partial',{force:true});throw e;}manifest.tensors.push({...t,file:name,sha256:hash.digest('hex')});}await writeFile(join(dir,'manifest.json'),JSON.stringify(manifest,null,2));return manifest;}
