import {resolve} from 'node:path';
import {prepareAssets} from './media-prepare.js';
export const IMAGE_REPO='stable-diffusion-v1-5/stable-diffusion-v1-5';
export const IMAGE_FILE='v1-5-pruned-emaonly.safetensors';
export async function imageAssetPlan({fetcher=fetch,signal}={}){
 const response=await fetcher(`https://huggingface.co/api/models/${IMAGE_REPO}?blobs=true`,{signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('Image metadata unavailable: '+response.status);
 const m=await response.json(), f=m.siblings?.find(x=>x.rfilename===IMAGE_FILE);
 if(!/^[a-f0-9]{40}$/.test(m.sha??'')||!Number.isSafeInteger(f?.lfs?.size)||f.lfs.size<=0||f.lfs.size>8*1024**3||!/^[a-f0-9]{64}$/.test(f.lfs.sha256??''))throw Error('Image checkpoint metadata invalid');
 return [{file:IMAGE_FILE,url:`https://huggingface.co/${IMAGE_REPO}/resolve/${m.sha}/${IMAGE_FILE}`,bytes:f.lfs.size,sha256:f.lfs.sha256}];
}
export async function prepareAutoImage({root=resolve('models/image'),signal,fetcher=fetch,prepare=prepareAssets,onProgress=console.log}={}){
 onProgress(`Resolving image model: ${IMAGE_REPO}`);const plan=await imageAssetPlan({fetcher,signal});return prepare(plan,{root,signal,fetcher,onProgress,budget:8*1024**3});
}
