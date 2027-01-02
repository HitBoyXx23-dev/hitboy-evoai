import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseLarge,clearModelDiscoveryCache,discoverUncensoredProfiles,isMainLanguageModelGGUF,isLightweightRequest,modelMemoryPolicy} from '../src-nodejs/quality.js';
import {installPinned} from '../src-nodejs/install-pinned.js';

const GiB=2**30;
const noNetwork=async()=>({ok:false,status:503});

test('uses the large text model when enough host RAM is available',async()=>{
 clearModelDiscoveryCache();
 const selected=await chooseLarge('text','Explain this topic',{available:32*GiB,total:64*GiB,fetcher:noNetwork});
 assert.equal(selected[0].id,'qwen25-general32');
});

test('falls back to a lightweight text model when large checkpoints do not fit',async()=>{
 clearModelDiscoveryCache();
 const selected=await chooseLarge('text','Explain this topic',{available:6*GiB,total:7.5*GiB,fetcher:noNetwork});
 assert.equal(selected[0].id,'local-smollm2-360m');
});

test('falls back to the lightweight coding model when large checkpoints do not fit',async()=>{
 clearModelDiscoveryCache();
 const selected=await chooseLarge('coding','Write a JavaScript function',{available:6*GiB,total:7.5*GiB,fetcher:noNetwork});
 assert.equal(selected[0].id,'local-qwen25-coder');
});

test('reports the minimum requirement only when no supported model fits',async()=>{
 clearModelDiscoveryCache();
 await assert.rejects(
  ()=>chooseLarge('text','Hello',{available:400*1024*1024,total:2*GiB,fetcher:noNetwork}),
  /no eligible small checkpoint fits/
 );
});

test('prefers the large model when it fits and preserves fallback candidates',async()=>{
 clearModelDiscoveryCache();
 const selected=await chooseLarge('coding','Write a JavaScript function',{available:32*GiB,total:64*GiB,fetcher:noNetwork});
 assert.equal(selected[0].id,'qwen25-coder32');
 assert.ok(selected.every(p=>p.parametersB>=1));
});

test('discovers a pinned single-file GGUF with SHA-256 metadata',async()=>{
 clearModelDiscoveryCache();
 const fetcher=async url=>({
  ok:true,
  async json(){return {
   sha:'a'.repeat(40),
   siblings:[{rfilename:'model-Q4_K_M.gguf',size:1024*1024*1024,lfs:{sha256:'b'.repeat(64)}}]
  };}
 });
 const found=await discoverUncensoredProfiles('text',{available:48*GiB,total:64*GiB,fetcher,now:Date.now()+60*60*1000});
 assert.ok(found.length>0);
 assert.equal(found[0].quant,'Q4_K_M');
 assert.equal(found[0].sha256,'b'.repeat(64));
 assert.ok(found[0].revision);
});

test('does not discover files without a verifiable SHA-256',async()=>{
 clearModelDiscoveryCache();
 const fetcher=async()=>({ok:true,async json(){return {
  sha:'a'.repeat(40),siblings:[{rfilename:'model-Q4_K_M.gguf',size:1024*1024*1024}]
 };}});
 const found=await discoverUncensoredProfiles('text',{available:48*GiB,total:64*GiB,fetcher,now:Date.now()+2*60*60*1000});
 assert.equal(found.length,0);
});

test('prioritizes the low-refusal registry when the request asks for it',async()=>{
 clearModelDiscoveryCache();
 const fetcher=async()=>({ok:true,async json(){return {
  sha:'c'.repeat(40),
  siblings:[{rfilename:'model-Q4_K_M.gguf',size:1024*1024*1024,lfs:{sha256:'d'.repeat(64)}}]
 };}});
 const selected=await chooseLarge('text','/uncensored use a model for this request',{available:48*GiB,total:64*GiB,fetcher});
 assert.equal(selected[0].family,'community-low-refusal');
 assert.ok(selected[0].filename.endsWith('.gguf'));
});

