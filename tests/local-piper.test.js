import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {encodeWav} from '../src-nodejs/auto-music.js';
import {piperProfile,speakPiper,validatePiperWav,verifyPiperFile} from '../src-nodejs/local-piper.js';

test('Piper validates both integrity metadata fields and rejects silent, corrupt, or wrong-rate WAVs',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'evo-piper-'));t.after(()=>rm(folder,{recursive:true,force:true}));
 const path=join(folder,'test.wav');
 const samples=Float32Array.from({length:4096},(_,i)=>i%2?0.2:-0.2);
 const good=encodeWav(samples,piperProfile.sampleRate);
 await writeFile(path,good);assert.equal(await validatePiperWav(path),path);
 await verifyPiperFile(path,good.length,createHash('sha256').update(good).digest('hex'));
 await assert.rejects(verifyPiperFile(path,good.length-1,'no'),/size/);
 await assert.rejects(verifyPiperFile(path,good.length,'no'),/checksum/);
 const silent=encodeWav(new Float32Array(4096),piperProfile.sampleRate);
 for(const bad of [silent,encodeWav(samples,16000),good.subarray(0,-20)]){
  await writeFile(path,bad);await assert.rejects(validatePiperWav(path),/audible samples|Expected|Truncated/);
 }
});

test('Piper preflight confines executable and model paths, text never enters argv and failed output is deleted',async()=>{
 const executable=resolve('trusted-piper'),model=resolve('voice.onnx');
 const env={EVOAI_PIPER_EXECUTABLE:executable,EVOAI_PIPER_MODEL:model};
 const files=[];let removed;
 const adapters={checkExecutable:async x=>assert.equal(x,executable),verifyFile:async(...args)=>files.push(args.slice(0,3)),
  makeDir:async x=>assert.equal(x,'outputs'),
  launch:(exe,args,options)=>{
   assert.equal(exe,executable);assert.deepEqual(args.slice(0,5),['--model',model,'--config',model+'.json','--output-file']);
   assert.equal(options.shell,false);assert.ok(!args.includes('Hello world'));
   assert.ok(!args.includes('--cuda'));assert.equal(options.timeout,120000);
   const child=new EventEmitter();child.stdin=new EventEmitter();child.stdin.end=(text)=>{
    assert.equal(text,'Hello world\n');
    queueMicrotask(()=>child.emit('close',0,null));
   };
   return child;
  },validate:async()=>{throw Error('invalid test WAV');},remove:async x=>{removed=x;},
 };
 await assert.rejects(speakPiper('Hello world',{env,onProgress:()=>{}},adapters),/invalid test WAV/);
 assert.deepEqual(files,[[model,piperProfile.modelBytes,piperProfile.modelSha256],[model+'.json',piperProfile.configBytes,piperProfile.configSha256]]);
 assert.match(removed,/\.wav$/);
});

test('missing options, unsupported text, and cancelled requests never launch a fallback',async()=>{
 const adapters={launch:()=>assert.fail('launch should not run')};
 await assert.rejects(speakPiper('Hello',{env:{}},adapters),/absolute paths/);
 await assert.rejects(speakPiper('Hello\nworld',{env:{}},adapters),/printable ASCII/);
 await assert.rejects(speakPiper('Hello',{signal:AbortSignal.abort()},adapters),{name:'AbortError'});
});
