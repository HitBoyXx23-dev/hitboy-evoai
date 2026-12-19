import {videoSetup} from './local-wan.js';
// One explicit dispatch contract; unsupported modalities never fall through to text.
export const modalities=['text','coding','image','video','vision','image-labels','image-caption','audio-labels','similarity','translate','depth-relief','ocr','speech','music','transcribe','preview','3d'];
export function omniEngine(backends={}) {
 const registry=new Map(Object.entries(backends));
 return {status(){return modalities.map(area=>({area,status:registry.has(area)?'configured; live inference unverified':'backend missing'}));},async run(area,prompt,options={}){if(!modalities.includes(area))throw Error('Unknown modality');if(typeof prompt!=='string'||!prompt.trim())throw Error('Prompt required');const backend=registry.get(area);if(!backend)throw Error(area==='video'?videoSetup:`${area} backend is not integrated`);if(options.signal?.aborted)throw Error('Cancelled');return backend(prompt,options);}};
}
export function selectCodingModel(models, fallback){return models.find(m=>m.id.startsWith('local-')&&m.tasks.includes('coding'))??models.find(m=>m.tasks.includes('coding')||m.tasks.includes('code'))??fallback;}
