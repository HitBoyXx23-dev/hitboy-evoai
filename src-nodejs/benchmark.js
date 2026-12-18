import {score,validateScore} from "./benchmark-score.js";
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
// Exact-match evaluation only. Answers never enter the inference callback.
export async function benchmark(predict, cases, {signal, tokenCount, maxTokens=512}={}) {
 if(!Array.isArray(cases)||!cases.length||cases.length>10000||!Number.isInteger(maxTokens)||maxTokens<1||maxTokens>8192)throw Error('Invalid benchmark budget');
 const ids=new Set();
 for(const c of cases){if(typeof c.id!=='string'||ids.has(c.id)||typeof c.prompt!=='string'||!c.prompt.trim()||typeof c.answer!=='string'||!c.answer.trim())throw Error('Invalid benchmark case');validateScore(c);ids.add(c.id);}
 const results=[];let peakRss=process.memoryUsage().rss;
 for(const c of cases){
  if(signal?.aborted)throw Error('Cancelled');
  const start=performance.now();let output='',error=null,tokens=null;
  const timer=setInterval(()=>{peakRss=Math.max(peakRss,process.memoryUsage().rss);},100);timer.unref();
  try{output=await predict(c.prompt,{signal,maxTokens,temperature:0});if(typeof output!=='string')throw Error('Non-text response');if(tokenCount)tokens=await tokenCount(output);}
  catch(e){if(signal?.aborted)throw Error('Cancelled');error=String(e.message??e);}
  finally{clearInterval(timer);peakRss=Math.max(peakRss,process.memoryUsage().rss);}
  results.push({id:c.id,metric:c.metric??"exact-match",correct:!error&&score(c,output),output,error,tokens,elapsedMs:performance.now()-start});
 }
 const correct=results.filter(r=>r.correct).length;
 return {metric:cases.every(c=>!c.metric||c.metric==='exact-match')?'exact-match':'per-case',datasetSha256:createHash('sha256').update(JSON.stringify(cases)).digest('hex'),cases:cases.length,correct,accuracy:correct/cases.length,errors:results.filter(r=>r.error).length,peakProcessRssBytes:peakRss,maxTokens,results};
}
