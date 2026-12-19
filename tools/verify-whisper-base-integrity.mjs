import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {whisperProfiles} from '../src-nodejs/auto-transcribe.js';

const profile=whisperProfiles['base-en'];
// Public Hugging Face model revision LFS SHA-256 metadata, not files or keys.
const expected=[
 {file:'onnx/encoder_model_quantized.onnx',bytes:23200856,sha256:'d0d4e59e2842617b39787cece73d7e8f76f99b1697d3386c0e682eca2269f4a1'},
 {file:'onnx/decoder_model_merged_quantized.onnx',bytes:53707027,sha256:'a25afc5858a20aabb7652cb2d555996ebe10691a69bbdb423d5073d52f060325'}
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
 console.error('Whisper Base.en cache verification failed: '+error.message);
 process.exitCode=1;
}
