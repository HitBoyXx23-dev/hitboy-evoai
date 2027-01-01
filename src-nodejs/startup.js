import {offloadCandidates,gpuFree} from './hardware.js';

export function contextCandidates(requested){
 const values=[requested];
 for(const value of [4096,2048,1024,512])if(value<requested)values.push(value);
 return [...new Set(values.filter(value=>Number.isInteger(value)&&value>=512))];
}
export function batchCandidates(requested){
 if(!Number.isInteger(requested)||requested<1)return [];
 const values=[requested,Math.floor(requested/2),8,4];
 return [...new Set(values.filter(value=>Number.isInteger(value)&&value>=1&&value<=requested))].sort((a,b)=>b-a);
}

export async function loadWithFallback(llama,path,cfg,plan,log=console.log){
 const requested=process.env.CONTEXT_SIZE?cfg.contextSize:plan.contextSize;
 const contexts=contextCandidates(requested);
 const batches=batchCandidates(plan.batchSize??16);
 const layers=offloadCandidates(cfg,llama.gpu,await gpuFree(llama));
 if(!layers.length)throw Error('Insufficient GPU headroom for hybrid mode; try auto or cpu.');
 let last;
 for(const gpuLayers of layers){
  let loaded;
  try{
   log(`Trying ${gpuLayers} GPU layers (0 = CPU only)`);
   loaded=await llama.loadModel({modelPath:path,gpuLayers,useMmap:true,useMlock:false});
   for(const contextSize of contexts){
    for(const batchSize of batches){
     try{
      const context=await loaded.createContext({contextSize,batchSize,sequences:1});
      if(contextSize!==requested||batchSize!==(plan.batchSize??16)){
       log(`Using reduced inference allocation: context ${contextSize}, batch ${batchSize}`);
      }
      return {loaded,context,contextSize,gpuLayers,batchSize};
     }catch(e){
      if(!isMemory(e))throw e;
      last=e;
      log(`Context ${contextSize}, batch ${batchSize} unavailable: ${e.message}`);
     }
    }
   }
  }catch(e){
   if(!isMemory(e)){await loaded?.dispose();throw e;}
   last=e;
  }
  await loaded?.dispose();
 }
 throw new Error('Not enough memory for the selected model. Try auto or cpu mode, close memory-heavy applications, or select a smaller quantization.',{cause:last});
}
function isMemory(e){return /memory|vram|allocat|out of memory/i.test(`${e.name} ${e.message}`);}
