// Deterministic reference evaluation. Synthetic probes are not task benchmarks.
export function evaluateExpert(reference,candidate,probes){
 if(reference.width!==candidate.width||!Array.isArray(probes)||!probes.length)throw Error('Invalid evaluation inputs');
 let worst=0,total=0;
 for(const x of probes){if(x.length!==reference.width||!x.every(Number.isFinite))throw Error('Invalid probe');const a=reference.forward(x),b=candidate.forward(x);if(a.length!==b.length||!a.every(Number.isFinite)||!b.every(Number.isFinite))throw Error('Invalid output');let error=0,energy=0;for(let i=0;i<a.length;i++){error+=(a[i]-b[i])**2;energy+=a[i]**2;}const relative=Math.sqrt(error/Math.max(energy,1e-20));worst=Math.max(worst,relative);total+=relative;}
 return {probes:probes.length,worstRelativeError:worst,meanRelativeError:total/probes.length};
}
export async function choosePrecision(reference,load,probes,{maxError=0.05}={}){
 if(!Number.isFinite(maxError)||maxError<0)throw Error('Invalid tolerance');const results=[];
 for(const bits of [1,2,4,8]){const candidate=await load(bits);const metrics=evaluateExpert(reference,candidate,probes);results.push({bits,...metrics});if(metrics.worstRelativeError<=maxError)return {bits,expert:candidate,results};}
 return {bits:16,expert:reference,results};
}
