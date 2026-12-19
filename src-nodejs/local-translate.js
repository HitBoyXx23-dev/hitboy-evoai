import {resolve} from 'node:path';
import {runtime} from './auto-music.js';

export const translationProfiles=Object.freeze({
 'en-es':Object.freeze({repo:'Xenova/opus-mt-en-es',revision:'4b002a4c7edd54a7ced58877258b87f7efd3f892'}),
 'en-fr':Object.freeze({repo:'Xenova/opus-mt-en-fr',revision:'28726206f80896b90035bd99cccd5cc1e151f916'}),
 'es-en':Object.freeze({repo:'Xenova/opus-mt-es-en',revision:'eadfd7c658a9d8929ac3b8e996b68a68e2c7d480'}),
});

export function parseTranslationRequest(line){
 const match=/^(\S+)\s+(.+)$/s.exec(line.trim());
 if(!match||!Object.hasOwn(translationProfiles,match[1]))throw Error('Use /translate en-es|es-en|en-fr <short text>');
 const text=match[2].trim();
 if(!text||text.length>512)throw Error('Translation needs 1–512 characters');
 return {direction:match[1],text};
}

export async function localTranslate(input,{signal,onProgress=console.log}={},{
 loadRuntime=runtime
}={}){
 signal?.throwIfAborted();
 const {direction,text}=parseTranslationRequest(input), profile=translationProfiles[direction];
 const {pipeline,env}=await loadRuntime();
 env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 signal?.throwIfAborted();
 onProgress('Preparing local CPU '+direction+' translation (first use may download public model files)...');
 signal?.throwIfAborted();
 const translator=await pipeline('translation',profile.repo,{
  revision:profile.revision,device:'cpu',dtype:'q8',
  progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}
 });
 try{
  signal?.throwIfAborted();
  const r=await translator(text,{max_new_tokens:160});
  signal?.throwIfAborted();
  if(!Array.isArray(r)||r.length!==1||typeof r[0]?.translation_text!=='string'||!r[0].translation_text.trim()){
   throw Error('Unexpected local translation output');
  }
  return r[0].translation_text.trim();
 }finally{await translator.dispose();}
}
