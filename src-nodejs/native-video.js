import {spawn} from 'node:child_process';
import {mkdir,open,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
export function nativeVideo(config,{root='outputs',launch=spawn}={}) {
 if(typeof config.executable!=='string'||!config.executable.trim())throw Error('Video executable required');
 for(const [device,args] of Object.entries(config.profiles??{}))if(!['auto','cpu','gpu','hybrid'].includes(device)||!Array.isArray(args)||!args.every(x=>typeof x==='string')||!args.includes('{prompt}')||!args.includes('{output}'))throw Error('Invalid video profile: '+device);
 return async(prompt,{device='auto',signal}={})=>{
  const args=config.profiles?.[device];if(!args)throw Error('No native video profile for '+device);if(signal?.aborted)throw Error('Cancelled');
  await mkdir(root,{recursive:true});const output=resolve(root,randomUUID()+'.mp4');
  try{await new Promise((ok,fail)=>{const child=launch(config.executable,args.map(x=>x==='{prompt}'?prompt:x==='{output}'?output:x),{shell:false,windowsHide:true,stdio:['ignore','ignore','pipe'],signal,timeout:1800000});let err='';child.stderr.on('data',b=>{err=(err+b).slice(-4096)});child.once('error',fail);child.once('close',code=>code===0?ok():fail(Error('Video generator failed: '+err)));});
   const f=await open(output,'r');try{const b=Buffer.alloc(16);const {bytesRead}=await f.read(b,0,16,0);const size=(await f.stat()).size;if(bytesRead!==16||b.toString('ascii',4,8)!=='ftyp'||b.readUInt32BE(0)<16||b.readUInt32BE(0)>size)throw Error('Invalid MP4 header');}finally{await f.close();}return output;
  }catch(e){await rm(output,{force:true}).catch(()=>{});throw e;}
 };
}
