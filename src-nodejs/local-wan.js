import {installPinned} from './install-pinned.js';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream,constants} from 'node:fs';
import {access,lstat,mkdir,mkdtemp,open,rm} from 'node:fs/promises';
import {dirname,isAbsolute,join,resolve} from 'node:path';
import {promisify} from 'node:util';

const pins=[
 ['Wan2.1-T2V-1.3B-Q4_K_M.gguf',982716640,'1e22a68152e6c4432524c61c78185efa35e6b305483ceb5fe238b2d51964cea7'],
 ['umt5-xxl-encoder-Q3_K_M.gguf',3055097696,'b7e2ca4c493c9d51fa951005e8ceba2f4b6b6877cfb4c36a8955c6cd68a1dba7'],
 ['wan_2.1_vae.safetensors',253815318,'2fc39d31359a4b0a64f55876d8ff7fa8d780956ae2cb13463b0223e15148976b'],
];
const keys=['EVOAI_WAN_EXECUTABLE','EVOAI_WAN_MODEL_DIR','EVOAI_WAN_FFMPEG','EVOAI_WAN_FFPROBE'];
const one=384*256*3;
export const videoSetup='Video backend is not configured. Set up ComfyUI or native video in media-backends.json, or set the three CPU tool paths and EVOAI_AUTO_VIDEO_DOWNLOAD=1 for opted-in pinned Wan weight setup (up to 4.30 GB; README.md). /preview is an animated still, not generated video.';
const origins=[
 ['samuelchristlie/Wan2.1-T2V-1.3B-GGUF','5a512b15fc35d1b67a074cfe55a591be9e9ef9b5'],
 ['city96/umt5-xxl-encoder-gguf','db97465c7a8802499269bbeba8e001281a206d35'],
 ['Comfy-Org/Wan-2.1','8b96ba84321ae30862bd32cd3b527ffd4630fa42','split_files/vae/wan_2.1_vae.safetensors'],
];
const downloadAllowed=env=>env.EVOAI_AUTO_DOWNLOAD!=='0'&&env.EVOAI_AUTO_VIDEO_DOWNLOAD==='1';
const paths=env=>keys.map((k,i)=>env[k]||(i===1&&downloadAllowed(env)?resolve('models','wan'):undefined));
export const wanConfigured=(env=process.env)=>paths(env).every(Boolean);

