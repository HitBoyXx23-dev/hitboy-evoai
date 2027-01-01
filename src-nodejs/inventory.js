import {modelMemoryPolicy} from './quality.js';
import {readFile,stat,readdir,open} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {areas} from './capabilities.js';
export async function localModels(file='local-models.json') {
 let raw;try{raw=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return [];throw e;}
 if(!Array.isArray(raw)||raw.length>80)throw Error('Expected at most 80 local models');
 const ids=new Set();const result=[];
 for(const m of raw){if(!/^local-[a-z0-9-]+$/.test(m.id??'')||ids.has(m.id)||typeof m.repo!=='string'||!m.repo.trim()||!Number.isFinite(m.parametersB)||m.parametersB<=0||typeof m.path!=='string'||extname(m.path).toLowerCase()!=='.gguf'||!Array.isArray(m.tasks)||!m.tasks.length||m.tasks.some(t=>!['general','coding','reasoning','math'].includes(t)))throw Error('Invalid local model registration');
 const path=resolve(m.path);const s=await stat(path);if(!s.isFile()||s.size<4)throw Error('Invalid GGUF file');
 const {open}=await import('node:fs/promises');const f=await open(path,'r');try{const b=Buffer.alloc(4);await f.read(b,0,4,0);if(b.toString()!=='GGUF')throw Error('Invalid GGUF magic');}finally{await f.close();}
 ids.add(m.id);const policy=modelMemoryPolicy();result.push({id:m.id,repo:m.repo,parametersB:m.parametersB,weightGB:s.size/1e9,path,tasks:m.tasks,eligible:m.parametersB>=policy.minParametersB&&m.parametersB<policy.maxParametersB});}
 return result;
}
export function inventory(catalog,models){return catalog.map(m=>({repo:m.repo,category:m.category,areas:Object.keys(areas).filter(a=>areas[a].includes(m.repo)).join(', '),status:models.some(x=>x.repo===m.repo)?'registered GGUF; inference unverified':'research only'}));}
export function chooseModel(models,requested,memory={}){const m=models.find(m=>m.id===requested);if(!m)throw Error('Unknown model ID');const policy=modelMemoryPolicy(memory);if(!Number.isFinite(m.parametersB)||m.parametersB<policy.minParametersB||m.parametersB>=policy.maxParametersB)throw Error('Model is not eligible for this host RAM tier: '+(policy.tier==='under-1b'?'only models below 1B parameters are allowed':'only models with at least 1B parameters are allowed'));return m;}

// Discover user-supplied GGUFs without manual JSON registration.
export async function discoverModels(dir='local-models'){
 const entries=await readdir(dir,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
 const result=[];
 for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
  if(result.length>=80)break;
  if(!entry.isFile()||extname(entry.name).toLowerCase()!=='.gguf')continue;
  const path=resolve(join(dir,entry.name));const f=await open(path,'r');
  try{const b=Buffer.alloc(8);const {bytesRead}=await f.read(b,0,8,0);if(bytesRead!==8||b.toString('ascii',0,4)!=='GGUF'||![2,3].includes(b.readUInt32LE(4)))continue;const st=await f.stat();result.push({id:'local-import-'+(result.length+1),repo:entry.name,path,parametersB:null,weightGB:st.size/1e9,tasks:['general'],eligible:false,reason:'parameter count unknown; add a verified parametersB value to local-models.json'});}finally{await f.close();}
 }return result;
}
