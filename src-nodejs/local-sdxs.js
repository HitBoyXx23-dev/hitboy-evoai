import {createHash} from 'node:crypto';
import {createReadStream,constants} from 'node:fs';
import {access,open,stat,rm} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {inflateSync} from 'node:zlib';
import {nativeImage} from './native-image.js';

// PNG uses the IEEE CRC-32 polynomial. Keep support for Node 22.0/22.1,
// where node:zlib does not yet export crc32().
const CRC_TABLE=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++)i=i&1?(i>>>1)^0xedb88320:i>>>1;
 return i>>>0;
});
export function pngCrc32(bytes){
 let crc=0xffffffff;
 for(const byte of bytes)crc=(crc>>>8)^CRC_TABLE[(crc^byte)&0xff];
 return (crc^0xffffffff)>>>0;
}

export const sdxsProfile=Object.freeze({
 repo:'concedo/sdxs-512-tinySDdistilled-GGUF', revision:'3144d898d61492f8382ffcabec055733fc5b2a0e',
 filename:'sdxs-512-tinySDdistilled_Q8_0.gguf', bytes:682847200,
 sha256:'409ab23582ee074c6b9d5395784fc0741b0599fb9d138686c69087c71678eb6a',
 runtimeRevision:'da36a8e152bca4e6fcf10a9c11af5445082b1067', size:512,
});

export const sdxs09Profile=Object.freeze({
 repo:'akleine/sdxs-09', revision:'baed838f4d9dadf5ac369570d45ddc72c1cb1ad4',
 authorRepo:'IDKiro/sdxs-512-0.9', authorReferenceRevision:'ac2953cd81085e34e979ce51795a017e7238a4e3',
 filename:'sdxs09.safetensors', bytes:1342124230,
 sha256:'2618f142ad9f3884785884216d41fdcc033fde529f30a180f50ea6a05de6a89c',
 runtimeRevision:sdxsProfile.runtimeRevision,size:512,
});

export const segmindTinySdProfile=Object.freeze({
 repo:'turingevo/tiny-sd-safetensors', revision:'4764edaaba1ec50aa785f0589532bdc14391337f',
 authorRepo:'segmind/tiny-sd', authorReferenceRevision:'67b0d28ff1c11ce1002b2ce6377f1c1eda02d779',
 filename:'segmind_tiny-sd.safetensors', bytes:1060307606,
 sha256:'92e00b860c409f8cfc521a94f779009c6ebd28bf07670bf50e747682ab7b3b72',
 runtimeRevision:sdxsProfile.runtimeRevision,size:512,
});
const SDXS_SETTINGS=Object.freeze(['--cfg-scale','1','--steps','1','--sampling-method','euler']);
const SEGMIND_SETTINGS=Object.freeze(['--cfg-scale','7','--steps','20','--sampling-method','euler_a','--diffusion-fa']);

export function parseSdxsRequest(input){
 const line=input.trim();
 if(!line.startsWith('--'))return {prompt:line,profile:sdxsProfile,modelVariable:'EVOAI_SDXS_MODEL'};
 const match=/^--model\s+(dreamshaper|sdxs-09|segmind-tiny-sd)\s+(.+)$/s.exec(line);
 if(!match)throw Error('Use /draw-local [--model dreamshaper|sdxs-09|segmind-tiny-sd] <prompt>');
 if(match[1]==='segmind-tiny-sd')return {prompt:match[2].trim(),profile:segmindTinySdProfile,modelVariable:'EVOAI_SEGMIND_TINY_SD_MODEL'};
 return match[1]==='sdxs-09'
  ?{prompt:match[2].trim(),profile:sdxs09Profile,modelVariable:'EVOAI_SDXS09_MODEL'}
  :{prompt:match[2].trim(),profile:sdxsProfile,modelVariable:'EVOAI_SDXS_MODEL'};
}

export async function verifySdxsWeight(file,signal,profile=sdxsProfile){
 signal?.throwIfAborted();
 const info=await stat(file);
 if(!info.isFile()||info.size!==profile.bytes)throw Error('SDXS model size does not match the supported weight');
 const hash=createHash('sha256');
 for await(const chunk of createReadStream(file,{signal}))hash.update(chunk);
 if(hash.digest('hex')!==profile.sha256)throw Error('SDXS model hash does not match the supported weight');
}

