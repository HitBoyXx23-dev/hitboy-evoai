export const largeBackbone={id:'core-30b',parametersB:30,weightGB:19,uri:'hf:Qwen/Qwen3-30B-A3B-GGUF:Q4_K_M',filename:'hf_Qwen_Qwen3-30B-A3B.Q4_K_M.gguf',tasks:['general','code','math']};
export function selectedModels(base,env=process.env){return env.NAVURYX_BACKBONE==='30b'?[largeBackbone,...base]:base;}
export function describeModels(models){return `My selected pretrained components are ${models.map(m=>`${m.repo??m.uri?.split(':')[1]??m.id} (${m.parametersB}B)`).join(', ')}. They are separate language models, not fused weights.`;}
