import os from 'node:os';
import profiles from './large.json' with {type:'json'};
import {autoProfiles,needsCollaboration} from './auto-language.js';
export const largeProfiles=profiles;
export const fallbackProfiles=autoProfiles;

const GiB=2**30;
const RUNTIME_RESERVE=4*GiB;

// Prefer large checkpoints when they fit. Otherwise use a verified lightweight
// checkpoint instead of failing before the local router can attempt a fallback.
export function chooseLarge(kind,question,{available=os.freemem(),scores={}}={}){
 const complex=needsCollaboration(question);
 const ranked=profiles.filter(p=>p.roles.includes(kind)).map(p=>{
  const record=scores[kind]?.[p.sha256];
  const measured=Number.isFinite(record?.score)&&record.score>=0&&record.score<=100&&
   Number.isFinite(record?.ms)&&record.ms>0;
  return {p,measured,score:measured?record.score:0,ms:measured?record.ms:Infinity};
 });
 const fit=ranked.filter(x=>x.p.bytes+RUNTIME_RESERVE<=available);
 if(!fit.length){
  const lightweight=autoProfiles.filter(p=>p.roles.includes(kind)&&p.bytes+RUNTIME_RESERVE<=available);
  if(lightweight.length)return [lightweight[0]];
  const smallest=[...ranked.map(x=>x.p),...autoProfiles.filter(p=>p.roles.includes(kind))]
   .reduce((a,b)=>!a||b.bytes<a.bytes?b:a,null);
  if(!smallest)throw Error('No supported local model is configured for '+kind+'.');
  const required=Math.ceil((smallest.bytes+RUNTIME_RESERVE)/GiB);
  throw Error('Not enough free host RAM for a '+kind+' model. EvoAI needs at least '+required+' GiB free for its smallest supported checkpoint and runtime reserve. Close memory-heavy applications or use a machine with more RAM, then retry.');
 }
 const best=Math.max(...fit.map(x=>x.score));
 const eligible=fit.filter(x=>!fit.some(y=>y.measured)||(x.measured&&x.score>=best-(complex?0:2)));
 eligible.sort((a,b)=>a.ms-b.ms||(complex?b.p.bytes-a.p.bytes:a.p.bytes-b.p.bytes));
 return [eligible[0].p];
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