export async function validateSdxsPng(file){
 const maxFile=4*1024*1024;
 const fd=await open(file,'r');
 let data;
 try{
  const info=await fd.stat();
  if(!info.isFile()||info.size<64||info.size>maxFile)throw Error('Invalid SDXS PNG size');
  data=Buffer.alloc(info.size);
  let offset=0;
  while(offset<data.length){
   const {bytesRead}=await fd.read(data,offset,data.length-offset,offset);
   if(bytesRead===0)throw Error('SDXS PNG changed during read');
   offset+=bytesRead;
  }
 }finally{await fd.close();}
 const fail=()=>{throw Error('Invalid or unsupported SDXS output PNG');};
 if(!data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))fail();
 let channels, lastType, closedData=false, ended=false;const blocks=[];
 for(let off=8;off+12<=data.length;){
  const n=data.readUInt32BE(off),end=off+12+n;
  if(end>data.length)fail();
  const type=data.toString('ascii',off+4,off+8),payload=data.subarray(off+8,end-4);
  if(!/^[A-Za-z]{4}$/.test(type)||pngCrc32(data.subarray(off+4,end-4))!==data.readUInt32BE(end-4))fail();
  if(off===8||type==='IHDR'){
   if(off!==8||type!=='IHDR'||n!==13||payload.readUInt32BE(0)!==512||payload.readUInt32BE(4)!==512||payload[8]!==8||![2,6].includes(payload[9])||payload[10]||payload[11]||payload[12])fail();
   channels=payload[9]===2?3:4;
  }else if(type==='IDAT'){
   if(closedData)fail();
   blocks.push(payload);
  }else if(type==='IEND'){
   if(n!==0||end!==data.length||lastType!=='IDAT')fail();
   ended=true;
   break;
  }else{
   if(type[0]===type[0].toUpperCase())fail();
   if(blocks.length)closedData=true;
  }
  lastType=type;off=end;
 }
 if(!ended||!channels||!blocks.length)fail();
 const row=512*channels+1,total=row*512;
 let pixels;
 try{pixels=inflateSync(Buffer.concat(blocks),{maxOutputLength:total});}catch{fail();}
 if(pixels.length!==total)fail();
 for(let i=0;i<total;i+=row)if(pixels[i]>4)fail();
 return file;
}

export async function generateSdxs(input,{signal,onProgress=console.log,env=process.env}={},{
 verifyWeight=verifySdxsWeight,checkExecutable=p=>access(p,constants.X_OK),makeNative=nativeImage,validate=validateSdxsPng,remove=rm,
}={}){
 signal?.throwIfAborted();
 const {prompt,profile,modelVariable}=parseSdxsRequest(input);
 if(!prompt||prompt.length>512||/[\r\n\x00]/.test(prompt))throw Error('Provide a single-line image prompt of 1 to 512 characters');
 const {EVOAI_SDXS_EXECUTABLE:executable}=env;
 const model=env[modelVariable];
 if(!executable||!model||!isAbsolute(executable)||!isAbsolute(model))throw Error('Set EVOAI_SDXS_EXECUTABLE and '+modelVariable+' to absolute paths for the trusted local CPU backend');
 await checkExecutable(executable);
 onProgress('Verifying pinned local SDXS weights...');
 await verifyWeight(model,signal,profile);
 signal?.throwIfAborted();
 const run=makeNative({executable,profiles:{cpu:[
  '--model',model,'--prompt','{prompt}','--output','{output}','--width','512','--height','512',
  ...(profile===segmindTinySdProfile?SEGMIND_SETTINGS:SDXS_SETTINGS),'--seed','42','--threads',profile===segmindTinySdProfile?'4':'3',
 ]}});
 const output=await run(prompt,{device:'cpu',signal,timeout:300000,onProgress:()=>{}});
 try{
  signal?.throwIfAborted();
  await validate(output);
  signal?.throwIfAborted();
  return output;
 }catch(error){
  await remove(output,{force:true}).catch(()=>{});
  throw error;
 }
}