test('systems below 8 GiB are restricted to models below 1B',()=>{
 for(const total of [2,4,7.5].map(x=>x*GiB)){
  const policy=modelMemoryPolicy({total,available:total*0.8});
  assert.equal(policy.tier,'under-1b');
  assert.equal(policy.maxParametersB,1);
 }
});

test('8 GiB and larger systems require models with at least 1B parameters',()=>{
 for(const total of [8,9,16,32].map(x=>x*GiB)){
  const policy=modelMemoryPolicy({total,available:total*0.8});
  assert.equal(policy.tier,'1b-plus');
  assert.equal(policy.minParametersB,1);
 }
});

test('low-memory text routing never returns a 1B or larger model',async()=>{
 clearModelDiscoveryCache();
 const selected=await chooseLarge('text','hi',{available:6*GiB,total:8*GiB,fetcher:noNetwork});
 assert.ok(selected.length>0);
 assert.ok(selected.every(p=>p.parametersB<1));
});

test('low-memory coding routing never returns a 1B or larger model',async()=>{
 clearModelDiscoveryCache();
 const selected=await chooseLarge('coding','write a function',{available:6*GiB,total:8*GiB,fetcher:noNetwork});
 assert.ok(selected.length>0);
 assert.ok(selected.every(p=>p.parametersB<1));
});

test('9 GiB hosts discover and select only 1B+ GGUF checkpoints',async()=>{
 clearModelDiscoveryCache();
 const fetcher=async()=>({ok:true,async json(){return {
  sha:'e'.repeat(40),
  siblings:[{rfilename:'model-Q4_K_M.gguf',size:1024*1024*1024,lfs:{sha256:'f'.repeat(64)}}]
 };}});
 const selected=await chooseLarge('text','hi',{available:7*GiB,total:9*GiB,fetcher});
 assert.ok(selected.length>0);
 assert.ok(selected.every(p=>p.parametersB>=1));
 assert.ok(selected[0].parametersB>=1);
});

test('low-memory explicit uncensored wording does not bypass the sub-1B policy',async()=>{
 clearModelDiscoveryCache();
 const fetcher=async()=>({ok:true,async json(){return {
  sha:'e'.repeat(40),
  siblings:[{rfilename:'model-Q4_K_M.gguf',size:1024*1024*1024,lfs:{sha256:'f'.repeat(64)}}]
 };}});
 const selected=await chooseLarge('text','use an uncensored model',{available:6*GiB,total:8*GiB,fetcher});
 assert.ok(selected.every(p=>p.parametersB<1));
});

test('ordinary greetings never trigger uncensored model discovery',async()=>{
 clearModelDiscoveryCache();
 const calls=[];
 const fetcher=async url=>{calls.push(url);return {ok:true,async json(){return {
  sha:'e'.repeat(40),
  siblings:[{rfilename:'model-Q4_K_M.gguf',size:1024*1024*1024,lfs:{sha256:'f'.repeat(64)}}]
 };}};};
 const selected=await chooseLarge('text','hi',{available:48*GiB,total:64*GiB,fetcher});
 assert.ok(selected.every(p=>p.family!=='community-low-refusal'));
 assert.ok(calls.every(url=>!url.includes('abliterated')&&!url.includes('uncensored')&&!url.includes('heretic')));
});

test('GGUF discovery excludes mmproj and other auxiliary vision assets',()=>{
 for(const filename of [
  'Muse-Glimmer-1.5-30B-Uncensored.mmproj-f16.gguf',
  'mmproj-model-bf16.gguf',
  'vision-projector-Q8_0.gguf',
  'clip-model-f16.gguf',
  'image-encoder-Q4_K_M.gguf',
  'adapter-Q4_K_M.gguf',
  'model-lora-Q4_K_M.gguf'
 ])assert.equal(isMainLanguageModelGGUF(filename),false,filename);
 assert.equal(isMainLanguageModelGGUF('Qwen3-4B-Instruct-Q4_K_M.gguf'),true);
 assert.equal(isMainLanguageModelGGUF('model-Q5_K_M.gguf'),true);
});

