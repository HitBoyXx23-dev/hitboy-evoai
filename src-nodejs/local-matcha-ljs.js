import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {constants,createReadStream} from 'node:fs';
import {access,lstat,mkdir,mkdtemp,readdir,rm} from 'node:fs/promises';
import {dirname,isAbsolute,join,resolve} from 'node:path';
import {promisify} from 'node:util';
import {validateVitsWav} from './local-vits-ljs.js';

export const matchaProfile=Object.freeze({
 acousticRepo:'csukuangfj/matcha-icefall-en_US-ljspeech',acousticRevision:'121fbd19569d54f22612e53d7c90d7ccc8fc4ba8',
 vocoderRepo:'k2-fsa/sherpa-onnx-models',vocoderRevision:'ee2b68f7463ba647b1d0585a3cddd725473cc40f',
 files:Object.freeze([
  Object.freeze(['model-steps-3.onnx',74157257,'f8e8bae6f731310a1cda0012871ed5e91b0d19f1e2ceff077f62922bba95e3c1']),
  Object.freeze(['vocos-22khz-univ.onnx',53884024,'0574a135aa1db2de6e181050db2ec528496cacd4a4701fc5d7faf9f9804c0081']),
  Object.freeze(['tokens.txt',954,'bcb4a50830e9402112fe8cb57d53ae8523908868a5015f2040dde5f5fd231697']),
 ]),
 phonemizer:Object.freeze({files:355,bytes:17991651,sha256:'1c2ec0747e40d30f8f123b65c93dcba64f2404195b3344ed614df41237df8332'}),
});
const setup='Set EVOAI_MATCHA_EXECUTABLE and EVOAI_MATCHA_MODEL_DIR to absolute paths for the trusted Sherpa-ONNX CLI and pinned Matcha files. See README.md.';
export function parseMatchaText(prompt){
 const text=prompt.trim();
 if(!text||text.length>240||/[^\x20-\x7e]/u.test(text)||!/[a-z]/i.test(text)||text.startsWith('-'))throw Error('Use /speech --model matcha-ljs <one line of English text, up to 240 printable ASCII characters>');
 return text;
}
async function digest(file,signal){
 const hash=createHash('sha256');
 for await(const bytes of createReadStream(file,{signal}))hash.update(bytes);
 return hash.digest('hex');
}
async function verifyFile(path,[name,bytes,sha],signal){
 signal?.throwIfAborted();
 const st=await lstat(path);
 if(!st.isFile()||st.size!==bytes||await digest(path,signal)!==sha)throw Error('Pinned Matcha file verification failed: '+name);
}
async function verifyPhonemizer(directory,signal){
 const p=matchaProfile.phonemizer, files=[];
 let total=0, entries=0;
 async function visit(rel='',depth=0){
  signal?.throwIfAborted();
  if(depth>12||++entries>1024)throw Error('Invalid Matcha phonemizer tree');
  const dir=join(directory,rel);
  if(!(await lstat(dir)).isDirectory())throw Error('Expected Matcha eSpeak NG data directory');
  for(const ent of await readdir(dir,{withFileTypes:true})){
   if(!/^[A-Za-z0-9_+ .!-]+$/.test(ent.name)||++entries>1024)throw Error('Unexpected Matcha phonemizer data name');
   const name=rel?rel+'/'+ent.name:ent.name;
   if(ent.isDirectory()){await visit(name,depth+1);continue;}
   if(!ent.isFile()||files.length>=p.files)throw Error('Unexpected Matcha phonemizer data entry');
   const st=await lstat(join(directory,name));
   if(!st.isFile()||(total+=st.size)>p.bytes)throw Error('Unexpected Matcha phonemizer data size');
   files.push(name);
  }
 }
 await visit();
 if(files.length!==p.files||total!==p.bytes)throw Error('Incomplete Matcha phonemizer data');
 const tree=createHash('sha256');
 for(const name of files.sort())tree.update(name+'\0'+await digest(join(directory,name),signal)+'\n');
 if(tree.digest('hex')!==p.sha256)throw Error('Pinned Matcha phonemizer data SHA-256 mismatch');
}
export async function speakMatchaLjs(prompt,{signal,onProgress=console.log}={},{
 env=process.env,root='outputs',check=p=>access(p,constants.X_OK),verify=verifyFile,verifyData=verifyPhonemizer,run=promisify(execFile),validate=validateVitsWav,
}={}){
 signal?.throwIfAborted();
 const text=parseMatchaText(prompt);
 const {EVOAI_MATCHA_EXECUTABLE:exe,EVOAI_MATCHA_MODEL_DIR:modelDir}=env;
 if(typeof exe!=='string'||!isAbsolute(exe)||typeof modelDir!=='string'||!isAbsolute(modelDir))throw Error(setup);
 await check(exe);
 const assets=matchaProfile.files.map(record=>join(modelDir,record[0]));
 const data=join(modelDir,'espeak-ng-data');
 onProgress('Verifying local Matcha, Vocos, tokens and eSpeak NG data...');
 for(const [i,item] of matchaProfile.files.entries())await verify(assets[i],item,signal);
 await verifyData(data,signal);
 signal?.throwIfAborted();
 const dir=resolve(root);
 await mkdir(dir,{recursive:true});
 const temp=await mkdtemp(join(dir,'matcha-ljs-')),wav=join(temp,'speech.wav');
 try{
  await run(exe,['--matcha-acoustic-model='+assets[0],'--matcha-vocoder='+assets[1],'--matcha-tokens='+assets[2],
   '--matcha-data-dir='+data,'--provider=cpu','--num-threads=2','--output-filename='+wav,text],
   {cwd:dirname(exe),windowsHide:true,signal,timeout:120000,maxBuffer:2*1024*1024,killSignal:'SIGKILL'});
  signal?.throwIfAborted();
  try{await validate(wav);}catch(e){throw Error('Matcha did not return a valid audible 22.05 kHz mono PCM WAV',{cause:e});}
  signal?.throwIfAborted();
  return wav;
 }catch(e){
  await rm(temp,{recursive:true,force:true}).catch(()=>{});
  signal?.throwIfAborted();
  if(e?.cmd)throw Error('Local Sherpa-ONNX Matcha synthesis failed. Check the trusted executable and pinned model files.');
  throw e;
 }
}
