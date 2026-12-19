import {spawn} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {constants,createReadStream} from 'node:fs';
import {access,mkdir,open,rm,stat} from 'node:fs/promises';
import {dirname,isAbsolute,resolve} from 'node:path';
import {decodePcmWav} from './auto-transcribe.js';

export const piperProfile=Object.freeze({
 repo:'rhasspy/piper-voices',revision:'c6f97394e50f7b497d4c739188a49a0f1b532767',
 stem:'en_US-ljspeech-medium',sampleRate:22050,runtimeVersion:'1.9.2',
 modelBytes:63531379,modelSha256:'6f52a751e2349abe7a76735eb09dc1875298c77ea2342ffd2fef79ff81b87f22',
 configBytes:4972,configSha256:'141d612cc0a95ed7efc1ca936b845c2364967f2e9217c5dbfcf69fc4d6c65860',
});

export async function verifyPiperFile(path,bytes,sha256,signal){
 signal?.throwIfAborted();
 const info=await stat(path);
 if(!info.isFile()||info.size!==bytes)throw Error('Unexpected Piper file size');
 const hash=createHash('sha256');
 for await(const chunk of createReadStream(path,{signal}))hash.update(chunk);
 if(hash.digest('hex')!==sha256)throw Error('Piper file checksum did not match the pinned profile');
}

export async function validatePiperWav(file){
 const f=await open(file,'r');let b;
 try {
  const st=await f.stat();
  if(!st.isFile()||st.size<64||st.size>piperProfile.sampleRate*60*2+4096)throw Error('Invalid Piper WAV size');
  b=Buffer.alloc(st.size);
  for(let pos=0;pos<b.length;){
   const {bytesRead}=await f.read(b,pos,b.length-pos,pos);
   if(!bytesRead)throw Error('Truncated Piper WAV');
   pos+=bytesRead;
  }
 }finally{await f.close();}
 // Piper's Python wave writer uses a conventional open PCM header.
 if(b.readUInt32LE(4)!==b.length-8||b.toString('ascii',12,16)!=='fmt '||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==piperProfile.sampleRate)throw Error('Expected the pinned Piper profile’s 22.05 kHz mono PCM WAV');
 const decoded=decodePcmWav(b);
 if(!decoded.some(x=>Math.abs(x)>0.001))throw Error('Piper returned no audible samples');
 return file;
}

export async function speakPiper(input,{signal,onProgress=console.log,env=process.env}={},{
 checkExecutable=p=>access(p,constants.X_OK),verifyFile=verifyPiperFile,makeDir=mkdir,launch=spawn,validate=validatePiperWav,remove=rm,
}={}){
 signal?.throwIfAborted();
 const text=input.trim();
 if(!text||text.length>240||/[^\x20-\x7e]/u.test(text)||!/[a-z]/i.test(text))throw Error('Provide a one-line English prompt of 1 to 240 printable ASCII characters');
 const {EVOAI_PIPER_EXECUTABLE:executable,EVOAI_PIPER_MODEL:model}=env;
 if(!executable||!model||!isAbsolute(executable)||!isAbsolute(model))throw Error('Set EVOAI_PIPER_EXECUTABLE and EVOAI_PIPER_MODEL to absolute paths for a trusted local Piper installation and the pinned ONNX model');
 const config=model+'.json';
 await checkExecutable(executable);
 onProgress('Verifying pinned Piper voice model and configuration...');
 await verifyFile(model,piperProfile.modelBytes,piperProfile.modelSha256,signal);
 await verifyFile(config,piperProfile.configBytes,piperProfile.configSha256,signal);
 signal?.throwIfAborted();
 await makeDir('outputs',{recursive:true});
 const output=resolve('outputs',randomUUID()+'.wav');
 try{
  await new Promise((ok,fail)=>{
   const child=launch(executable,['--model',model,'--config',config,'--output-file',output],{
    cwd:dirname(executable),shell:false,windowsHide:true,stdio:['pipe','ignore','ignore'],signal,timeout:120000,
   });
   child.once('error',fail);
   child.once('close',(code,sig)=>code===0?ok():fail(Error('Piper CPU synthesis exited with '+(code??sig??'an error'))));
   child.stdin.once('error',fail);child.stdin.end(text+'\n');
  });
  signal?.throwIfAborted();
  await validate(output);
  signal?.throwIfAborted();
  return output;
 }catch(error){await remove(output,{force:true}).catch(()=>{});throw error;}
}
