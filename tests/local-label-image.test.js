import test from 'node:test';
import assert from 'node:assert/strict';
import {labelLocalImage,labelModel,labelProfiles,parseLabelImageRequest} from '../src-nodejs/local-label-image.js';

test('image labeling feeds only local bytes to fixed CPU pipeline and disposes it',async()=>{
 let read=0,disposed=0;
 const image=Symbol('test image');
 const result=await labelLocalImage('"cats.jpg"',{onProgress:()=>{}},{
  readImage:async path=>{assert.match(path,/cats\.jpg$/);read++;return Buffer.from('fixture bytes');},
  loadRuntime:async()=>({
   env:{},
   RawImage:{fromBlob:async blob=>{assert.equal(await blob.text(),'fixture bytes');return image;}},
   pipeline:async(task,model,options)=>{
    assert.equal(task,'image-classification');assert.equal(model,labelModel);assert.equal(options.device,'cpu');assert.equal(options.revision,labelProfiles.vit.revision);
    const infer=async(input,options)=>{assert.equal(input,image);assert.equal(options.top_k,3);return [{label:'cat',score:.93}];};
    infer.dispose=async()=>{disposed++;};return infer;
   }
  })
 });
 assert.deepEqual(result,[{label:'cat',score:.93}]);assert.equal(read,1);assert.equal(disposed,1);
});
test('image labeling rejects URLs and disposes the local model on invalid output',async()=>{
 const unused=()=>{throw Error('unexpected remote fixture access');};
 await assert.rejects(labelLocalImage('https://example.test/a.jpg',{},{readImage:unused,loadRuntime:unused}),/local PNG or JPEG/);
 let disposed=0;
 const infer=async()=>[{label:'bad',score:Infinity}];infer.dispose=async()=>{disposed++;};
 await assert.rejects(labelLocalImage('fixture.png',{onProgress:()=>{}},{
  readImage:async()=>Buffer.alloc(1),loadRuntime:async()=>({env:{},RawImage:{fromBlob:async()=>({})},pipeline:async()=>infer})
 }),/Unexpected local image classifier output/);
 assert.equal(disposed,1);
});

test('MobileNet selection uses a fixed revision; arbitrary models cannot be loaded',async()=>{
 assert.deepEqual(parseLabelImageRequest('--model mobilenet "with spaces.png"'),{model:'mobilenet',input:'"with spaces.png"'});
 assert.deepEqual(parseLabelImageRequest('/tmp/cat.jpg'),{model:'vit',input:'/tmp/cat.jpg'});
 assert.throws(()=>parseLabelImageRequest('--model other cat.jpg'),/Use \/label-image/);
 const infer=async()=>[{label:'tabby',score:.5}];
 infer.dispose=async()=>{};
 const labels=await labelLocalImage('local.png',{model:'mobilenet',onProgress:()=>{}},{
  readImage:async()=>Buffer.from('fake'),
  loadRuntime:async()=>({env:{},RawImage:{fromBlob:async()=>({})},pipeline:async(task,repo,opts)=>{
   assert.equal(repo,labelProfiles.mobilenet.repo);assert.equal(opts.revision,labelProfiles.mobilenet.revision);assert.equal(opts.dtype,'fp32');return infer;
  }})
 });
 assert.equal(labels[0].label,'tabby');
 await assert.rejects(labelLocalImage('local.png',{model:'__proto__'}),/Unknown local image model/);
});
