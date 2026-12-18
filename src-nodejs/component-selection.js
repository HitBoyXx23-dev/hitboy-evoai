// Greedy measured marginal coverage under a persistent weight budget.
// Losses must come from comparable held-out representation evaluations.
export function selectComponents(candidates, baseline, maxBytes) {
 if(!Array.isArray(candidates)||!baseline.length||!baseline.every(v=>Number.isFinite(v)&&v>=0)||!Number.isSafeInteger(maxBytes)||maxBytes<0)throw Error('Invalid selection budget or baseline');
 const ids=new Set();
 for(const c of candidates){if(typeof c.id!=='string'||!c.id||ids.has(c.id)||!Number.isSafeInteger(c.bytes)||c.bytes<=0||!Array.isArray(c.losses)||c.losses.length!==baseline.length||!c.losses.every(v=>Number.isFinite(v)&&v>=0))throw Error('Invalid component');ids.add(c.id);}
 const losses=Array.from(baseline),selected=[];let bytes=0;const remaining=[...candidates];
 while(remaining.length){let best=-1,ratio=0;for(let i=0;i<remaining.length;i++){const c=remaining[i];if(c.bytes>maxBytes-bytes)continue;const gain=losses.reduce((s,v,j)=>s+Math.max(0,v-c.losses[j]),0)/c.bytes;if(gain>ratio){best=i;ratio=gain;}}
 if(best<0)break;const [c]=remaining.splice(best,1);selected.push(c.id);bytes+=c.bytes;for(let j=0;j<losses.length;j++)losses[j]=Math.min(losses[j],c.losses[j]);}
 return {selected,bytes,oracleLoss:losses.reduce((a,b)=>a+b,0)/losses.length,baselineLoss:baseline.reduce((a,b)=>a+b,0)/baseline.length,languageIntegrated:false};
}
