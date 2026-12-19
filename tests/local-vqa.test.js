import test from 'node:test';
import assert from 'node:assert/strict';
import {parseVqaRequest,askLocalImage,vqaProfile} from '../src-nodejs/local-vqa.js';

test('local image questions support quoted paths without trimming the question body',()=>{
 assert.deepEqual(parseVqaRequest('"folder/example photo.jpg" What color?'),{name:'folder/example photo.jpg',question:'What color?'});
 for(const input of ['foo.png','"a.png"   ','https://example.org/photo.png What?','//server/photo.png What?','foo.png <image> What?','a.png '+ 'x'.repeat(1001)])assert.throws(()=>parseVqaRequest(input));
});

test('failure or cancellation while reading the image never loads a model',async()=>{
 let loaded=false;
 const adapters={readImage:async()=>{throw Error('invalid local image')},loadRuntime:async()=>{loaded=true;}};
 await assert.rejects(askLocalImage('a.png What?',{},adapters),/invalid local image/);
 await assert.rejects(askLocalImage('a.png What?',{signal:AbortSignal.abort()},adapters),{name:'AbortError'});
 assert.equal(loaded,false);
});

test('local question path requires image processing and disposes model after an inference failure',async()=>{
 let disposed=false;
 const fakeProcessor=Object.assign(async(prompt,images)=>{
  assert.equal(prompt,'framed question');
  assert.deepEqual(images,['image pixels']);
  return {input_ids:{dims:[1,8]},pixel_values:'tensor'};
 },{apply_chat_template(messages){assert.deepEqual(messages[0].content,[{type:'image'},{type:'text',text:'What?'}]); return 'framed question';}});
 const env={};
 const loadRuntime=async()=>({
  env, RawImage:{fromBlob:async(blob)=>{assert.equal(blob.size,1);return 'image pixels';}},
  AutoProcessor:{from_pretrained:async(repo,opt)=>{assert.equal(repo,vqaProfile.repo);assert.equal(opt.revision,vqaProfile.revision);return fakeProcessor;}},
  AutoModelForImageTextToText:{from_pretrained:async(_,opt)=>{
   assert.equal(opt.dtype,'q8');assert.equal(opt.device,'cpu');
   return {generate:async(inputs)=>{assert.equal(inputs.pixel_values,'tensor');throw Error('model failed');},dispose:async()=>{disposed=true;}};
  }},
 });
 await assert.rejects(askLocalImage('a.png What?',{onProgress:()=>{}},{readImage:async()=>Buffer.from('x'),loadRuntime}),/model failed/);
 assert.ok(disposed);assert.equal(env.allowLocalModels,false);
});
