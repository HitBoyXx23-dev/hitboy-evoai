import {offloadCandidates,gpuFree} from './hardware.js';
export async function loadWithFallback(llama,path,cfg,plan,log=console.log){
 const requested=process.env.CONTEXT_SIZE?cfg.contextSize:plan.contextSize;
 const layers=offloadCandidates(cfg,llama.gpu,await gpuFree(llama));
 if(!layers.length)throw Error('Insufficient GPU headroom for hybrid mode; try auto or cpu.');
 let last;
 for(const gpuLayers of layers){
  let loaded;
  try{
   log(`Trying ${gpuLayers} GPU layers (0 = CPU only)`);
   loaded=await llama.loadModel({modelPath:path,gpuLayers,useMmap:true,useMlock:false});
   for(const contextSize of new Set([requested,Math.min(requested,512)])){
    try{
     const batchSize=Math.min(plan.batchSize??16,16);
     const context=await loaded.createContext({contextSize,batchSize,sequences:1});
     return {loaded,context,contextSize,gpuLayers,batchSize};
    }catch(e){if(!isMemory(e))throw e;last=e;log(`Context ${contextSize} unavailable: ${e.message}`);}
   }
  }catch(e){if(!isMemory(e)){await loaded?.dispose();throw e;}last=e;}
  await loaded?.dispose();
 }
 throw new Error('Not enough memory for requested device mode. Try auto or cpu, close other apps or use a smaller model.',{cause:last});
}
function isMemory(e){return /memory|vram|allocat|out of memory/i.test(`${e.name} ${e.message}`);}
