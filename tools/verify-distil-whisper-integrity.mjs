import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {whisperProfiles} from '../src-nodejs/auto-transcribe.js';

const assets={
 'distil-large-v3':[
  ['onnx/encoder_model_quantized.onnx',645219804,'a31efd268a09c46df913d4ca4e3799b02b44aecabe945341d821a619bc652437'],
  ['onnx/decoder_model_merged_quantized.onnx',121582015,'331a5e594c500cb8305865105e20ad5291eaecc52595b2b0ffe75949454151e8'],
 ],
 'distil-small-en':[
  ['onnx/encoder_model_quantized.onnx',92324820,'3b5945b90be2ae313f688f5f8b2ccc28626961a423adcc1dabc0c3c5dcdaac99'],
  ['onnx/decoder_model_merged_quantized.onnx',79750697,'c9b2f6ad89dfded7c52f2744accb15a413c425ba339ca560fd88d1c6187d6b43'],
 ],
 'distil-medium-en':[
  ['onnx/encoder_model_quantized.onnx',313397177,'f4aaa9e403f136976cf1f6b9deb7d951324b0bd07b8e7805ff0419c42d756005'],
  ['onnx/decoder_model_merged_quantized.onnx',88916901,'e744ad33f16f0a7a7a87f768d6bdf93508b670a00d9b4bfbd59a7b15f68b9171'],
 ],
};
try{
 const profile=process.argv[2]??'distil-small-en';
 if(!Object.hasOwn(assets,profile))throw Error('Choose a supported Distil-Whisper profile');
 const {repo,revision}=whisperProfiles[profile],files=[];
 const root=resolve(process.argv[3]??'models/transformers',repo,revision);
 for(const [file,bytes,sha256] of assets[profile]){
  const path=resolve(root,file),info=await stat(path);
  if(!info.isFile()||info.size!==bytes)throw Error('Size mismatch: '+file);
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(path))hash.update(chunk);
  if(hash.digest('hex')!==sha256)throw Error('SHA-256 mismatch: '+file);
  files.push({file,bytes,sha256});
 }
 console.log(JSON.stringify({profile,repo,revision,integrity:'matched-upstream-lfs-sha256',files},null,2));
}catch(error){
 console.error('Distil-Whisper cache verification failed: '+error.message);
 process.exitCode=1;
}
