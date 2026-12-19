import test from 'node:test';
import assert from 'node:assert/strict';
import {captionLocalImage,captionProfile} from '../src-nodejs/local-caption-image.js';
test('caption generator processes local bytes with a fixed decoder and disposes the model',async()=>{
 let disposed=0;
 const image={};const model=async(input,options)=>{assert.equal(input,image);assert.equal(options.max_new_tokens,40);return [{generated_text:' Two cats on a sofa. '}];};
 model.dispose=async()=>{disposed++;};
 const result=await captionLocalImage('"two cats.png"',{onProgress:()=>{}},{
  readImage:async path=>{assert.match(path,/two cats\.png$/);return Buffer.from('local bytes');},
  loadRuntime:async()=>({env:{},RawImage:{fromBlob:async b=>{assert.equal(await b.text(),'local bytes');return image;}},
   pipeline:async(task,repo,opts)=>{assert.equal(task,'image-to-text');assert.equal(repo,captionProfile.repo);assert.equal(opts.revision,captionProfile.revision);assert.equal(opts.device,'cpu');return model;}})
 });
 assert.equal(result,'Two cats on a sofa.');assert.equal(disposed,1);
 await assert.rejects(captionLocalImage('https://example.test/a.jpg'),/not a URL/);
});
