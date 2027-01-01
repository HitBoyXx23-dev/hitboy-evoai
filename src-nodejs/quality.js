import os from 'node:os';
import profiles from './large.json' with {type:'json'};
import registry from './uncensored-models.json' with {type:'json'};
import adaptiveRegistry from './adaptive-models.json' with {type:'json'};
import {autoProfiles,needsCollaboration} from './auto-language.js';
export const largeProfiles=profiles;
export const fallbackProfiles=autoProfiles;
export const uncensoredRegistry=registry;
export const adaptiveModelRegistry=adaptiveRegistry;
export function clearModelDiscoveryCache(){discoveryCache.clear();}

const GiB=2**30;
const MiB=2**20;
const QUANT_RANK={Q2_K:1,Q3_K_S:2,Q3_K_M:3,Q3_K_L:4,Q4_0:4,Q4_K_S:5,Q4_K_M:6,Q4_K_L:7,Q5_0:7,Q5_K_S:8,Q5_K_M:9,Q5_K_L:10,Q6_K:11,Q8_0:12,F16:13,BF16:14};
const discoveryCache=new Map();
const quantOf=name=>Object.keys(QUANT_RANK).sort((a,b)=>b.length-a.length).find(q=>new RegExp('(?:^|[-_.])'+q+'(?:[-_.]|$)','i').test(name.toUpperCase()))??null;
const shaOf=file=>file.lfs?.sha256??(file.lfs?.oid?.startsWith('sha256:')?file.lfs.oid.slice(7):null);
// Vision projectors are auxiliary assets, never standalone chat models.
export function isMainLanguageModelGGUF(filename){
 if(typeof filename!=='string'||!filename.toLowerCase().endsWith('.gguf'))return false;
 return !/(?:^|[._-])(?:mmproj|mm-proj|projector|vision[-_.]?projector|clip[-_.]?(?:model|vision)?|image[-_.]?encoder|vision[-_.]?encoder|adapter|lora|embedding|tokenizer|imatrix|mtp|draft)(?:[._-]|$)/i.test(filename);
}
export function modelMemoryPolicy({total=os.totalmem(),available=os.freemem()}={}){
 if(!Number.isFinite(total)||!Number.isFinite(available)||total<=0||available<0)throw Error('Invalid host memory measurements');
 const lowMemory=total<=8*GiB;
 const reserve=Math.min(4*GiB,Math.max(512*MiB,total*0.18));
 return Object.freeze({total,available,reserve,budget:Math.max(0,available-reserve),tier:lowMemory?'under-1b':'1b-plus',minParametersB:lowMemory?0:1,maxParametersB:lowMemory?1:Infinity});
}
function fitProfile(p,policy){
 const params=Number(p.parametersB);
 return Number.isFinite(params)&&params>=policy.minParametersB&&params<policy.maxParametersB&&p.bytes+128*MiB<=policy.budget;
}
function chooseBestQuant(profiles,policy,{maxBytes=Infinity}={}){
 const groups=new Map();
 for(const p of profiles.filter(p=>fitProfile(p,policy)&&p.bytes<=maxBytes)){
  const old=groups.get(p.id);
  if(!old||QUANT_RANK[p.quant]>QUANT_RANK[old.quant])groups.set(p.id,p);
 }
 return [...groups.values()];
}
async function discoverRegistry(source,kind,policy,{fetcher=fetch,now=Date.now(),cacheKey=kind,maxBytes=Infinity}={}){
 const key=cacheKey;
 const cached=discoveryCache.get(key);
 if(cached&&now-cached.at<30*60*1000)return chooseBestQuant(cached.profiles,policy,{maxBytes});
 const found=await Promise.all(source.filter(item=>item.roles.includes(kind)&&item.parametersB>=policy.minParametersB&&item.parametersB<policy.maxParametersB).map(async item=>{
  try{
   const response=await fetcher('https://huggingface.co/api/models/'+item.repo+'?blobs=true',{signal:AbortSignal.timeout(8000)});
   if(!response.ok)return [];
   const data=await response.json();
   if(typeof data.sha!=='string'||!Array.isArray(data.siblings))return [];
   return data.siblings.filter(f=>isMainLanguageModelGGUF(f.rfilename)&&!/-\d{5}-of-\d{5}\.gguf$/i.test(f.rfilename))
    .map(file=>({id:item.id,repo:item.repo,revision:data.sha,filename:file.rfilename,bytes:file.size,sha256:shaOf(file),quant:quantOf(file.rfilename),
     parametersB:item.parametersB,roles:item.roles,variable:'EVOAI_MODEL_'+item.id.toUpperCase().replace(/[^A-Z0-9]+/g,'_'),
     family:item.tags?.includes('uncensored')||item.tags?.includes('abliterated')?'community-low-refusal':'community-standard',tags:item.tags??[],priority:item.priority??0}))
    .filter(p=>Number.isSafeInteger(p.bytes)&&p.bytes>0&&/^[a-f0-9]{64}$/i.test(p.sha256??'')&&p.quant&&QUANT_RANK[p.quant]);
  }catch{return [];}
 }));
 const all=found.flat();
 if(all.length)discoveryCache.set(key,{at:now,profiles:all});
 return chooseBestQuant(all,policy,{maxBytes});
}

