import {resolve} from 'node:path';
import {runtime} from './auto-music.js';
import {readOcrImage} from './local-ocr.js';
export const captionProfile=Object.freeze({
 repo:'Xenova/vit-gpt2-image-captioning',revision:'077550ae0729f9af280c9d885ea9b0380fc8e815',
});
export async function captionLocalImage(input,{signal,onProgress=console.log}={},{
 readImage=readOcrImage,loadRuntime=runtime
}={}){
 signal?.throwIfAborted();
 const name=input.trim().replace(/^"(.*)"$/s,'$1');
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(name))throw Error('Captions require a local PNG or JPEG, not a URL');
 const bytes=await readImage(resolve(name));signal?.throwIfAborted();
 const {pipeline,RawImage,env}=await loadRuntime();
 env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 const image=await RawImage.fromBlob(new Blob([bytes]));
 signal?.throwIfAborted();
 onProgress('Preparing local CPU image caption model (first use may download public model files)...');
 signal?.throwIfAborted();
 const model=await pipeline('image-to-text',captionProfile.repo,{
  revision:captionProfile.revision,device:'cpu',dtype:'q8',
  progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}
 });
 try{
  signal?.throwIfAborted();
  const results=await model(image,{max_new_tokens:40});
  signal?.throwIfAborted();
  if(!Array.isArray(results)||results.length!==1||typeof results[0]?.generated_text!=='string'||!results[0].generated_text.trim()){
   throw Error('Unexpected local image caption result');
  }
  return results[0].generated_text.trim();
 }finally{await model.dispose();}
}
