import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {encodeWav} from '../src-nodejs/auto-music.js';
import {audioLabelProfile,labelLocalAudio,readAudioLabelWav} from '../src-nodejs/local-label-audio.js';

test('audio labels read bounded local PCM and resample it to expected 16 kHz',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-audio-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'sample.wav');await writeFile(file,encodeWav(new Float32Array(8000).fill(.25),8000));
 const audio=await readAudioLabelWav(file);
 assert.equal(audio.length,16000);assert.ok(Math.abs(audio[400]-.25)<.001);
 await assert.rejects(readAudioLabelWav(join(dir,'sample.mp3')),/PCM WAV/);
});
test('audio labels use fixed local CPU model, bounded shape, and dispose the pipeline',async()=>{
 const waveform=new Float32Array(20);let disposed=0;
 const infer=async(input,options)=>{assert.equal(input,waveform);assert.equal(options.top_k,3);return [{label:'Meow',score:.8}];};
 infer.dispose=async()=>{disposed++;};
 const result=await labelLocalAudio('sample.wav',{onProgress:()=>{}},{
  readAudio:async()=>waveform,
  loadRuntime:async()=>({env:{},pipeline:async(task,repo,opts)=>{
   assert.equal(task,'audio-classification');assert.equal(repo,audioLabelProfile.repo);
   assert.equal(opts.revision,audioLabelProfile.revision);assert.equal(opts.device,'cpu');return infer;
  }})
 });
 assert.deepEqual(result,[{label:'Meow',score:.8}]);assert.equal(disposed,1);
 await assert.rejects(labelLocalAudio('https://example.invalid/audio.wav'),/not a URL/);
 await assert.rejects(labelLocalAudio('sample.wav',{},{readAudio:async()=>new Float32Array(160001)}),/ten seconds/);
});
