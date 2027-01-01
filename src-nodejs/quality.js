import os from 'node:os';
import profiles from './large.json' with {type:'json'};
import registry from './uncensored-models.json' with {type:'json'};
import {autoProfiles,needsCollaboration} from './auto-language.js';
export const largeProfiles=profiles;
export const fallbackProfiles=autoProfiles;
export const uncensoredRegistry=registry;
export function clearModelDiscoveryCache(){discoveryCache.clear();}

const GiB=2**30;
const RUNTIME_RESERVE=4*GiB;
const QUANT_RANK={Q2_K:1,Q3_K_S:2,Q3_K_M:3,Q3_K_L:4,Q4_0:4,Q4_K_S:5,Q4_K_M:6,Q4_K_L:7,Q5_0:7,Q5_K_S:8,Q5_K_M:9,Q5_K_L:10,Q6_K:11,Q8_0:12,F16:13,BF16:14};
const discoveryCache=new Map();
const quantOf=name=>Object.keys(QUANT_RANK).sort((a,b)=>b.length-a.length).find(q=>new RegExp('(?:^|[-_.])'+q+'(?:[-_.]|$)','i').test(name.toUpperCase()))??null;
const shaOf=file=>file.lfs?.sha256??(file.lfs?.oid?.startsWith('sha256:')?file.lfs.oid.slice(7):null);
function fittingCommunityProfiles(profiles,available){
 const groups=new Map();
 for(const p of profiles.filter(x=>x.bytes+RUNTIME_RESERVE<=available)){
  const current=groups.get(p.id);
  if(!current||QUANT_RANK[p.quant]>QUANT_RANK[current.quant])groups.set(p.id,p);
 }
 return [...groups.values()];
}

export async function discoverUncensoredProfiles(kind,{available=os.freemem(),fetcher=fetch,now=Date.now()}={}){
 const cacheKey=kind;
 const cached=discoveryCache.get(cacheKey);
 if(cached&&now-cached.at<30*60*1000)return fittingCommunityProfiles(cached.profiles,available);
 const candidates=registry.filter(item=>item.roles.includes(kind));
 const found=await Promise.all(candidates.map(async item=>{
  try{
   const response=await fetcher('https://huggingface.co/api/models/'+item.repo+'?blobs=true',{signal:AbortSignal.timeout(8000)});
   if(!response.ok) return null;
   const data=await response.json();
   if(typeof data.sha!=='string'||!Array.isArray(data.siblings))return null;
   const files=data.siblings.filter(f=>typeof f.rfilename==='string'&&f.rfilename.toLowerCase().endsWith('.gguf')&&!/-\d{5}-of-\d{5}\.gguf$/i.test(f.rfilename))
    .map(f=>({name:f.rfilename,bytes:f.size,sha256:shaOf(f),quant:quantOf(f.rfilename)}))
    .filter(f=>Number.isSafeInteger(f.bytes)&&f.bytes>0&&/^[a-f0-9]{64}$/i.test(f.sha256??'')&&f.quant&&QUANT_RANK[f.quant]);
   return files.map(file=>Object.freeze({id:'community-'+item.id,repo:item.repo,revision:data.sha,filename:file.name,bytes:file.bytes,sha256:file.sha256.toLowerCase(),
    roles:item.roles,parametersB:item.parametersB,variable:'EVOAI_COMMUNITY_'+item.id.toUpperCase().replace(/[^A-Z0-9]+/g,'_'),
    family:'community-low-refusal',tags:item.tags,priority:item.priority,quant:file.quant}));
  }catch{return null;}
 }));
 const profilesFound=found.flat().filter(Boolean);
 discoveryCache.set(cacheKey,{at:now,profiles:profilesFound});
 return fittingCommunityProfiles(profilesFound,available);
}

// Metadata discovery is allow-listed. Only single-file GGUF checkpoints with a
// published SHA-256 and a supported quantization are eligible for auto-download.
export async function chooseLarge(kind,question,{available=os.freemem(),scores={},fetcher=fetch}={}){
 const complex=needsCollaboration(question);
 const large=profiles.filter(p=>p.roles.includes(kind)).map(p=>{
  const record=scores[kind]?.[p.sha256];
  const measured=Number.isFinite(record?.score)&&record.score>=0&&record.score<=100&&
   Number.isFinite(record?.ms)&&record.ms>0;
  return {p,measured,score:measured?record.score:0,ms:measured?record.ms:Infinity};
 });
 const fit=large.filter(x=>x.p.bytes+RUNTIME_RESERVE<=available);
 const lightweight=autoProfiles.filter(p=>p.roles.includes(kind)&&p.bytes+RUNTIME_RESERVE<=available);
 let community=[];
 try{community=await discoverUncensoredProfiles(kind,{available,fetcher});}catch{}
 const explicitLowRefusal=process.env.EVOAI_MODEL_PREFERENCE==='uncensored'||/\\b(uncensored|unfiltered|abliterated|heretic|low[- ]refusal|less restrictive)\\b/i.test(question);
 const communitySorted=community.sort((a,b)=>b.parametersB-a.parametersB||b.priority-a.priority);
 if(explicitLowRefusal&&communitySorted.length)return [...communitySorted,...fit.sort((a,b)=>b.p.bytes-a.p.bytes).map(x=>x.p),...lightweight];
 if(fit.length){
  const best=Math.max(...fit.map(x=>x.score));
  const eligible=fit.filter(x=>!fit.some(y=>y.measured)||(x.measured&&x.score>=best-(complex?0:2)));
  eligible.sort((a,b)=>a.ms-b.ms||(complex?b.p.bytes-a.p.bytes:a.p.bytes-b.p.bytes));
  return [eligible[0].p,...communitySorted,...lightweight.filter(p=>p.id!==eligible[0].p.id)];
 }
 if(communitySorted.length)return [...communitySorted,...lightweight];
 if(lightweight.length)return lightweight;
 const smallest=[...large.map(x=>x.p),...autoProfiles.filter(p=>p.roles.includes(kind))]
  .reduce((a,b)=>!a||b.bytes<a.bytes?b:a,null);
 if(!smallest)throw Error('No supported local model is configured for '+kind+'.');
 const required=Math.ceil((smallest.bytes+RUNTIME_RESERVE)/GiB);
 throw Error('Not enough free host RAM for a '+kind+' model. EvoAI needs at least '+required+' GiB free for its smallest supported checkpoint and runtime reserve. Close memory-heavy applications or use a machine with more RAM, then retry.');
}

import {benchmark} from './benchmark.js';
export async function calibrate(kind,cases,{verify,generate,close}){
 if(!['text','coding'].includes(kind))throw Error('Use text or coding');
 const records={};
 for(const p of profiles.filter(p=>p.roles.includes(kind))){
  let asset;
  try{asset=await verify(p);}catch(e){if(e.code==='ENOENT')continue;throw e;}
  try{
   const result=await benchmark((prompt,opts)=>generate(asset,prompt,opts),cases);
   if(result.errors)throw Error('Inference errors while testing '+p.id);
   records[p.sha256]={score:100*result.accuracy,ms:result.results.reduce((sum,row)=>sum+row.elapsedMs,0)/result.cases,
    dataset:result.datasetSha256,cases:result.cases};
  }finally{await close();}
 }
 if(!Object.keys(records).length)throw Error('No installed large models for '+kind);
 return records;
}
