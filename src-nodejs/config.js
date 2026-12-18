export function config(env=process.env){
 const number=(key,fallback,min,max)=>{const n=Number(env[key]??fallback);if(!Number.isInteger(n)||n<min||n>max)throw Error(`Invalid ${key}: expected integer ${min}..${max}`);return n;};
 const device=env.NAVURYX_DEVICE??'auto';if(!['auto','cpu','gpu','hybrid'].includes(device))throw Error('Invalid NAVURYX_DEVICE');
 return {device,weightBudget:number('WEIGHT_BUDGET_GB',24,1,4096),gpuLayers:env.GPU_LAYERS===undefined?'auto':number('GPU_LAYERS',0,0,1000),contextSize:number('CONTEXT_SIZE',1024,512,32768),maxTokens:number('MAX_TOKENS',512,1,32768)};
}
