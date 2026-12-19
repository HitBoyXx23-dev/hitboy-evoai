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
