import {spawn} from 'node:child_process';
import {mkdir,rm,open} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
export function animatedPreview(image){return async(prompt,options={})=>{
 const {signal}=options;signal?.throwIfAborted();
 console.log('Video preview: generated still with animated camera movement; not neural motion generation.');
 const still=await image(prompt,options);await mkdir('outputs',{recursive:true});const output=resolve('outputs',randomUUID()+'.mp4');
 try{await new Promise((ok,fail)=>{const child=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-n','-i',still,'-vf',"scale=1024:1024,zoompan=z='1+0.0015*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=96:s=512x512:fps=24",'-frames:v','96','-c:v','libx264','-pix_fmt','yuv420p',output],{shell:false,windowsHide:true,signal,timeout:120000,stdio:['ignore','ignore','pipe']});let err='';child.stderr.on('data',b=>err=(err+b).slice(-4096));child.once('error',e=>fail(Error('Video preview requires FFmpeg on PATH: '+e.message)));child.once('close',c=>c===0?ok():fail(Error('Video encoding failed: '+err)));});const f=await open(output,'r');try{const b=Buffer.alloc(12);const r=await f.read(b);if(r.bytesRead!==12||b.toString('ascii',4,8)!=='ftyp')throw Error('Invalid MP4');}finally{await f.close();}return output;}catch(e){await rm(output,{force:true});throw e;}
};}
