import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {whisperProfiles} from '../src-nodejs/auto-transcribe.js';

const profile=whisperProfiles['small-en'];
// Public Hugging Face model revision LFS SHA-256 metadata, not files or keys.
const expected=[
 {file:'onnx/encoder_model_quantized.onnx',bytes:92324819,sha256:'dd37efa07dad7619592ef849a40317dcfd182a2e632275a53a023f02f685cfa7'},
 {file:'onnx/decoder_model_merged_quantized.onnx',bytes:156780181,sha256:'7cff5df61a1809654a5e62d89cbb99e8231b229f41412ab626a1d8fff77397ab'}
];
try {
 const root=resolve(process.argv[2]??'models/transformers',profile.repo,profile.revision);
 for(const asset of expected) {
  const file=resolve(root,asset.file), info=await stat(file);
  if(!info.isFile()||info.size!==asset.bytes)throw Error('Unexpected size: '+asset.file);
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(file))hash.update(chunk);
  if(hash.digest('hex')!==asset.sha256)throw Error('SHA-256 mismatch: '+asset.file);
 }
 console.log(JSON.stringify({repo:profile.repo,revision:profile.revision,integrity:'matched-upstream-lfs-sha256',files:expected},null,2));
} catch (error) {
 console.error('Whisper Small.en cache verification failed: '+error.message);
 process.exitCode=1;
}
