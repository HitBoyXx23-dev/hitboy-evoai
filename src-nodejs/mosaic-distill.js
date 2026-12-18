import {createRouter} from './mosaic-router.js';
// Calibrate routing from paired representations and desired residual outputs.
// Teachers must supply aligned vectors; no token-generation hook is implied.
export async function calibrate(engine,entries,samples,{epochs=20,rate=.05,maxEvaluations=256}={}){
 if(!Array.isArray(entries)||!entries.length||!Array.isArray(samples)||!samples.length||!Number.isSafeInteger(maxEvaluations)||maxEvaluations<1||samples.length*entries.length>maxEvaluations)throw Error('Invalid calibration budget');
 const width=samples[0].x.length, router=createRouter(width,entries.length), labels=[];
 for(const {x,y} of samples){if(x.length!==width||y.length!==width||!x.every(Number.isFinite)||!y.every(Number.isFinite))throw Error('Invalid paired representation');}
 let evaluations=0;
 for(const {x,y} of samples){let best=Infinity,label=-1;for(let i=0;i<entries.length;i++){const result=await engine.forward(Float32Array.from(x),[entries[i]],[0],1);if(result.out.length!==width||!result.out.every(Number.isFinite))throw Error('Invalid expert output');const loss=result.out.reduce((s,v,j)=>s+(v-y[j])**2,0)/width;evaluations++;if(loss<best){best=loss;label=i;}}if(label<0)throw Error('No valid expert');labels.push({x,label});}
 const loss=router.train(labels,{epochs,rate});return {router:router.export(),loss,evaluations,labels:labels.map(v=>v.label)};
}
