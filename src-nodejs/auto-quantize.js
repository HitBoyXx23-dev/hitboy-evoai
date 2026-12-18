import {loadExpert} from './expert-loader.js';
import {loadQuantizedExpert,saveExpertSnapshot,openExpertSnapshot} from './quantized-expert.js';
import {choosePrecision,evaluateExpert} from './quantization-evaluate.js';
import {chooseMixedPrecision} from './mixed-precision.js';
import {join} from 'node:path';
export function calibrationProbes(width){
 if(!Number.isSafeInteger(width)||width<1||width>65536)throw Error('Unsupported probe width');
 let state=123456789;return Array.from({length:4},(_,k)=>Float32Array.from({length:width},()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (k===0?1:state/2147483648-1)/Math.sqrt(width);}));
}
export async function prepareQuantized(dir,{maxBytes=128*2**20,maxError=0.05,mixed=false}={}){
 const reference=await loadExpert(dir,{maxBytes:Math.floor(maxBytes/4)});
 const probes=calibrationProbes(reference.width),target=join(dir,'quantized');
 try{const cached=await openExpertSnapshot(target,{maxBytes:Math.floor(maxBytes/2)});const metrics=evaluateExpert(reference,cached,probes);if(metrics.worstRelativeError<=maxError)return {status:'cached',metrics,residentBytes:cached.residentBytes};throw Error('Cached snapshot failed calibration');}catch(e){if(e.code!=='ENOENT')throw e;}
 const result=await (mixed?chooseMixedPrecision:choosePrecision)(reference,bits=>loadQuantizedExpert(dir,{bits,maxBytes:Math.floor(maxBytes*(mixed?0.5:0.75))}),probes,{maxError});
 if(result.bits===16)return {status:'original retained',bits:16,results:result.results};
 await saveExpertSnapshot(target,result.expert.weights,reference.width,reference.inner);
 return {status:'saved',bits:result.bits,results:result.results,residentBytes:result.expert.residentBytes};
}
