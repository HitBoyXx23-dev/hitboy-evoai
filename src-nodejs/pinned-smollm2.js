import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {lstat} from 'node:fs/promises';
import {isAbsolute} from 'node:path';

export const smolLm2Profile=Object.freeze({
 id:'local-smollm2-360m',repo:'HuggingFaceTB/SmolLM2-360M-Instruct-GGUF',parametersB:0.36,
 tasks:Object.freeze(['general']),revision:'593b5a2e04c8f3e4ee880263f93e0bd2901ad47f',
 filename:'smollm2-360m-instruct-q8_0.gguf',bytes:386404992,
 sha256:'48ab3034d0dd401fbc721eb1df3217902fee7dab9078992d66431f09b7750201',
});
export function pinnedTextReadiness({env=process.env,verified=false,generated=false}={}){
 return {id:smolLm2Profile.id,state:generated?'generated in this session':verified?'pinned file verified in this session':env.EVOAI_SMOLLM2_GGUF?'configured; file not verified':'not configured',setup:'EVOAI_SMOLLM2_GGUF'};
}
export async function verifySmolLm2({env=process.env}={}, {check=lstat,read=createReadStream}={}){
 const file=env.EVOAI_SMOLLM2_GGUF;
 if(typeof file!=='string'||!isAbsolute(file))throw Error('Set EVOAI_SMOLLM2_GGUF to the absolute path of the official pinned SmolLM2 Q8_0 GGUF. See README.md.');
 let st;
 try{st=await check(file);}catch(e){if(e.code==='ENOENT')throw Error('SmolLM2 file missing at EVOAI_SMOLLM2_GGUF. See the pinned download in README.md.');throw e;}
 if(!st.isFile()||st.size!==smolLm2Profile.bytes)throw Error('SmolLM2 GGUF size or file type mismatch; use the pinned Q8_0 file.');
 const hash=createHash('sha256');let bytes=0;
 for await(const chunk of read(file)){
  bytes+=chunk.length;
  if(bytes>smolLm2Profile.bytes)throw Error('SmolLM2 GGUF changed during verification.');
  hash.update(chunk);
 }
 if(bytes!==smolLm2Profile.bytes||hash.digest('hex')!==smolLm2Profile.sha256)throw Error('SmolLM2 GGUF SHA-256 mismatch; no other model was loaded.');
 return file;
}
