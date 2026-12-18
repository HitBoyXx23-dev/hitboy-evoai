// Conservative template reserve; never silently truncate the user's request.
export function fitPrompt(prompt,system,contextSize,requested,count){
 const available=contextSize-count(prompt)-count(system)-64;
 if(available<32)throw Error('Request exceeds available context. Use /reset, shorten the request or increase CONTEXT_SIZE.');
 return Math.min(requested,available);
}
