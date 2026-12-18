// Backend-neutral residual hook. A native backbone must explicitly call this at a layer boundary.
export function createResidualHook({engine,router,entries,layer,width,k=1,scale=1}) {
 if(!Number.isSafeInteger(layer)||layer<0||!Number.isSafeInteger(width)||width<1||!Number.isFinite(scale)||Math.abs(scale)>1) throw Error('Invalid hook configuration');
 let calls=0,parameters=0;
 return {async apply(index,hidden){
  if(index!==layer)return hidden;
  if(!(hidden instanceof Float32Array)||hidden.length!==width||!hidden.every(Number.isFinite))throw Error('Invalid layer activation');
  const result=await engine.forward(hidden.slice(),entries,router.scores(hidden),k);
  if(result.out.length!==width||!result.out.every(Number.isFinite)||!Number.isSafeInteger(result.executedParameters)||result.executedParameters<0)throw Error('Invalid residual');
  const output=Float32Array.from(hidden,(v,i)=>v+scale*result.out[i]);
  if(!output.every(Number.isFinite))throw Error('Residual overflow');
  calls++;parameters+=result.executedParameters;
  return output;
 },status(){return {layer,width,calls,executedParameterOperations:parameters,scale};}};
}
