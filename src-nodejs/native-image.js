import {runtimeEnvironment} from './windows-runtime-path.js';
import {spawn} from 'node:child_process';
import {mkdir,open,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
export function nativeImage(config,{root='outputs',launch=spawn}={}) {
 if(typeof config.executable!=='string'||!config.executable.trim())throw Error('Image executable required');
 for(const [device,args] of Object.entries(config.profiles??{}))if(!['auto','cpu','gpu','hybrid'].includes(device)||!Array.isArray(args)||!args.every(x=>typeof x==='string')||!args.includes('{prompt}')||!args.includes('{output}'))throw Error('Invalid image profile: '+device);
 return async(prompt,{device='auto',signal,onProgress=()=>{},timeout=3600000}={})=>{
  if(!Number.isSafeInteger(timeout)||timeout<1000||timeout>7200000)throw Error('Invalid image timeout');
  const args=config.profiles?.[device];if(!args)throw Error('No native image profile for '+device);if(signal?.aborted)throw Error('Cancelled');
  await mkdir(root,{recursive:true});const output=resolve(root,randomUUID()+'.png');
  try{onProgress('Starting image generation (timeout '+Math.round(timeout/60000)+' minutes)');await new Promise((ok,fail)=>{const child=launch(config.executable,args.map(x=>x==='{prompt}'?prompt:x==='{output}'?output:x),{cwd:dirname(resolve(config.executable)),env:runtimeEnvironment(),shell:false,windowsHide:true,stdio:['ignore','pipe','pipe'],signal,timeout});let err='';const report=b=>{const text=String(b).trim();if(text)onProgress(text.slice(-4096));};child.stdout?.on('data',report);child.stderr.on('data',b=>{err=(err+b).slice(-4096);report(b)});child.once('error',fail);child.once('close',code=>code===0?ok():fail(Error('Image generator failed (exit '+code+'): '+err)));});
   const f=await open(output,'r');try{const b=Buffer.alloc(24);const {bytesRead}=await f.read(b,0,24,0);if(bytesRead!==24||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR'||!b.readUInt32BE(16)||!b.readUInt32BE(20))throw Error('Invalid PNG header');}finally{await f.close();}return output;
  }catch(e){await rm(output,{force:true}).catch(()=>{});throw e;}
 };
}
