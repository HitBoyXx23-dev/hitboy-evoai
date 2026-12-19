import {cpuAudioInstallEnv} from './cpu-audio-env.js';
import {spawn} from 'node:child_process';
import {mkdir,access,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {encodeWav} from './auto-music.js';
import {windowsSpeech} from './windows-speech.js';
let pending;
async function load(){
 if(!pending)pending=(async()=>{
 try{await access(new URL('../node_modules/kokoro-js/package.json',import.meta.url));}catch(e){if(e.code!=='ENOENT')throw e;
 console.log('Installing Kokoro neural speech runtime...');
 await new Promise((ok,fail)=>{const win=process.platform==='win32';const args=['install','--no-save','--no-package-lock','kokoro-js@1.2.1','@huggingface/transformers@3.7.2'];const child=spawn(win?'cmd.exe':'npm',win?['/d','/c','npm',...args]:args,{cwd:new URL('../',import.meta.url),env:cpuAudioInstallEnv(),stdio:'inherit',shell:false});child.once('error',fail);child.once('close',c=>c===0?ok():fail(Error('Kokoro installation failed: '+c)));});}
 const {KokoroTTS}=await import('kokoro-js');console.log('Preparing Kokoro neural voices...');return KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'cpu'});
 })().catch(e=>{pending=undefined;throw e;});return pending;
}
export async function neuralSpeech(prompt,options={}){
 const {signal}=options;signal?.throwIfAborted();const match=prompt.match(/^--voice ([a-z]{2}_[a-z]+) (.+)$/s);const voice=match?.[1]??'af_heart';const text=match?.[2]??prompt;
 try{const model=await load();signal?.throwIfAborted();const audio=await model.generate(text,{voice});signal?.throwIfAborted();const wav=encodeWav(audio.audio,audio.sampling_rate);await mkdir('outputs',{recursive:true});const output=resolve('outputs',randomUUID()+'.wav');await writeFile(output,wav,{flag:'wx'});return output;}
 catch(e){signal?.throwIfAborted();if(process.platform!=='win32')throw e;console.warn('Neural speech failed; using Windows SAPI: '+e.message);return windowsSpeech(text,options);}
}