export async function discoverUncensoredProfiles(kind,{available=os.freemem(),total=os.totalmem(),fetcher=fetch,now=Date.now()}={}){
 const policy=modelMemoryPolicy({total,available});
 return discoverRegistry(registry,kind,policy,{fetcher,now,cacheKey:'uncensored:'+kind});
}
export async function discoverAdaptiveProfiles(kind,{available=os.freemem(),total=os.totalmem(),fetcher=fetch,now=Date.now(),maxBytes=Infinity}={}){
 const policy=modelMemoryPolicy({total,available});
 return discoverRegistry(adaptiveRegistry,kind,policy,{fetcher,now,cacheKey:'adaptive:'+kind,maxBytes});
}

// Keep greetings and short conversational turns on a compact checkpoint.
// This caps the complete selected GGUF download, not an arbitrary slice of a larger model.
export function isLightweightRequest(question){
 const q=String(question??'').trim();
 if(!q||q.length>120||q.includes(String.fromCharCode(96).repeat(3))||/\n\s*[-*] |\b(explain|comprehensive|deep dive|step by step|compare|analy[sz]e|architect|debug|refactor|optimi[sz]e|implement|write|build|design|review|generate|create)\b/i.test(q))return false;
 return /^(?:hi|hello|hey|yo|hiya|sup|good morning|good afternoon|good evening|thanks|thank you|thx|how are you|what's up|whats up|who are you|what is your name|what is [^?!.]{1,80}|who is [^?!.]{1,80}|define [^?!.]{1,80}|what does [^?!.]{1,80} mean)[?!.]*$/i.test(q);
}
const LIGHT_REQUEST_MAX_BYTES=2_000_000_000;

// On systems with 8 GiB RAM or less, only sub-1B checkpoints are eligible.
// Above 8 GiB, only checkpoints with at least 1B parameters are eligible.
export async function chooseLarge(kind,question,{available=os.freemem(),total=os.totalmem(),scores={},fetcher=fetch}={}){
 const policy=modelMemoryPolicy({total,available});
 const lowMemory=policy.tier==='under-1b';
 const explicitLowRefusal=/^\\/uncensored(?:\\s|$)/i.test(question.trim());
 const lightweight=isLightweightRequest(question);
 const maxBytes=lightweight?LIGHT_REQUEST_MAX_BYTES:Infinity;
 const small=autoProfiles.filter(p=>p.roles.includes(kind)&&fitProfile(p,policy)&&p.bytes<=maxBytes);
 if(lowMemory){
  if(!small.length)throw Error('This host has '+(total/GiB).toFixed(1)+' GiB RAM. EvoAI requires a model below 1B parameters on systems with 8 GiB RAM or less, but no eligible small checkpoint fits current free memory.');
  const orderedSmall=small.sort((a,b)=>{const roleRank=p=>kind==='coding'&&/coder/i.test(p.id)?1:0;return roleRank(b)-roleRank(a)||a.bytes-b.bytes;});
  return lightweight?orderedSmall.slice(0,1):orderedSmall;
 }
 let discovered=[];
 try{discovered=await discoverAdaptiveProfiles(kind,{available,total,fetcher,maxBytes});}catch{}
 let community=[];
 if(explicitLowRefusal)try{community=await discoverUncensoredProfiles(kind,{available,total,fetcher});}catch{}
 const pinned=profiles.map(p=>({...p,parametersB:p.parametersB??(p.id.includes('72')?72:32)})).filter(p=>p.roles.includes(kind)&&fitProfile(p,policy)&&p.bytes<=maxBytes);
 const candidates=[...pinned,...discovered,...community].filter(p=>fitProfile(p,policy)&&p.bytes<=maxBytes);
 if(!candidates.length)throw Error('This host has more than 8 GiB RAM, so EvoAI requires a model with at least 1B parameters. No eligible checkpoint currently fits the available memory. Free memory, enable model discovery, or add a compatible 1B+ GGUF.');
 const unique=new Map();
 for(const p of candidates){const old=unique.get(p.id);if(!old||p.bytes<old.bytes)unique.set(p.id,p);}
 const ordered=[...unique.values()].sort((a,b)=>{
  const as=scores[kind]?.[a.sha256],bs=scores[kind]?.[b.sha256];
  if(Number.isFinite(as?.score)&&Number.isFinite(bs?.score)&&Math.abs(as.score-bs.score)>2)return bs.score-as.score;
  if(lightweight)return a.parametersB-b.parametersB||a.bytes-b.bytes||(b.priority??0)-(a.priority??0);
  return b.parametersB-a.parametersB||(b.priority??0)-(a.priority??0);
 });
 return lightweight?ordered.slice(0,1):ordered;
}

import {benchmark} from './benchmark.js';
export async function calibrate(kind,cases,{verify,generate,close}){
 if(!['text','coding'].includes(kind))throw Error('Use text or coding');
 const records={};
 const policy=modelMemoryPolicy();
 for(const p of profiles.filter(p=>p.roles.includes(kind)&&fitProfile({...p,parametersB:p.parametersB??(p.id.includes('72')?72:32)},policy))){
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
