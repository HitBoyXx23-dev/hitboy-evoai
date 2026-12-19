import test from 'node:test';
import assert from 'node:assert/strict';
import {localSimilarity,parseSimilarity,rankEmbeddings,semanticProfile,semanticProfiles,parseSimilarityRequest} from '../src-nodejs/local-similarity.js';

test('local similarity validates input and ranks signed cosine scores stably',()=>{
 assert.deepEqual(parseSimilarity('["a"," b "]'),['a','b']);
 assert.throws(()=>parseSimilarity('["a",""]'),/one query/);
 assert.throws(()=>parseSimilarity('not JSON'),/Use/);
 assert.throws(()=>parseSimilarity(JSON.stringify(['a','b'.repeat(513)])),/512/);
 assert.deepEqual(rankEmbeddings(['query','opposite','same','orthogonal'],{dims:[4,2],data:[2,0,-1,0,1,0,0,1]}),[
  {text:'same',similarity:1},{text:'orthogonal',similarity:0},{text:'opposite',similarity:-1}
 ]);
 assert.throws(()=>rankEmbeddings(['a','b'],{dims:[2,2],data:[0,0,1,1]}),/norm/);
 assert.throws(()=>rankEmbeddings(['a','b'],{dims:[2,2],data:[1,0,NaN,1]}),/Nonfinite/);
});
test('semantic embedding uses a pinned local model and disposes tensor and pipeline',async()=>{
 let disposed=0;
 const encoder=async(texts,options)=>{
  assert.deepEqual(texts,['query','first','second']);
  assert.deepEqual(options,{pooling:'mean',normalize:true});
  return {dims:[3,2],data:[1,0,0,1,1,0],dispose(){disposed++;}};
 };
 encoder.dispose=async()=>{disposed++;};
 const result=await localSimilarity('["query","first","second"]',{onProgress:()=>{}},{
  loadRuntime:async()=>({env:{},pipeline:async(task,repo,opts)=>{
   assert.equal(task,'feature-extraction');assert.equal(repo,semanticProfile.repo);
   assert.equal(opts.revision,semanticProfile.revision);assert.equal(opts.device,'cpu');return encoder;
  }})
 });
 assert.equal(result[0].text,'second');assert.equal(disposed,2);
});

test('multilingual selection is explicit and routes to the pinned second encoder',async()=>{
 assert.deepEqual(parseSimilarityRequest('--model multilingual ["English","Español"]'),{model:'multilingual',input:'["English","Español"]'});
 assert.equal(parseSimilarityRequest('["query","similar"]').model,'minilm');
 assert.throws(()=>parseSimilarityRequest('--model __proto__ ["query","similar"]'),/Use \/similarity/);
 const encoder=async()=>({dims:[2,2],data:[1,0,1,0]});encoder.dispose=async()=>{};
 const selected=await localSimilarity('["query","similar"]',{model:'multilingual', onProgress:()=>{}},{
  loadRuntime:async()=>({env:{},pipeline:async(task,repo,opts)=>{
   assert.equal(repo,semanticProfiles.multilingual.repo);assert.equal(opts.revision,semanticProfiles.multilingual.revision);return encoder;
  }})
 });
 assert.equal(selected[0].similarity,1);
});
