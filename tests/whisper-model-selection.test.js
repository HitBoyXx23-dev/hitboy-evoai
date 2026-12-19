import test from 'node:test';
import assert from 'node:assert/strict';
import {autoTranscribe,parseWhisperRequest,whisperProfiles} from '../src-nodejs/auto-transcribe.js';

test('Whisper selects distinct fixed models and routes explicit language only for multilingual Tiny',async()=>{
 const used=[];
 const loadRuntime=async()=>({env:{},pipeline:async(task,repo,opts)=>{
  assert.equal(task,'automatic-speech-recognition');assert.equal(opts.device,'cpu');
  const run=async(audio,parameters)=>{assert.ok(audio instanceof Float32Array);used.push([repo,opts.revision,parameters]);return {text:'fixture'};};
  run.dispose=async()=>{};return run;
 }});
 const readAudio=async()=>new Float32Array(10);
 const deps={loadRuntime,readAudio};
 assert.equal(await autoTranscribe('fixture.wav',{onProgress:()=>{}},deps),'fixture');
 assert.equal(await autoTranscribe('--language en --model tiny "a b.wav"',{onProgress:()=>{}},deps),'fixture');
 assert.equal(await autoTranscribe('--model base-en fixture.wav',{onProgress:()=>{}},deps),'fixture');
 assert.equal(await autoTranscribe('--model small-en fixture.wav',{onProgress:()=>{}},deps),'fixture');
 assert.deepEqual(used,[
  [whisperProfiles['tiny-en'].repo,whisperProfiles['tiny-en'].revision,{chunk_length_s:30,stride_length_s:5}],
  [whisperProfiles.tiny.repo,whisperProfiles.tiny.revision,{chunk_length_s:30,stride_length_s:5,language:'en',task:'transcribe'}],
  [whisperProfiles['base-en'].repo,whisperProfiles['base-en'].revision,{chunk_length_s:30,stride_length_s:5}],
  [whisperProfiles['small-en'].repo,whisperProfiles['small-en'].revision,{chunk_length_s:30,stride_length_s:5}]
 ]);
 assert.throws(()=>parseWhisperRequest('--language es sample.wav'),/Only English/);
 assert.throws(()=>parseWhisperRequest('--model __proto__ sample.wav'),/Use/);
 await assert.rejects(autoTranscribe('https://example.invalid/test.wav'),/not a URL/);
});

test('Distil-Whisper routes distinct official q8 CPU checkpoints; only small.en clears incompatible upstream generation defaults',async()=>{
 const calls=[];
 const loadRuntime=async()=>({env:{},pipeline:async(task,repo,cli)=>{
  assert.equal(task,'automatic-speech-recognition');
  assert.equal(cli.device,'cpu');
  assert.equal(cli.dtype,'q8');
  const run=async(audio,options)=>{calls.push([repo,cli.revision,options]);return {text:'fixture'};};
  run.dispose=async()=>{};return run;
 }});
 const readAudio=async()=>new Float32Array(10);
 for(const name of ['distil-small-en','distil-medium-en'])assert.equal(await autoTranscribe('--model '+name+' fixture.wav',{onProgress:()=>{}},{loadRuntime,readAudio}),'fixture');
 assert.deepEqual(calls,[
  ['distil-whisper/distil-small.en','c1b11b580a9dffee27951799c52d2a652c5f51cb',{chunk_length_s:30,stride_length_s:5,language:null,task:null}],
  ['distil-whisper/distil-medium.en','6e61418885eaf4d5cc9f64e508e80ac5b4c052b7',{chunk_length_s:30,stride_length_s:5}],
 ]);
 assert.equal(parseWhisperRequest('sample.wav').model,'tiny-en');
 assert.throws(()=>parseWhisperRequest('--language es --model distil-small-en sample.wav'),/Only English/);
});

test('Distil-large-v3 selects its separate official CPU q8 checkpoint and English transcription only',async()=>{
 const loadRuntime=async()=>({env:{},pipeline:async(task,repo,opts)=>{
  assert.equal(task,'automatic-speech-recognition');
  assert.equal(repo,'distil-whisper/distil-large-v3');
  assert.equal(opts.revision,'8d451f7dd78e428d06b6b2f4ee2b2b43f24932f5');
  assert.equal(opts.device,'cpu');
  assert.equal(opts.dtype,'q8');
  const run=async(_,config)=>{assert.equal(config.language,'en');assert.equal(config.task,'transcribe');return {text:'fixture'};};
  run.dispose=async()=>{};return run;
 }});
 assert.equal(await autoTranscribe('--model distil-large-v3 fixture.wav',{onProgress:()=>{}},{loadRuntime,readAudio:async()=>new Float32Array(8)}),'fixture');
 assert.throws(()=>parseWhisperRequest('--language es --model distil-large-v3 fixture.wav'),/Only English/);
 assert.equal(parseWhisperRequest('fixture.wav').model,'tiny-en');
});
