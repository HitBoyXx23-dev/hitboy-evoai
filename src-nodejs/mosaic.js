import {loadExpert} from './expert-loader.js';
import {loadAdapter} from './adapter-store.js';
import {pagedForward} from './paged-experts.js';
// Serial, bounded CPU reference executor. Scores are supplied by caller, not a trained router.
export function mosaic({maxBytes=128*2**20,expertLoader=loadExpert,adapterLoader=loadAdapter}={}) {
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('Invalid Mosaic budget');
 let resident=null, tail=Promise.resolve(), hits=0, loads=0;
 async function acquire(entry,width){
  if(resident?.directory===entry.directory&&resident?.adapter===entry.adapter&&resident?.width===width){hits++;return resident.value;}
  resident=null;
  const e=await expertLoader(entry.directory,{maxBytes});
  const bytes=(e.residentBytes??e.parameters*4);
  if(!Number.isSafeInteger(bytes)||bytes<1||bytes>maxBytes)throw Error('Expert budget exceeded');
  let value=e, retained=bytes;
  if(entry.adapter){
   const remaining=maxBytes-bytes;
   if(remaining<1)throw Error('No adapter budget');
   const a=await adapterLoader(entry.adapter,e,{maxBytes:remaining});
   if(a.sourceWidth!==e.width||a.targetWidth!==width)throw Error('Adapter width mismatch');
   const n=a.input.length+a.output.length;retained+=n*4;
   if(retained>maxBytes)throw Error('Combined budget exceeded');
   value={width,parameters:e.parameters+n,forward:x=>a.forward(x)};
  }else if(e.width!==width)throw Error('Adapter required');
  resident={directory:entry.directory,adapter:entry.adapter,width,value,bytes:retained};loads++;return value;
 }
 return {forward(x,entries,scores,k){const job=tail.then(()=>pagedForward(x,entries,scores,k,{maxBytes,loader:entry=>acquire(entry,x.length)}));tail=job.catch(()=>{});return job;},status(){return {residentBytes:resident?.bytes??0,hits,loads,maxBytes,languageIntegrated:false};},clear(){const job=tail.then(()=>{resident=null;});tail=job.catch(()=>{});return job;}};
}
