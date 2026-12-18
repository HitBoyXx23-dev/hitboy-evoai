import {openExpertSnapshot} from './quantized-expert.js';
import {loadExpert} from './expert-loader.js';
import {join} from 'node:path';
// Prefer a validated local snapshot; preserve original weights as fallback.
export async function loadAdaptiveExpert(dir,{maxBytes=128*2**20,onFallback=()=>{}}={}){
 try{return {...await openExpertSnapshot(join(dir,'quantized'),{maxBytes}),storage:'quantized'};}
 catch(e){onFallback(e.message);return {...await loadExpert(dir,{maxBytes}),storage:'bf16'};}
}
