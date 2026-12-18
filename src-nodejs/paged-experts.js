import {loadExpert} from './expert-loader.js';
// Sequential, uncached CPU execution. The budget is per loader, not process RSS.
export async function pagedForward(x, entries, scores, k, {maxBytes=128*2**20, loader=loadExpert}={}) {
 if (!x.length || !x.every(Number.isFinite) || entries.length!==scores.length || !scores.every(Number.isFinite) || !Number.isInteger(k) || k<1 || k>entries.length || !Number.isSafeInteger(maxBytes) || maxBytes<1) throw Error('Invalid paged routing');
 const selected=scores.map((s,i)=>({s,i})).sort((a,b)=>b.s-a.s||a.i-b.i).slice(0,k);
 const norm=selected.reduce((n,v)=>n+Math.exp(v.s-selected[0].s),0);
 const out=new Float32Array(x.length); let executedParameters=0;
 for(const {s,i} of selected){
  const expert=await loader(entries[i],{maxBytes});
  if(expert.width!==x.length) throw Error('Expert width mismatch');
  const y=await expert.forward(x);
  if(y.length!==x.length || !y.every(Number.isFinite)) throw Error('Invalid expert output');
  const w=Math.exp(s-selected[0].s)/norm;
  for(let j=0;j<x.length;j++)out[j]+=w*y[j];
  executedParameters+=expert.parameters;
 }
 return {out,selected:selected.map(v=>v.i),executedParameters};
}

export async function streamingPagedForward(x,entries,scores,k,options={}){
 const {loadStreamingExpert}=await import('./stream-expert.js');
 return pagedForward(x,entries,scores,k,{...options,loader:loadStreamingExpert});
}

export async function adaptivePagedForward(x,entries,scores,k,options={}){
 const {loadAdaptiveExpert}=await import('./adaptive-expert.js');
 return pagedForward(x,entries,scores,k,{...options,loader:(dir,budget)=>loadAdaptiveExpert(dir,{...budget,onFallback:options.onFallback})});
}
