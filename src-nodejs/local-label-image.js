import {resolve} from 'node:path';
import {runtime} from './auto-music.js';
import {readOcrImage} from './local-ocr.js';

export const labelProfiles=Object.freeze({
 vit:Object.freeze({repo:'Xenova/vit-base-patch16-224',revision:'66fef688e8dbe77dd9d5aa256353f9ad8b0ef799',dtype:'q8'}),
 mobilenet:Object.freeze({repo:'onnx-community/mobilenet_v2_1.0_224',revision:'c5903ea5f5bb219f02c85a778af0fedf14f502d8',dtype:'fp32'})
});
export const labelModel=labelProfiles.vit.repo;
export function parseLabelImageRequest(line) {
 const text=line.trim();
 if(text.startsWith('--')){
  const match=/^--model\s+(\S+)\s+(.+)$/s.exec(text);
  if(!match||!Object.hasOwn(labelProfiles,match[1]))throw Error('Use /label-image [--model vit|mobilenet] <local image>');
  return {model:match[1],input:match[2].trim()};
 }
 return {model:'vit',input:text};
}

// Input is decoded from local bytes, never from a URL. Only public runtime and
// model dependencies can be fetched. The image stays inside the local process.
export async function labelLocalImage(input,{signal,onProgress=console.log,model='vit'}={},{
 readImage=readOcrImage,
 loadRuntime=runtime
}={}) {
 signal?.throwIfAborted();
 if(!Object.hasOwn(labelProfiles,model))throw Error('Unknown local image model');
 const profile=labelProfiles[model];
 const name=input.trim().replace(/^"(.*)"$/s,'$1');
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(name))throw Error('Image labels require a local PNG or JPEG file, not a URL');
 const bytes=await readImage(resolve(name));
 signal?.throwIfAborted();
 const {pipeline,RawImage,env}=await loadRuntime();
 env.cacheDir=resolve('models','transformers');
 env.allowLocalModels=false;
 onProgress('Preparing local '+model+' classifier (first use downloads packaged model files)...');
 signal?.throwIfAborted();
 const image=await RawImage.fromBlob(new Blob([bytes]));
 signal?.throwIfAborted();
 const classifier=await pipeline('image-classification',profile.repo,{
  revision:profile.revision,device:'cpu',dtype:profile.dtype,progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}
 });
 try {
  signal?.throwIfAborted();
  const results=await classifier(image,{top_k:3});
  signal?.throwIfAborted();
  if(!Array.isArray(results)||!results.length||results.length>3||results.some(x=>typeof x?.label!=='string'||!x.label.trim()||!Number.isFinite(x.score)||x.score<0||x.score>1)){
   throw Error('Unexpected local image classifier output');
  }
  return results.map(({label,score})=>({label,score}));
 } finally {
  await classifier.dispose();
 }
}
