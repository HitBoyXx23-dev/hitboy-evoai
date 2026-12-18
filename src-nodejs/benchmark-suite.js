import {benchmark} from './benchmark.js';
// Sequential evaluation prevents concurrent model residency. No score is invented for missing models.
export async function compareModels(models,cases,{open,signal,maxTokens=512}={}){
 if(!Array.isArray(models)||!models.length||new Set(models).size!==models.length||!models.every(x=>typeof x==='string'&&x.trim())||typeof open!=='function')throw Error('Invalid model suite');
 const rows=[];
 for(const model of models){signal?.throwIfAborted();let engine;
 try{engine=await open(model);if(!engine){rows.push({model,status:'not installed'});continue;}const result=await benchmark((p,o)=>engine.predict(p,o),cases,{signal,maxTokens});rows.push({model,status:'measured',...result});}
 catch(e){signal?.throwIfAborted();rows.push({model,status:'failed',error:String(e.message??e)});}
 finally{if(engine)await engine.close();}}
 return rows;
}
