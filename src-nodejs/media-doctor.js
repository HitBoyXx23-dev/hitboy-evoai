import {mediaPreflight} from './media-preflight.js';
import {checkComfyStatus, comfyOrigin} from './comfy-status.js';

export async function checkMediaDoctor(config, {preflight=mediaPreflight, probe=checkComfyStatus}={}) {
 const rows=await preflight(config), probes=new Map();
 for(const row of rows) {
  const backend=config[row.area];
  if(backend?.protocol!=='comfyui' || row.missing) continue;
  try {
   const origin=comfyOrigin(backend.url).origin;
   if(!probes.has(origin)) probes.set(origin,Promise.resolve().then(()=>probe(origin)));
   await probes.get(origin);
   row.status='ComfyUI status verified; inference unverified';
  } catch(e) {
   row.status='ComfyUI status check failed';
   row.missing='ComfyUI service: '+e.message;
  }
 }
 return rows;
}
