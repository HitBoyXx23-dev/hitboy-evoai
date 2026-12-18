import {areas} from './capabilities.js';
const primary=['text','coding','image','video','audio'];
export function compatibilityRows(catalog,installed=[],media={}){
 const byRepo=new Map(catalog.map(m=>[m.repo,m]));
 return [...new Set(Object.values(areas).flat())].map(repo=>{
 const m=byRepo.get(repo), categories=primary.filter(a=>areas[a].includes(repo));
 const memberships=Object.keys(areas).filter(a=>areas[a].includes(repo));
 const language=memberships.some(a=>['text','coding','reasoning','math'].includes(a));
 const runtime=language?'GGUF / llama.cpp':memberships.includes('image')?'diffusion':memberships.includes('video')?'video diffusion':memberships.includes('vision')?'vision-language':memberships.includes('music')?'audio generation':'speech';
 const match=installed.find(x=>x.sourceRepo===repo);
 const backend=Object.values(media).find(x=>x?.sourceRepo===repo);
 return {repo,categories:categories.join(', ')||memberships.join(', '),architecture:m?.config?.model_type??m?.config?.architectures?.[0]??'unverified',runtime,status:match?'registered language model; inference unverified':backend?'configured media model; inference unverified':'adapter or compatible weights required',metadata:m?.revision?'revision recorded':'unverified'};
 });
}
