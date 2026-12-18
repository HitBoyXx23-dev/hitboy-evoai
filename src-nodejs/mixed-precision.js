import {evaluateExpert} from './quantization-evaluate.js';
import {quantizedMatvec} from './quantized-expert.js';
export function mixedExpert(reference,weights){
 const {width,inner,parameters}=reference;
 const residentBytes=Object.values(weights).reduce((n,p)=>n+p.data.byteLength+p.scales.byteLength,0);
 return {width,inner,parameters,weights,residentBytes,forward(x){if(x.length!==width)throw Error('Shape mismatch');const g=quantizedMatvec(weights.gate,x,inner),u=quantizedMatvec(weights.up,x,inner);for(let i=0;i<inner;i++)g[i]=g[i]/(1+Math.exp(-g[i]))*u[i];return quantizedMatvec(weights.down,g,width);}};
}
// Greedy bounded search, not a globally optimal assignment.
export async function chooseMixedPrecision(reference,load,probes,{maxError=0.05}={}){
 if(!Number.isFinite(maxError)||maxError<0)throw Error('Invalid tolerance');
 let best=await load(8);const initial=evaluateExpert(reference,best,probes),results=[{bits:8,...initial}];
 if(initial.worstRelativeError>maxError)return {bits:16,expert:reference,results};
 for(const bits of [4,2,1]){const candidate=await load(bits);for(const key of ['gate','up','down']){const trial=mixedExpert(reference,{...best.weights,[key]:candidate.weights[key]});if(trial.residentBytes>=best.residentBytes)continue;const metrics=evaluateExpert(reference,trial,probes);results.push({projection:key,bits,...metrics});if(metrics.worstRelativeError<=maxError)best=trial;}}
 return {bits:Object.fromEntries(Object.entries(best.weights).map(([k,p])=>[k,p.bits])),expert:best,results};
}
