import {missingDlls} from "./dll-diagnostics.js";
import {peImports} from './pe-imports.js';
import {runtimeEnvironment} from './windows-runtime-path.js';
import {runtimeAsset,installRuntime} from './engine-runtime.js';
const releaseAssets=new WeakMap();
import {mkdir,mkdtemp,rm,writeFile,readdir,rename,stat,open} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
export async function extractEngine(zip,out,{runner=promisify(execFile),signal}={}){await runner('tar.exe',['-xf',resolve(zip),'-C',resolve(out)],{timeout:120000,windowsHide:true,signal});}
const repo='leejet/stable-diffusion.cpp';
export function engineKind(name){return /cuda/i.test(name)?'cuda':/vulkan/i.test(name)?'vulkan':'cpu';}
export function chooseEngine(release,preferences=['cpu']){
 const assets=(release.assets??[]).filter(a=>/^(?:sd|stable-diffusion)[-_.].*\.zip$/i.test(a.name)&&/(?:^|[-_.])(?:win(?:dows)?(?:64)?|win32)(?:[-_.]|$)/i.test(a.name)&&!/arm|aarch64|rocm|hip|avx512|cudart|runtime|dependencies|(?:^|[-_])(?:x86(?!_64)|i[3-6]86)(?:[-_.]|$)/i.test(a.name)&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=1024**3&&/^sha256:[a-f0-9]{64}$/.test(a.digest??'')&&a.browser_download_url?.startsWith(`https://github.com/${repo}/releases/download/`));
 for(const kind of preferences){const a=assets.find(a=>engineKind(a.name)===kind&&(kind!=='cpu'||/avx2|(?:^|[-_])(?:cpu|avx|sse4[12]?|noavx)(?:[-_.]|$)/i.test(a.name)));if(a)return a;}
 throw Error('No verified compatible Windows engine asset available');
}
export function enginePreferences(device='auto',gpu=''){if(device==='cpu')return ['cpu'];const list=/nvidia/i.test(gpu)?['vulkan','cuda']:gpu?['vulkan']:[];return device==='auto'?[...list,'cpu']:list;}
export async function detectGraphics({runner=promisify(execFile)}={}){for(const [exe,args] of [['nvidia-smi.exe',['--query-gpu=name','--format=csv,noheader']],['wmic.exe',['path','Win32_VideoController','get','Name','/value']]]){try{const {stdout}=await runner(exe,args,{timeout:5000,windowsHide:true});if(stdout.trim())return stdout.trim();}catch{}}return '';}
export async function probeEngine(exe,{runner=promisify(execFile),signal}={}){try{await runner(exe,['--help'],{cwd:dirname(resolve(exe)),env:runtimeEnvironment(),timeout:15000,windowsHide:true,signal,maxBuffer:2*1024**2});}catch(e){signal?.throwIfAborted();const output=String(e.stdout??'')+'\n'+String(e.stderr??'');if(e.code===1&&!e.killed&&/usage:/i.test(output)&&/--help/i.test(output))return exe;const status=typeof e.code==='number'?'0x'+(e.code>>>0).toString(16):String(e.code??'unknown');const hint=status==='0xc0000135'?'Missing DLL/runtime dependency':status==='0xc000007b'?'Incompatible DLL architecture':status==='0xc000001d'?'Unsupported CPU instruction':'';throw Error('Engine startup failed ('+status+'): '+[hint,e.message,output.trim().slice(-2000)].filter(Boolean).join('; '),{cause:e});}return exe;}
async function locate(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isFile()&&e.name==='sd-cli.exe')return p;if(e.isDirectory()){const x=await locate(p);if(x)return x;}}}
export async function installEngine({root=resolve('tools'),fetcher=fetch,signal,platform=process.platform,arch=process.arch,preferences=['cpu'],releaseTag,probe=probeEngine,onRepair=()=>{},extract=extractEngine,onAttemptFailure=()=>{}}={}){
 if(platform!=='win32'||arch!=='x64')throw Error('Automatic image engine installation requires Windows x64');
 await mkdir(root,{recursive:true});for(const kind of preferences){try{const x=await locate(join(root,'stable-diffusion-'+kind+(releaseTag?'-'+releaseTag:'')));if(x){await probe(x,{signal});return x;}}catch(e){signal?.throwIfAborted();if(e.code!=='ENOENT')onRepair(kind,e);}}
 const excluded=new Set(),failures=[];for(let attempt=0;attempt<3;attempt++){let a;try{a=await discoverEngine({fetcher,signal,preferences,excluded,releaseTag});}catch(e){if(!failures.length)throw e;break;}excluded.add(a.browser_download_url);const dest=join(root,'stable-diffusion-'+engineKind(a.name)+(releaseTag?'-'+releaseTag:''));
 const tmp=await mkdtemp(join(root,'.engine-'));try{const res=await fetcher(a.browser_download_url,{signal:AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(300000)])});if(!res.ok||!res.body)throw Error('Engine download failed');const zip=join(tmp,'engine.zip'),out=join(tmp,'out');const file=await open(zip,'wx');let n=0;const h=createHash('sha256');try{for await(const b of res.body){n+=b.length;if(n>a.size)throw Error('Engine exceeds declared size');h.update(b);await file.writeFile(b);}}finally{await file.close();}if(n!==a.size||'sha256:'+h.digest('hex')!==a.digest)throw Error('Engine checksum mismatch');await mkdir(out);await extract(zip,out,{signal});const exe=await locate(out);if(!exe)throw Error('Engine executable missing');try{await probe(exe,{signal});}catch(e){const dep=engineKind(a.name)==='cuda'&&/0xc0000135/i.test(e.message)&&runtimeAsset(a,releaseAssets.get(a)??[]);if(!dep){const imports=await peImports(exe).catch(()=>[]);const missing=await missingDlls(exe).catch(()=>[]);throw Error(e.message+(imports.length?'\nDirect DLL imports: '+imports.join(', '):'')+(missing.length?'\nPotential missing DLLs: '+missing.join(', '):'')+(missing.some(x=>/^(vcruntime|msvcp|concrt)/i.test(x))?'\nInstall Microsoft Visual C++ x64 Redistributable: https://aka.ms/vc14/vc_redist.x64.exe':''),{cause:e});}await installRuntime(dep,exe,tmp,{fetcher,extract,signal});await probe(exe,{signal});}await replaceEngine(out,dest,tmp);return join(dest,exe.slice(out.length+1));}catch(e){signal?.throwIfAborted();failures.push(e);onAttemptFailure(a,e);if(/0xc0000135/i.test(e.message)&&failures.filter(x=>/0xc0000135/i.test(x.message)).length>=2)break;}finally{await rm(tmp,{recursive:true,force:true});}}
 throw new AggregateError(failures,'Engine candidates failed: '+failures.map(e=>e.message).join('; '));
}

