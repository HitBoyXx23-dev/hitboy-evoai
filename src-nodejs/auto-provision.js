import {createLocalAssetVerifier} from './auto-language.js';
import {installPinned} from './install-pinned.js';
import {resolve} from 'node:path';
// Verify existing files first. Download only the requested checkpoint, not the entire catalog.
export function autoPrepareLanguage({env=process.env,root=resolve('models'),verify=createLocalAssetVerifier({env,root}),install=installPinned,onProgress=console.log}={}){
 const pending=new Map();
 return async(p,signal)=>{
  signal?.throwIfAborted();
  try{return await verify(p,signal);}catch(e){if(e.code!=='ENOENT'||env[p.variable]||env.EVOAI_AUTO_INSTALL==='0')throw e;}
  if(!pending.has(p.id)){
   const task=(async()=>{onProgress(`Installing ${p.id} (${Math.ceil(p.bytes/2**20)} MiB); first use only. Source: ${p.repo}`);await install(p,{root,signal,onProgress});return verify(p,signal);})();
   pending.set(p.id,task);
  }
  try{const asset=await pending.get(p.id);signal?.throwIfAborted();return asset;}finally{pending.delete(p.id);}
 };
}
