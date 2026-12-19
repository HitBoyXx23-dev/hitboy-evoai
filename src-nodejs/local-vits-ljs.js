import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {constants,createReadStream} from 'node:fs';
import {access,lstat,mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {dirname,isAbsolute,join,resolve} from 'node:path';
import {promisify} from 'node:util';
import {decodePcmWav} from './auto-transcribe.js';

export const vitsLjsProfile=Object.freeze({
 repo:'csukuangfj/vits-ljs',revision:'7ac337c834f318e45a34037cb3371cc3929187ff',
 rate:22050,files:Object.freeze([
  Object.freeze(['vits-ljs.int8.onnx',37423560,'b3aa88de0202a040d7d75bac9dbf1a59d81d60c7369046f32241afa7dec65cc1']),
  Object.freeze(['lexicon.txt',3708181,'bdccfc6da71c45c48e2e0056fcf0aab760577c5f959f6c1b5eb3e3e916fd5a0e']),
  Object.freeze(['tokens.txt',1084,'5fee2c6b238d712287f2ecb08f34a8a8b413bcb7390862ef6fb6fd6f0f8d3a17']),
 ]),
});
const setup='Set EVOAI_VITS_LJS_EXECUTABLE and EVOAI_VITS_LJS_MODEL_DIR to absolute paths for the trusted Sherpa-ONNX CLI and pinned VITS LJSpeech files. See README.md.';
export function parseVitsLjsText(prompt){
 const text=prompt.trim();
 if(!text||text.length>240||/[^\x20-\x7e]/u.test(text)||!/[a-z]/i.test(text)||text.startsWith('-'))throw Error('Use /speech --model vits-ljs <one line of English text, up to 240 printable ASCII characters>');
 return text;
}
async function verifyFile(path,[name,bytes,sha],signal){
 signal?.throwIfAborted();
 const st=await lstat(path);
 if(!st.isFile()||st.size!==bytes)throw Error('Unexpected VITS LJSpeech file size or type: '+name);
 const hash=createHash('sha256');
 for await(const bytes of createReadStream(path,{signal}))hash.update(bytes);
 if(hash.digest('hex')!==sha)throw Error('Pinned VITS LJSpeech file SHA-256 mismatch: '+name);
}
export async function validateVitsWav(path){
 const st=await lstat(path);
 if(!st.isFile()||st.size<64||st.size>2*vitsLjsProfile.rate*60+4096)throw Error('Invalid VITS LJSpeech WAV size or type');
 const b=await readFile(path);
 if(b.length!==st.size||b.readUInt32LE(4)!==b.length-8||b.toString('ascii',12,16)!=='fmt '||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==vitsLjsProfile.rate)throw Error('Expected VITS LJSpeech 22.05 kHz mono PCM WAV');
 let fmt=0,data=0,pos=12;
 for(;pos+8<=b.length;){
  const tag=b.toString('ascii',pos,pos+4),size=b.readUInt32LE(pos+4),end=pos+8+size;
  if(end>b.length)throw Error('Truncated VITS LJSpeech WAV chunk');
  if(tag==='fmt '){if(size<16||++fmt!==1)throw Error('Invalid VITS LJSpeech WAV format chunk');}
  if(tag==='data'){if(!size||size%2||++data!==1)throw Error('Invalid VITS LJSpeech WAV data chunk');}
  pos=end+(size%2);
 }
 if(pos!==b.length||fmt!==1||data!==1)throw Error('Expected exactly one PCM format and data chunk');
 const pcm=decodePcmWav(b);
 if(!pcm.some(x=>Math.abs(x)>0.001))throw Error('VITS LJSpeech returned no audible samples');
}
export async function speakVitsLjs(prompt,{signal,onProgress=console.log}={},{
 env=process.env,root='outputs',check=p=>access(p,constants.X_OK),verify=verifyFile,run=promisify(execFile),validate=validateVitsWav,
}={}){
 signal?.throwIfAborted();
 const text=parseVitsLjsText(prompt);
 const {EVOAI_VITS_LJS_EXECUTABLE:exe,EVOAI_VITS_LJS_MODEL_DIR:modelDir}=env;
 if(typeof exe!=='string'||!isAbsolute(exe)||typeof modelDir!=='string'||!isAbsolute(modelDir))throw Error(setup);
 await check(exe);
 const assets=vitsLjsProfile.files.map(record=>join(modelDir,record[0]));
 onProgress('Verifying local VITS LJSpeech model and language files...');
 for(const [i,item] of vitsLjsProfile.files.entries())await verify(assets[i],item,signal);
 signal?.throwIfAborted();
 const dir=resolve(root);
 await mkdir(dir,{recursive:true});
 const temp=await mkdtemp(join(dir,'vits-ljs-')),wav=join(temp,'speech.wav');
 try{
  await run(exe,['--vits-model='+assets[0],'--vits-lexicon='+assets[1],'--vits-tokens='+assets[2],
   '--provider=cpu','--num-threads=2','--output-filename='+wav,text],
   {cwd:dirname(exe),windowsHide:true,signal,timeout:120000,maxBuffer:2*1024*1024,killSignal:'SIGKILL'});
  signal?.throwIfAborted();
  await validate(wav);
  signal?.throwIfAborted();
  return wav;
 }catch(e){
  await rm(temp,{recursive:true,force:true}).catch(()=>{});
  signal?.throwIfAborted();
  // A native failure object can embed the user's text in its command line.
  if(e?.cmd)throw Error('Local Sherpa-ONNX speech synthesis failed. Check the trusted executable version, dependencies and model files.');
  throw e;
 }
}
