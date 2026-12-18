import {loadExpert} from './expert-loader.js';
// Serial CPU reference cache. Budget covers retained decoded tensors, not process RSS.
export function expertCache({maxBytes=128*2**20,loader=loadExpert}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('Invalid cache budget');
 const entries=new Map();let bytes=0;let tail=Promise.resolve();
 async function acquire(key){if(entries.has(key)){const v=entries.get(key);entries.delete(key);entries.set(key,v);return v.expert;}
 // Evict before decoding to avoid retaining old weights during allocation.
 entries.clear();bytes=0;
 const expert=await loader(key,{maxBytes});const size=(expert.residentBytes??expert.parameters*4);
 if(!Number.isSafeInteger(size)||size<1||size>maxBytes)throw Error('Expert exceeds cache budget');
 entries.set(key,{expert,size});bytes=size;return expert;}
 return {run(key,x){const job=tail.then(async()=>{const e=await acquire(key);return {output:e.forward(x),parameters:e.parameters};});tail=job.catch(()=>{});return job;},status(){return {residentBytes:bytes,residentExperts:entries.size,maxBytes};}};
}
