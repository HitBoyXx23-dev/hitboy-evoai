import {open,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {runtime} from './auto-music.js';
import {decodePcmWav} from './auto-transcribe.js';

export const audioLabelProfile=Object.freeze({
 repo:'Xenova/ast-finetuned-audioset-10-10-0.4593',
 revision:'249a1fbf0286b40e7f1ed687a8ae396997bf7dc6',
});
const maxBytes=4*1024*1024, maxSamples=160000;

export async function readAudioLabelWav(path) {
 if(!path.toLowerCase().endsWith('.wav'))throw Error('Audio labels require a local PCM WAV file');
 const before=await stat(path);
 if(!before.isFile()||before.size<44||before.size>maxBytes)throw Error('Audio labels require a WAV under 4 MiB');
 const handle=await open(path,'r');
 try{
  const info=await handle.stat();
  if(!info.isFile()||info.size<44||info.size>maxBytes)throw Error('Invalid or oversized WAV');
  const bytes=Buffer.alloc(info.size);
  for(let offset=0;offset<bytes.length;){
   const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);
   if(!bytesRead)throw Error('WAV changed during read');
   offset+=bytesRead;
  }
  return decodePcmWav(bytes);
 }finally{await handle.close();}
}

export async function labelLocalAudio(input,{signal,onProgress=console.log}={},{
 readAudio=readAudioLabelWav,loadRuntime=runtime
}={}){
 signal?.throwIfAborted();
 const name=input.trim().replace(/^"(.*)"$/s,'$1');
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(name))throw Error('Audio labels require a local WAV file, not a URL');
 const audio=await readAudio(resolve(name));
 if(!(audio instanceof Float32Array)||!audio.length||audio.length>maxSamples)throw Error('Audio labels require a nonempty clip up to ten seconds');
 signal?.throwIfAborted();
 const {pipeline,env}=await loadRuntime();
 env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 onProgress('Preparing local CPU audio classifier (first use may download public model files)...');
 signal?.throwIfAborted();
 const classifier=await pipeline('audio-classification',audioLabelProfile.repo,{
  revision:audioLabelProfile.revision,device:'cpu',dtype:'q8',progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}
 });
 try{
  signal?.throwIfAborted();
  const result=await classifier(audio,{top_k:3});
  signal?.throwIfAborted();
  if(!Array.isArray(result)||!result.length||result.length>3||
   result.some(x=>typeof x?.label!=='string'||!x.label.trim()||!Number.isFinite(x.score)||x.score<0||x.score>1)){
   throw Error('Unexpected local audio classifier output');
  }
  return result.map(({label,score})=>({label,score}));
 }finally{await classifier.dispose();}
}
