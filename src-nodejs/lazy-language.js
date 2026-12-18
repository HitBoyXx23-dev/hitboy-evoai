// No language weights or native language runtime are needed for a media-only session.
export function lazyLanguage({models,find,download,createRuntime,onPrepare=()=>{}}){
 const paths=new Map(),pending=new Map();let runtime;
 async function pathFor(id){
  if(paths.has(id))return paths.get(id);
  if(pending.has(id))return pending.get(id);
  const model=models.find(m=>m.id===id);if(!model)throw Error('Unknown language model: '+id);
  const task=(async()=>{let path=model.path??await find(model);if(!path){onPrepare(model);path=await download(model);}if(!path)throw Error('Language weights unavailable: '+id);if([...paths.values()].includes(path))throw Error('Distinct model files required');paths.set(id,path);return path;})();
  pending.set(id,task);try{return await task;}finally{pending.delete(id);}
 }
 async function getRuntime(){if(!runtime){runtime=Promise.resolve().then(createRuntime).catch(e=>{runtime=undefined;throw e;});}return runtime;}
 return {pathFor,getRuntime,prepared:()=>[...paths.keys()]};
}
