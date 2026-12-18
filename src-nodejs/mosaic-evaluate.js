import {createRouter} from './mosaic-router.js';
// Evaluate on explicitly supplied held-out representations, not generated text.
export async function evaluateRouter(engine,entries,spec,samples,{maxEvaluations=256}={}){
 const router=createRouter(spec.width,spec.count,spec.weights);
 if(entries.length!==spec.count||!Array.isArray(samples)||!samples.length||!Number.isSafeInteger(maxEvaluations)||samples.length*entries.length>maxEvaluations)throw Error('Invalid evaluation budget');
 let selectedLoss=0,oracleLoss=0,baselineLoss=0,correct=0;
 for(const {x,y} of samples){
  if(x.length!==spec.width||y.length!==spec.width||!x.every(Number.isFinite)||!y.every(Number.isFinite))throw Error('Invalid evaluation pair');
  const scores=router.scores(x),chosen=scores.indexOf(Math.max(...scores)),losses=[];
  for(const entry of entries){const {out}=await engine.forward(Float32Array.from(x),[entry],[0],1);if(out.length!==y.length||!out.every(Number.isFinite))throw Error('Invalid evaluation output');losses.push(out.reduce((sum,v,i)=>sum+(v-y[i])**2,0)/y.length);}
  const best=Math.min(...losses);selectedLoss+=losses[chosen];oracleLoss+=best;baselineLoss+=losses[0];correct+=Number(losses[chosen]===best);
 }
 const n=samples.length;return {samples:n,evaluations:n*entries.length,selectedMse:selectedLoss/n,oracleMse:oracleLoss/n,firstExpertMse:baselineLoss/n,oracleAgreement:correct/n,languageIntegrated:false};
}
