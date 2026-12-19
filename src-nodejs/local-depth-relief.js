import {mkdir,open,rename,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {runtime} from './auto-music.js';
import {readOcrImage} from './local-ocr.js';
import {depthReliefGlb} from './depth-mesh.js';

export const depthRepo='Xenova/depth-anything-small-hf';
export const depthRevision='2e942621ab9f2371c1df9eb223291b5ac31475e6';
export const depthProfiles=Object.freeze({
 v1:Object.freeze({repo:depthRepo,revision:depthRevision}),
 v2:Object.freeze({repo:'onnx-community/depth-anything-v2-small-ONNX',revision:'c3b67641fd837b2368757101311e5d21e511441e'})
});
export function parseDepthReliefRequest(line) {
 let input=line.trim(),model='v1',selected=false,solid=false;
 const usage='Use /depth-relief [--model v1|v2] [--solid] <local image>';
 while(input.startsWith('--')){
  let match;
  if((match=/^--model\s+(\S+)\s+(.+)$/s.exec(input))&&!selected&&Object.hasOwn(depthProfiles,match[1])){
   model=match[1];selected=true;input=match[2].trim();continue;
  }
  if((match=/^--solid\s+(.+)$/s.exec(input))&&!solid){solid=true;input=match[1].trim();continue;}
  throw Error(usage);
 }
 if(!input)throw Error(usage);
 return {model,input,...(solid?{solid:true}:{})};
}
export async function encodeDepthTexture(image) {
 return image.toSharp().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true})
  .flatten({background:'#ffffff'}).toColourspace('srgb').png().toBuffer();
}
export async function generateDepthRelief(input,{signal,onProgress=console.log,model='v1',solid=false}={},{
 readImage=readOcrImage,loadRuntime=runtime,encodeTexture=encodeDepthTexture,root='outputs'
}={}) {
 signal?.throwIfAborted();
 if(!Object.hasOwn(depthProfiles,model))throw Error('Unknown local depth model');
 const profile=depthProfiles[model];
 const name=input.trim().replace(/^"(.*)"$/s,'$1');
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(name))throw Error('Depth relief requires a local PNG or JPEG');
 const bytes=await readImage(resolve(name));
 signal?.throwIfAborted();
 const {pipeline,RawImage,env}=await loadRuntime();
 env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 const image=await RawImage.fromBlob(new Blob([bytes]));
 const texture=await encodeTexture(image);
 signal?.throwIfAborted();
 onProgress('Preparing local CPU depth model '+model+' (first use may download public model files)...');
 const depth=await pipeline('depth-estimation',profile.repo,{revision:profile.revision,device:'cpu',dtype:'fp32',
  progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}
 });
 let mesh;
 try{signal?.throwIfAborted();const result=await depth(image);signal?.throwIfAborted();mesh=depthReliefGlb(result.predicted_depth,image.width/image.height,profile,texture,{solid});}
 finally{await depth.dispose();}
 signal?.throwIfAborted();await mkdir(root,{recursive:true});
 const out=resolve(root,randomUUID()+'.glb'),temp=out+'.part';
 const handle=await open(temp,'wx');
 try{
  try{await handle.writeFile(mesh,{signal});}finally{await handle.close();}
  signal?.throwIfAborted();await rename(temp,out);
  return out;
 }catch(e){await rm(temp,{force:true});throw e;}
}
