import {stat,access} from 'node:fs/promises';
import {constants} from 'node:fs';
// Explicit assets only: never infer model files from arbitrary CLI arguments.
export async function mediaPreflight(config,device='auto',check=async p=>{const s=await stat(p);if(!s.isFile()||!s.size)throw Error('Not a nonempty file');await access(p,constants.R_OK);}){
 const rows=[];
 for(const [area,c] of Object.entries(config)){
  const missing=[];
  if(typeof c.executable!=='string'||!c.executable.trim())missing.push('executable not configured');
  else if(/[\\/]/.test(c.executable)){try{await check(c.executable);}catch{missing.push(c.executable);}}
  if(c.protocol?.startsWith('native-')&&!Array.isArray(c.profiles?.[device]))missing.push('profile: '+device);
  if(c.assets!==undefined&&(!Array.isArray(c.assets)||!c.assets.every(p=>typeof p==='string'&&p.trim())))throw Error('Invalid assets: '+area);
  for(const p of c.assets??[]){try{await check(p);}catch{missing.push(p);}}
  rows.push({area,status:missing.length?'missing prerequisites':'configured; inference unverified',missing:missing.join('; ')});
 }
 return rows;
}
