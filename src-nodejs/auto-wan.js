import {withWindowsVideoTools} from './wan-windows-tools.js';
import {prepareAssets} from './media-prepare.js';
import {wanVideo,wanConfigured} from './local-wan.js';
import {resolve,join,isAbsolute} from 'node:path';
import {access,mkdir,mkdtemp,open,rm,writeFile,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
export const wanAssets=Object.freeze([
 {file:'Wan2.1-T2V-1.3B-Q4_K_M.gguf',url:'https://huggingface.co/samuelchristlie/Wan2.1-T2V-1.3B-GGUF/resolve/5a512b15fc35d1b67a074cfe55a591be9e9ef9b5/Wan2.1-T2V-1.3B-Q4_K_M.gguf',bytes:982716640,sha256:'1e22a68152e6c4432524c61c78185efa35e6b305483ceb5fe238b2d51964cea7'},
 {file:'umt5-xxl-encoder-Q3_K_M.gguf',url:'https://huggingface.co/city96/umt5-xxl-encoder-gguf/resolve/db97465c7a8802499269bbeba8e001281a206d35/umt5-xxl-encoder-Q3_K_M.gguf',bytes:3055097696,sha256:'b7e2ca4c493c9d51fa951005e8ceba2f4b6b6877cfb4c36a8955c6cd68a1dba7'},
 {file:'wan_2.1_vae.safetensors',url:'https://huggingface.co/Comfy-Org/Wan-2.1/resolve/8b96ba84321ae30862bd32cd3b527ffd4630fa42/split_files/vae/wan_2.1_vae.safetensors',bytes:253815318,sha256:'2fc39d31359a4b0a64f55876d8ff7fa8d780956ae2cb13463b0223e15148976b'}
]);
const bundle=Object.freeze({
 url:'https://github.com/leejet/stable-diffusion.cpp/releases/download/master-1266-da36a8e/sd-master-da36a8e-bin-Linux-Ubuntu-24.04-x86_64.zip',
 bytes:35451302,sha:'0e3b4078ea75fc76d6cfb315d96a1501c806b3a85601488d9a1207a1afacbcb1'
});
const allowed=n=>n==='sd-cli'||/^lib(?:ggml(?:-[a-z0-9-]+)?|sharpyuv|stable-diffusion|webm|webp(?:demux|mux)?)\.so(?:\.[0-9]+)*$/.test(n);
export async function withLinuxCpuTool(fn,{root=resolve('models/video/tool-cache'),signal,fetcher=fetch,exec=promisify(execFile),onProgress=console.log}={}){
 await mkdir(root,{recursive:true});const cache=join(root,'sd-master-da36a8e-linux-x64.zip');
 const tmp=await mkdtemp(join(root,'.cpu-tool-')),zip=join(tmp,'bundle.zip'),tool=join(tmp,'sd-cli');
 try{
  // Read a private verified copy so a changed cache cannot affect extraction.
  let buffer;
  try{
   const st=await lstat(cache);if(!st.isFile()||st.size!==bundle.bytes)throw Error('CPU tool archive cache size/type mismatch');
   const fd=await open(cache,'r');try{ buffer=Buffer.alloc(bundle.bytes);const {bytesRead}=await fd.read(buffer,{position:0});if(bytesRead!==bundle.bytes)throw Error('CPU tool archive cache changed'); }finally{await fd.close();}
  }catch(e){
   if(e.code!=='ENOENT')throw e;
   onProgress('Downloading verified Linux CPU video tool (35.46 MB)...');
   const resp=await fetcher(bundle.url,{signal:AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(300000)])});
   if(!resp.ok||!resp.body)throw Error('CPU tool download HTTP '+resp.status);
   buffer=Buffer.alloc(bundle.bytes);let n=0;for await(const b of resp.body){signal?.throwIfAborted();if(n+b.length>bundle.bytes)throw Error('CPU tool archive exceeds pinned size');buffer.set(b,n);n+=b.length;}if(n!==bundle.bytes)throw Error('CPU tool archive size mismatch');
  }
  if(createHash('sha256').update(buffer).digest('hex')!==bundle.sha)throw Error('CPU tool archive SHA-256 mismatch');
  await writeFile(zip,buffer,{flag:'wx',mode:0o600});
  const opts={signal,shell:false,timeout:60000,maxBuffer:1024*1024};
  try{await writeFile(cache,buffer,{flag:'wx',mode:0o600});}catch(e){if(e.code!=='EEXIST')throw e;}
  const list=(await exec('/usr/bin/unzip',['-Z1',zip],opts)).stdout.trim().split('\n');
  if(list.length>64||new Set(list).size!==list.length||!list.every(x=>/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(x))||!list.includes('sd-cli'))throw Error('Unexpected pinned CPU archive paths');
  let total=0;
  for(const n of list.filter(allowed)){
   const {stdout}=await exec('/usr/bin/unzip',['-p',zip,n],{...opts,encoding:'buffer',maxBuffer:128*1024*1024});
   total+=stdout.length;if(total>384*1024*1024)throw Error('CPU tool archive expansion limit');
   await writeFile(join(tmp,n),stdout,{flag:'wx',mode:n==='sd-cli'?0o700:0o600});
  }
  return await fn(tool);
 }finally{await rm(tmp,{recursive:true,force:true});}
}
export async function autoWanVideo(prompt,options={}, {env=process.env,platform=process.platform,arch=process.arch,root=resolve('models/video/wan'),prepare=prepareAssets,withTool=withLinuxCpuTool,withWindowsTools=withWindowsVideoTools,generate=wanVideo,checkExec=x=>access(x,constants.X_OK)}={}){
 const {signal,onProgress=console.log}=options;signal?.throwIfAborted();
 if(wanConfigured(env))return generate(prompt,options,{env});
 if(env.EVOAI_AUTO_INSTALL==='0'||env.EVOAI_AUTO_DOWNLOAD==='0'||env.EVOAI_AUTO_VIDEO_DOWNLOAD!=='1')
  throw Error('Local Wan setup needs explicit EVOAI_AUTO_VIDEO_DOWNLOAD=1 (up to 4.44 GB). See README.md; no files downloaded.');
 if(!['auto','cpu',undefined].includes(options.device))throw Error('Automatic Wan currently supports CPU or auto only');
 if(typeof prompt!=='string'||!prompt.trim()||prompt.trim().startsWith('-')||/[\x00-\x1F\x7F]/u.test(prompt.trim())||Buffer.byteLength(prompt.trim())>1024)throw Error('Provide a one-line video prompt (up to 1024 UTF-8 bytes)');
 const linux=platform==='linux'&&arch==='x64',windows=platform==='win32'&&arch==='x64';
 const ffmpeg=env.EVOAI_WAN_FFMPEG??(linux?'/usr/bin/ffmpeg':undefined),ffprobe=env.EVOAI_WAN_FFPROBE??(linux?'/usr/bin/ffprobe':undefined),exe=env.EVOAI_WAN_EXECUTABLE;
 if([ffmpeg,ffprobe,exe].some(x=>x!==undefined&&!isAbsolute(x)))throw Error('Trusted video tool paths must be absolute');
 if(Boolean(ffmpeg)!==Boolean(ffprobe))throw Error('Provide both trusted FFmpeg paths or neither');
 if((!exe&&!linux&&!windows)||(!ffmpeg&&!windows))throw Error('Trusted absolute video tools required on this platform');
 await Promise.all([ffmpeg,ffprobe,exe,...(linux&&!exe?['/usr/bin/unzip']:[])].filter(Boolean).map(checkExec));
 const modelDir=env.EVOAI_WAN_MODEL_DIR??root;
 if(!isAbsolute(modelDir))throw Error('Wan model directory must be absolute');
 const run=async (tool,encoder=ffmpeg,probe=ffprobe)=>{
  onProgress('Preparing selected Wan2.1 pinned weights (4.29 GB total; verified cache reused).');
  await prepare(wanAssets,{root:modelDir,budget:5*2**30,signal,onProgress});
  signal?.throwIfAborted();
  return generate(prompt,{...options,device:'cpu'},{env:{...env,EVOAI_WAN_EXECUTABLE:tool,EVOAI_WAN_MODEL_DIR:modelDir,EVOAI_WAN_FFMPEG:encoder,EVOAI_WAN_FFPROBE:probe}});
 };
 if(windows&&(!exe||!ffmpeg))return withWindowsTools(t=>run(exe??t.exe,ffmpeg??t.ffmpeg,ffprobe??t.ffprobe),{signal,onProgress,needSd:!exe,needFf:!ffmpeg});
 return exe?run(exe):withTool(run,{signal,onProgress});
}
