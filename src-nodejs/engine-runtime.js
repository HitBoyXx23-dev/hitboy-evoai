import {readdir,copyFile,mkdir,open} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
const version=n=>n.match(/(?:cuda|cudart)[-_. ]?(\d+(?:[._]\d+)?)/i)?.[1]?.replace('_','.');
const compatible=(a,b)=>a&&b&&(a===b||((!a.includes('.')||!b.includes('.'))&&a.split('.')[0]===b.split('.')[0]));
export function runtimeAsset(engine,assets){
 const v=version(engine.name);if(!v)return undefined;
 return assets.find(a=>a!==engine&&/\.zip$/i.test(a.name)&&/cuda|cudart/i.test(a.name)&&/runtime|cudart|dependencies/i.test(a.name)&&!/linux|arm|aarch|rocm|(?:^|[-_])x86(?!_64)(?:[-_.]|$)/i.test(a.name)&&compatible(version(a.name),v)&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=2*1024**3&&/^sha256:[a-f0-9]{64}$/.test(a.digest??'')&&a.browser_download_url?.startsWith(engine.browser_download_url.slice(0,engine.browser_download_url.lastIndexOf('/')+1)));
}
export async function installRuntime(asset,exe,tmp,{fetcher,extract,signal}){
 const zip=join(tmp,'runtime.zip'),out=join(tmp,'runtime');const r=await fetcher(asset.browser_download_url,{signal:AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(300000)])});if(!r.ok||!r.body)throw Error('CUDA runtime download failed');const f=await open(zip,'wx');let n=0;const h=createHash('sha256');try{for await(const b of r.body){n+=b.length;if(n>asset.size)throw Error('Runtime exceeds declared size');h.update(b);await f.writeFile(b);}}finally{await f.close();}if(n!==asset.size||'sha256:'+h.digest('hex')!==asset.digest)throw Error('Runtime checksum mismatch');await mkdir(out);await extract(zip,out,{signal});let count=0;async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())await walk(p);else if(e.isFile()&&/^(?:cudart|cublas|cufft|curand|cusparse|cusolver|nvrtc|nvjitlink)[a-z0-9_.-]*\.dll$/i.test(e.name)){try{await copyFile(p,join(dirname(exe),e.name),constants.COPYFILE_EXCL);count++;}catch(e){if(e.code!=='EEXIST')throw e;}}}}await walk(out);if(!count)throw Error('No new CUDA runtime DLLs found');return count;
}