export async function discoverEngine({fetcher=fetch,signal,preferences=['cpu'],excluded=new Set(),releaseTag}={}){
 const errors=[];let fallback;
 for(const endpoint of (releaseTag?['releases/tags/'+encodeURIComponent(releaseTag)]:['releases/latest','releases?per_page=30'])){
  signal?.throwIfAborted();
  try{
   const r=await fetcher(`https://api.github.com/repos/${repo}/${endpoint}`,{headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(30000)])});
   if(!r.ok)throw Error('GitHub HTTP '+r.status);
   const data=await r.json();
   for(const release of Array.isArray(data)?data:[data]){
    if(release.draft)continue;
    try{const candidate=chooseEngine({...release,assets:(release.assets??[]).filter(a=>!excluded.has(a.browser_download_url))},preferences);releaseAssets.set(candidate,release.assets??[]);const rank=preferences.indexOf(engineKind(candidate.name));if(rank===0)return candidate;if(!fallback||rank<fallback.rank)fallback={candidate,rank};}catch(e){errors.push(`${release.tag_name??'release'}: ${e.message}`);}
   }
  }catch(e){signal?.throwIfAborted();errors.push(e.message);}
 }
 if(fallback)return fallback.candidate;
 throw Error(`No verified Windows ${preferences.join('/')} engine found in latest or recent releases. ${errors.slice(0,4).join('; ')}`);
}

// Keep the old installation until the replacement has passed its startup probe.
export async function replaceEngine(out,dest,tmp){
 const backup=tmp+'-previous';let moved=false;
 try{await rename(dest,backup);moved=true;}catch(e){if(e.code!=='ENOENT')throw e;}
 try{await rename(out,dest);}catch(e){if(moved){try{await rename(backup,dest);}catch(restore){throw new AggregateError([e,restore],'Engine replacement and rollback failed');}}throw e;}
 if(moved)await rm(backup,{recursive:true,force:true});
}
