import {stat,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,isAbsolute} from 'node:path';

/** Explicit local weight declarations only. No network downloads or arbitrary shell execution. */
export async function verifyModelWeights(profile,{check=stat,openFile=open}={}){
 const files=profile.requiredWeights;
 if(files===undefined)return {status:'unverified',detail:'No requiredWeights manifest declared'};
 if(!Array.isArray(files)||files.length===0)return {status:'invalid',detail:'requiredWeights must be a nonempty array'};
 for(const item of files){
  if(!item||typeof item.path!=='string'||!item.path.trim()||!isAbsolute(item.path))return {status:'invalid',detail:'Weight paths must be absolute'};
  if(item.sha256!==undefined&&(typeof item.sha256!=='string'||!/^[a-f\d]{64}$/i.test(item.sha256)))return {status:'invalid',detail:'Invalid SHA-256 digest'};
  if(item.minBytes!==undefined&&(!Number.isSafeInteger(item.minBytes)||item.minBytes<1))return {status:'invalid',detail:'Invalid minBytes'};
 }
 for(const item of files){
  const path=resolve(item.path);
  try{
   const info=await check(path);
   if(!info.isFile()||info.size===0)return {status:'missing weights',detail:`Missing or empty weight: ${path}`};
   if(item.minBytes&&info.size<item.minBytes)return {status:'missing weights',detail:`Weight too small: ${path}`};
   if(item.sha256){
    const handle=await openFile(path,'r');const hash=createHash('sha256');
    try{for await(const chunk of handle.createReadStream({autoClose:false}))hash.update(chunk);}finally{await handle.close();}
    if(hash.digest('hex').toLowerCase()!==item.sha256.toLowerCase())return {status:'invalid',detail:`Checksum mismatch: ${path}`};
   }
  }catch(e){if(e.code==='ENOENT')return {status:'missing weights',detail:`Missing weight: ${path}`};return {status:'invalid',detail:`Weight inspection failed: ${e.message}`};}
 }
 return {status:'weights present; inference unverified',detail:`${files.length} declared weight file(s) found; no inference performed`};
}
