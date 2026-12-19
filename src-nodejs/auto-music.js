import {cpuAudioInstallEnv} from './cpu-audio-env.js';
import {spawn} from 'node:child_process';
import {mkdir,writeFile,access,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
let pending;
export async function runtime(){
 if(!pending)pending=(async()=>{
  try{await access(new URL('../node_modules/@huggingface/transformers/package.json',import.meta.url));}catch(e){if(e.code!=='ENOENT')throw e;
   console.log('Installing optional CPU audio inference runtime...');
   await new Promise((ok,fail)=>{const win=process.platform==='win32';const args=['install','--no-save','--no-package-lock','--no-fund','@huggingface/transformers@3.7.2','kokoro-js@1.2.1'];const child=spawn(win?'cmd.exe':'npm',win?['/d','/c','npm',...args]:args,{cwd:new URL('../',import.meta.url),env:cpuAudioInstallEnv(),shell:false,stdio:'inherit',windowsHide:true});child.once('error',fail);child.once('close',c=>c===0?ok():fail(Error('Music runtime installation failed: '+c)));});
  }return import('@huggingface/transformers');
 })().catch(e=>{pending=undefined;throw e;});return pending;
}
export function encodeWav(audio,rate){
 if(!audio?.length||!Number.isInteger(rate)||rate<8000||rate>192000||audio.length>rate*120)throw Error('Invalid generated audio');
 const b=Buffer.alloc(44+audio.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(audio.length*2,40);
 for(let i=0;i<audio.length;i++){if(!Number.isFinite(audio[i]))throw Error('Nonfinite audio sample');b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,audio[i]))*32767),44+i*2);}return b;
}
export async function autoMusic(prompt,{signal,onProgress=console.log}={}){
 signal?.throwIfAborted();const {AutoTokenizer,MusicgenForConditionalGeneration,env}=await runtime();env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 onProgress('Preparing MusicGen ONNX model (first use downloads weights; CPU inference)...');
 const repo='Xenova/musicgen-small';
 if(!MusicgenForConditionalGeneration)throw Error('Installed Transformers runtime lacks MusicGen support');
 const tokenizer=await AutoTokenizer.from_pretrained(repo);
 const generator=await MusicgenForConditionalGeneration.from_pretrained(repo,{device:'cpu',dtype:'fp32',progress_callback:e=>{if(e.status==='initiate')onProgress('Downloading '+e.file);}});
 try{signal?.throwIfAborted();const inputs=await tokenizer(prompt,{padding:true});const result=await generator.generate({...inputs,max_new_tokens:256,do_sample:true,guidance_scale:3});signal?.throwIfAborted();const wav=encodeWav(result.data,32000);await mkdir('outputs',{recursive:true});const output=resolve('outputs',randomUUID()+'.wav');try{await writeFile(output,wav,{flag:'wx'});return output;}catch(e){if(e.code!=='EEXIST')await rm(output,{force:true});throw e;}}finally{await generator.dispose();}
}
