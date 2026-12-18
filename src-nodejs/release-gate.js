// Fail closed: a release checklist is not evidence of implementation.
export const requirements=Object.freeze(['automatic-install','pretrained-fusion','sparse-inference','training','text','coding','image','video','vision','audio','tools','hardware','official-benchmarks','frontier-comparison']);
export function releaseGate(evidence={}){
 const missing=requirements.filter(key=>!Object.hasOwn(evidence,key)||evidence[key]?.verified!==true||typeof evidence[key]?.artifact!=='string'||!evidence[key].artifact.trim());
 return {ready:missing.length===0,missing,total:requirements.length,documented:requirements.length-missing.length,warning:'Evidence declarations require independent verification; this is a checklist, not certification.'};
}
