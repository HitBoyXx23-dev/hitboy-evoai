import {stat,access,readFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {workflowInput} from './comfy-input.js';
import {comfyOrigin} from './comfy-status.js';
// Explicit assets only: never infer model files from arbitrary CLI arguments.
export async function mediaPreflight(config,device='auto',check=async p=>{const s=await stat(p);if(!s.isFile()||!s.size)throw Error('Not a nonempty file');await access(p,constants.R_OK);}){
 const rows=[];
 for(const [area,c] of Object.entries(config)){
  const missing=[];
  if(c.protocol==='comfyui'){
   try{comfyOrigin(c.url);}catch{missing.push('valid ComfyUI server origin');}
   if(typeof c.workflow!=='string'||!c.workflow.trim())missing.push('workflow path');
   else try{const graph=JSON.parse(await readFile(c.workflow,'utf8'));try{workflowInput(area,c,graph);}catch{missing.push(area==='3d'?'workflow 3D input/output nodes':'workflow prompt/output nodes');}}catch{missing.push('valid workflow JSON: '+c.workflow);}
   rows.push({area,status:missing.length?'missing prerequisites':'configured; inference unverified',missing:missing.join('; ')});continue;
  }
  if(typeof c.executable!=='string'||!c.executable.trim())missing.push('executable not configured');
  else if(/[\\/]/.test(c.executable)){try{await check(c.executable);}catch{missing.push(c.executable);}}
  if(c.protocol?.startsWith('native-')&&!Array.isArray(c.profiles?.[device]))missing.push('profile: '+device);
  if(c.assets!==undefined&&(!Array.isArray(c.assets)||!c.assets.every(p=>typeof p==='string'&&p.trim())))throw Error('Invalid assets: '+area);
  for(const p of c.assets??[]){try{await check(p);}catch{missing.push(p);}}
  rows.push({area,status:missing.length?'missing prerequisites':'configured; inference unverified',missing:missing.join('; ')});
 }
 return rows;
}