async function verify(path,[name,size,sha],signal){
 const info=await lstat(path);
 if(!info.isFile()||info.size!==size)throw Error('Wan model size/type mismatch: '+name);
 const hash=createHash('sha256');
 for await(const data of createReadStream(path,{signal}))hash.update(data);
 if(hash.digest('hex')!==sha)throw Error('Wan model SHA-256 mismatch: '+name);
}
export function validateWanFrames(rgb){
 if(!Buffer.isBuffer(rgb)||rgb.length!==17*one)throw Error('Wan video did not decode exactly 17 RGB frames');
 // Ignore the final four frames so a late corrupted frame alone cannot pass.
 const early=[];
 for(let f=1;f<=12;f++){
  let delta=0;
  for(let i=0;i<one;i++)delta+=Math.abs(rgb[(f-1)*one+i]-rgb[f*one+i]);
  early.push(delta/one);
 }
 early.sort((a,b)=>a-b);
 if((early[5]+early[6])/2<2)throw Error('Wan video has insufficient frame change');
}
export async function wanVideo(prompt,{device='auto',signal,onProgress=console.log}={},{
 env=process.env, exec=promisify(execFile), verifyWeight=verify, installWeight=installPinned,
 checkExe=p=>access(p,constants.X_OK), root='outputs',
}={}){
 signal?.throwIfAborted();
 if(!['cpu','auto'].includes(device))throw Error('This Wan profile requires CPU or auto mode');
 if(typeof prompt!=='string'||!prompt.trim()||prompt.trim().startsWith('-')||/[\x00-\x1F\x7F]/u.test(prompt.trim())||Buffer.byteLength(prompt.trim())>1024)throw Error('Provide a one-line video prompt (up to 1024 UTF-8 bytes)');
 const [exe,modelDir,ffmpeg,ffprobe]=paths(env);
 if(!wanConfigured(env)||![exe,modelDir,ffmpeg,ffprobe].every(isAbsolute))throw Error(videoSetup+' All four CPU paths must be absolute.');
 await Promise.all([exe,ffmpeg,ffprobe].map(checkExe));
 const weights=pins.map(p=>join(modelDir,p[0]));
 onProgress('Checking pinned local Wan model files...');
 for(const [i,pin] of pins.entries()){
  try{await verifyWeight(weights[i],pin,signal);}
  catch(e){
   if(e.code!=='ENOENT'||!downloadAllowed(env))throw e;
   const [filename,bytes,sha256]=pin,[repo,revision,remotePath]=origins[i];
   onProgress('Downloading '+filename+' ('+Math.ceil(bytes/1e6)+' MB) from pinned Hugging Face source...');
   let shown=0;
   await installWeight({id:filename,filename,bytes,sha256,repo,revision,remotePath},{root:modelDir,signal,onProgress:(n,total)=>{
    const step=Math.floor(n*4/total);if(step>shown){shown=step;onProgress(filename+' '+Math.floor(n*100/total)+'%');}
   }});
   await verifyWeight(weights[i],pin,signal);
  }
 }
 signal?.throwIfAborted();
 const folder=resolve(root);
 await mkdir(folder,{recursive:true});
 const job=await mkdtemp(join(folder,'wan-'));
 const output=join(job,'video.avi');
 try{
  const limits={signal,windowsHide:true,killSignal:'SIGKILL',env:{...env,CUDA_VISIBLE_DEVICES:''}};
  onProgress('Generating local CPU video; allow several minutes...');
  await exec(exe,['-M','vid_gen','--diffusion-model',weights[0],'--t5xxl',weights[1],'--vae',weights[2],
   '--backend','cpu','--max-ram','7','--mmap','--threads','6','--attn-type','off,diffusion=flash',
   '-p',prompt.trim(),'--width','384','--height','256','--video-frames','17','--fps','8','--steps','12',
   '--cfg-scale','6','--flow-shift','3','--sampling-method','euler','--seed','42','--disable-image-metadata','--output',output],
   {...limits,cwd:dirname(exe),timeout:900000,maxBuffer:4*1024*1024});
  signal?.throwIfAborted();
  const info=await lstat(output);
  if(!info.isFile()||info.size<128||info.size>32*1024*1024)throw Error('Invalid Wan AVI size or type');
  const fd=await open(output,'r');
  try{
   const b=Buffer.alloc(12);
   if((await fd.read(b)).bytesRead!==12||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='AVI '||b.readUInt32LE(4)!==info.size-8)throw Error('Invalid Wan AVI header');
  }finally{await fd.close();}
  const options={...limits,cwd:job,timeout:30000,maxBuffer:65536};
  const {stdout}=await exec(ffprobe,['-v','error','-f','avi','-protocol_whitelist','file','-show_entries','stream=codec_name,width,height,avg_frame_rate','-of','json',output],options);
  const streams=JSON.parse(stdout).streams;
  if(streams?.length!==1||streams[0].codec_name!=='mjpeg'||streams[0].width!==384||streams[0].height!==256||streams[0].avg_frame_rate!=='8/1')throw Error('Unexpected Wan AVI stream');
  const {stdout:rgb}=await exec(ffmpeg,['-nostdin','-v','error','-xerror','-threads','1','-f','avi','-protocol_whitelist','file','-i',output,'-map','0:v:0','-frames:v','18','-fps_mode','passthrough','-threads','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],
   {...options,encoding:'buffer',maxBuffer:18*one+65536});
  validateWanFrames(rgb);
  signal?.throwIfAborted();
  return output;
 }catch(error){
  await rm(job,{recursive:true,force:true}).catch(()=>{});
  signal?.throwIfAborted();
  if(error?.cmd)throw Error('Wan generator or decoder failed. Verify the trusted runtime, FFmpeg, model files and free memory.');
  throw error;
 }
}
