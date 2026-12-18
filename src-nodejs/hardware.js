// Conservative planning; actual allocation is verified by the native runtime.
export function offloadCandidates(cfg, backend, vram){
 if(cfg.device==='cpu')return [0];
 if(backend===false){if(['gpu','hybrid'].includes(cfg.device))throw Error('Requested GPU mode but no GPU backend is available. Try auto or cpu.');return [0];}
 if(cfg.device==='gpu')return ['max'];
 const explicit=Number.isInteger(cfg.gpuLayers);
 const cap=explicit?cfg.gpuLayers:Number.isFinite(vram)?(vram<2**30?0:vram<4*2**30?8:vram<7*2**30?16:32):32;
 const candidates=[...new Set([cap,...[24,16,8,4,1].filter(n=>n<cap),0])];
 return cfg.device==='hybrid'?candidates.filter(n=>n>0):candidates;
}
export async function gpuFree(llama){try{const state=await llama.getVramState?.();return Number.isFinite(state?.free)?state.free:undefined;}catch{return undefined;}}
