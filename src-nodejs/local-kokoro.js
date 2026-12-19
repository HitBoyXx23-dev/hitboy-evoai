import {createHash,randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {isAbsolute,resolve} from 'node:path';
import {encodeWav} from './auto-music.js';

export const kokoroProfile=Object.freeze({
 repo:'onnx-community/Kokoro-82M-v1.0-ONNX',revision:'1939ad2a8e416c0acfeecc08a694d14ef25f2231',
 weight:'onnx/model_quantized.onnx',bytes:92361116,sha256:'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
 voice:'af_heart',voiceSha256:'d583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b',
});
const configs=[
 ['config.json',44,'790faf216e7e3f490e71e8bc80df79ed8941101c'],
 ['tokenizer.json',3497,'4280f55fc1c32211bc9bb4d55545759a00054ecd'],
 ['tokenizer_config.json',113,'5c81e9a3a06db9139900d6ee5b60e8bb701ccb0b'],
];
const setup='Set EVOAI_KOKORO_MODEL_DIR to the absolute path of the pinned local Kokoro model folder, and install kokoro-js 1.2.1 with Transformers.js 3.7.2. See README.md.';
export function parseKokoroText(prompt){
 const text=prompt.trim();
 if(!text||text.length>360||/[\x00-\x1f\x7f]/u.test(text)||text.startsWith('--'))throw Error('Use /speech --model kokoro <one line of English text, up to 360 characters>');
 return text;
}
async function checkFile(path,bytes,expected,signal){
 const info=await stat(path);
 if(!info.isFile()||info.size!==bytes)throw Error('Unexpected Kokoro asset size: '+path);
 const h=createHash('sha256');
 for await(const b of createReadStream(path,{signal}))h.update(b);
 if(h.digest('hex')!==expected)throw Error('Kokoro asset SHA-256 mismatch: '+path);
}
async function loadKokoro(dir,signal){
 let entry,kokoro,tr;
 try{
  entry=import.meta.resolve('kokoro-js');
  if(JSON.parse(await readFile(new URL('../package.json',entry),'utf8')).version!=='1.2.1')throw Error('Wrong Kokoro runtime version');
  [kokoro,tr]=await Promise.all([import('kokoro-js'),import('@huggingface/transformers')]);
  if(tr.env.version!=='3.7.2')throw Error('Wrong Transformers.js runtime version');
 }catch{throw Error(setup);}
 const {repo,revision,weight,bytes,sha256,voice,voiceSha256}=kokoroProfile;
 await checkFile(resolve(dir,weight),bytes,sha256,signal);
 await checkFile(new URL('../voices/'+voice+'.bin',entry),522240,voiceSha256,signal);
 // Git blob IDs apply to the smaller immutable metadata files.
 for(const [name,size,digest] of configs){
  signal?.throwIfAborted();
  const path=resolve(dir,name);
  const info=await stat(path);
  if(!info.isFile()||info.size!==size)throw Error('Unexpected pinned Kokoro metadata: '+name);
  const data=await readFile(path,{signal});
  if(data.length!==size||createHash('sha1').update('blob '+size+'\0').update(data).digest('hex')!==digest)throw Error('Pinned Kokoro metadata mismatch: '+name);
 }
 const old=tr.env.allowLocalModels,oldCache=tr.env.useFSCache;
 tr.env.allowLocalModels=true;tr.env.useFSCache=false;
 try{
  const opts={local_files_only:true,revision};
  const tokenizer=await tr.AutoTokenizer.from_pretrained(dir,opts);
  signal?.throwIfAborted();
  const model=await tr.StyleTextToSpeech2Model.from_pretrained(dir,{...opts,device:'cpu',dtype:'q8',session_options:{intraOpNumThreads:2,interOpNumThreads:1}});
  return {speech:new kokoro.KokoroTTS(model,tokenizer),model,repo};
 }finally{tr.env.allowLocalModels=old;tr.env.useFSCache=oldCache;}
}
export async function pinnedKokoroSpeech(prompt,{signal,onProgress=console.log}={},{
 env=process.env,load=loadKokoro,root='outputs',
}={}){
 signal?.throwIfAborted();
 const text=parseKokoroText(prompt);
 const dir=env.EVOAI_KOKORO_MODEL_DIR;
 if(typeof dir!=='string'||!isAbsolute(dir))throw Error(setup);
 onProgress('Preparing pinned local Kokoro CPU speech...');
 const {speech,model}=await load(dir,signal);
 try{
  signal?.throwIfAborted();
  const {audio,sampling_rate}=await speech.generate(text,{voice:kokoroProfile.voice});
  signal?.throwIfAborted();
  if(sampling_rate!==24000)throw Error('Expected 24 kHz Kokoro audio');
  const wav=encodeWav(audio,sampling_rate);
  await mkdir(root,{recursive:true});
  const file=resolve(root,randomUUID()+'.wav');
  await writeFile(file,wav,{flag:'wx'});
  return file;
 }finally{await model.dispose();}
}