test('uncensored model discovery chooses the actual language GGUF, not its mmproj',async()=>{
 clearModelDiscoveryCache();
 const fetcher=async()=>({ok:true,async json(){return {
  sha:'a'.repeat(40),
  siblings:[
   {rfilename:'Muse-Glimmer-1.5-30B-Uncensored.mmproj-f16.gguf',size:3671*1024*1024,lfs:{sha256:'b'.repeat(64)}},
   {rfilename:'Muse-Glimmer-1.5-30B-Uncensored-Q4_K_M.gguf',size:16*1024*1024*1024,lfs:{sha256:'c'.repeat(64)}}
  ]
 };}});
 const found=await discoverUncensoredProfiles('text',{available:48*GiB,total:64*GiB,fetcher,now:Date.now()+3*60*60*1000});
 assert.ok(found.length>0);
 assert.ok(found.every(p=>!/(mmproj|projector|clip)/i.test(p.filename)));
 assert.ok(found.some(p=>p.filename.includes('Q4_K_M')));
});

test('natural-language mentions do not enable the uncensored registry',async()=>{
 clearModelDiscoveryCache();
 const calls=[];
 const fetcher=async url=>{calls.push(url);return {ok:true,async json(){return {
  sha:'e'.repeat(40),siblings:[{rfilename:'model-Q4_K_M.gguf',size:1024*1024*1024,lfs:{sha256:'f'.repeat(64)}}]
 };}};};
 await chooseLarge('text','Please use an uncensored model',{available:48*GiB,total:64*GiB,fetcher});
 assert.ok(calls.every(url=>!url.includes('abliterated')&&!url.includes('uncensored')&&!url.includes('heretic')));
});

test('installer rejects a CLIP projector even if a bad profile is supplied',async()=>{
 await assert.rejects(()=>installPinned({
  id:'bad-projector',repo:'example/model',revision:'a'.repeat(40),
  filename:'mmproj-model-bf16.gguf',bytes:1024,sha256:'b'.repeat(64)
 }),/Invalid pinned model profile/);
});

test('greetings use a compact full checkpoint instead of the largest available model',async()=>{
 clearModelDiscoveryCache();
 const fetcher=async()=>({ok:true,async json(){return {
  sha:'9'.repeat(40),
  siblings:[{rfilename:'model-Q4_K_M.gguf',size:1_200_000_000,lfs:{sha256:'8'.repeat(64)}}]
 };}});
 const selected=await chooseLarge('text','hi',{available:48*GiB,total:64*GiB,fetcher});
 assert.equal(selected.length,1,'a greeting should provision exactly one model');
 assert.ok(selected.every(p=>p.bytes<=2_000_000_000));
 assert.ok(selected.every(p=>p.parametersB>=1));
 assert.equal(selected[0].parametersB,1.7);
 assert.equal(selected[0].id,'qwen3-1.7b');
 assert.ok(!selected.some(p=>p.id==='qwen25-general32'||p.id==='qwen25-7b'));
});

test('only greetings and simple factual prompts use compact routing',()=>{
 assert.equal(isLightweightRequest('hi'),true);
 assert.equal(isLightweightRequest('hello'),true);
 assert.equal(isLightweightRequest('What is your name?'),true);
 assert.equal(isLightweightRequest('Explain this topic'),false);
 assert.equal(isLightweightRequest('Write a JavaScript application'),false);
 assert.equal(isLightweightRequest('Compare these three architectures in detail'),false);
});

test('low-memory greetings provision only one sub-1B checkpoint',async()=>{
 clearModelDiscoveryCache();
 const selected=await chooseLarge('text','hi',{available:6*GiB,total:8*GiB,fetcher:noNetwork});
 assert.equal(selected.length,1);
 assert.ok(selected[0].parametersB<1);
});
