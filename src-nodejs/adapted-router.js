import {loadExpert} from './expert-loader.js';
import {loadAdapter} from './adapter-store.js';
import {pagedForward} from './paged-experts.js';
// Reference execution only: adapters must already be trained and bound to weights.
export async function adaptedForward(x, entries, scores, k, {maxExpertBytes=128*2**20,maxAdapterBytes=64*2**20,expertLoader=loadExpert,adapterLoader=loadAdapter}={}) {
 if(!Number.isSafeInteger(maxAdapterBytes)||maxAdapterBytes<1)throw Error('Invalid adapter budget');
 return pagedForward(x,entries,scores,k,{maxBytes:maxExpertBytes,loader:async(entry,options)=>{
  const expert=await expertLoader(entry.directory,options);
  if(!entry.adapter){if(expert.width!==x.length)throw Error('Adapter required');return expert;}
  const adapter=await adapterLoader(entry.adapter,expert,{maxBytes:maxAdapterBytes});
  if(adapter.targetWidth!==x.length||adapter.sourceWidth!==expert.width)throw Error('Adapter width mismatch');
  return {width:x.length,parameters:expert.parameters+adapter.input.length+adapter.output.length,forward:v=>adapter.forward(v)};
 }});
}
