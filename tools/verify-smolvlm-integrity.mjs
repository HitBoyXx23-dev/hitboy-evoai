import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {vqaProfile} from '../src-nodejs/local-vqa.js';

const profile=vqaProfile;
// Public Hugging Face model revision LFS SHA-256 metadata, not files or keys.
const expected=[
  {file:'onnx/vision_encoder_quantized.onnx',bytes:94247969,sha256:'f82adc84246fbfe8651038470166385452682cc889538f5106544e622e5f1595'},
 {file:'onnx/embed_tokens_quantized.onnx',bytes:28385824,sha256:'4b919b829fe2bf225e42431230c56891116f0149e5170e36c99bcc0cfae0d2ef'},
 {file:'onnx/decoder_model_merged_quantized.onnx',bytes:137221644,sha256:'33f14f3bca52699d733d86fcc9c5a0ec6f57afffa1dc9596abde53cde9df81aa'}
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
 console.error('SmolVLM VQA cache verification failed: '+error.message);
 process.exitCode=1;
}
