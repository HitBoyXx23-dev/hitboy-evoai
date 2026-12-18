// Reference token decoder: supplied embeddings and output head, not a GGUF transformer.
export function createMosaicDecoder({width, embeddings, head, hook, layer=0}) {
 if(!Number.isSafeInteger(width)||width<1||!Array.isArray(embeddings)||!embeddings.length||!Array.isArray(head)||head.length!==embeddings.length||!hook?.apply)throw Error('Invalid decoder configuration');
 const matrix=m=>m.map(row=>{if(row.length!==width||!Array.from(row).every(Number.isFinite))throw Error('Invalid decoder matrix');return Float32Array.from(row);});
 const e=matrix(embeddings), h=matrix(head);
 async function step(token){
  if(!Number.isInteger(token)||token<0||token>=e.length)throw Error('Invalid token');
  const hidden=await hook.apply(layer,e[token].slice());
  if(hidden.length!==width||!hidden.every(Number.isFinite))throw Error('Invalid decoder activation');
  const logits=h.map(row=>row.reduce((s,v,i)=>s+v*hidden[i],0));
  if(!logits.every(Number.isFinite))throw Error('Invalid logits');
  const max=logits.reduce((a,b)=>Math.max(a,b),-Infinity), p=logits.map(v=>Math.exp(v-max)), z=p.reduce((a,b)=>a+b,0);
  return {token:logits.indexOf(max),logits,probabilities:p.map(v=>v/z)};
 }
 return {step,async generate(seed,{maxTokens=16,eos,signal}={}){
  if(!Number.isInteger(maxTokens)||maxTokens<1||maxTokens>256)throw Error('Invalid token budget');
  const tokens=[];let token=seed;
  for(let i=0;i<maxTokens;i++){if(signal?.aborted)throw Error('Cancelled');token=(await step(token)).token;tokens.push(token);if(token===eos)break;}
  return tokens;
 }};
}
