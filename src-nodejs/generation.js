// Shared visible-answer retry policy for core and ensemble modes.
export function incomplete(answer){return typeof answer!=='string'||!answer.trim()||/\b(?:an?|the|and|or|of|to|is|with|as)\s*$/i.test(answer);}
export async function generateVisible(run,model,question,options={}){
 const {onTextChunk,retryQuestion=question,...opts}=options;
 const check=()=>{if(opts.signal?.aborted)throw Error('Cancelled');};
 check();let answer=await run(model,question,opts);check();
 if(incomplete(answer)){const retry=await run(model,`Answer completely and concisely:\n${retryQuestion}`,{...opts,temperature:0.3,maxTokens:Math.max(512,opts.maxTokens??512)});check();if(!incomplete(retry)||!answer?.trim())answer=retry;}
 if(incomplete(answer))throw Error('No complete visible answer after retry. Try /reset or a shorter request.');
 onTextChunk?.(answer);return answer;
}
