import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {deflateSync} from 'node:zlib';
import {generateSdxs,validateSdxsPng,verifySdxsWeight,pngCrc32} from '../src-nodejs/local-sdxs.js';

test('PNG CRC matches the standard IEEE check vector',()=>assert.equal(pngCrc32(Buffer.from('123456789')),0xcbf43926));
function chunk(type,data){
 const b=Buffer.alloc(data.length+12);
 b.writeUInt32BE(data.length);b.write(type,4);data.copy(b,8);
 b.writeUInt32BE(pngCrc32(b.subarray(4,b.length-4)),b.length-4);
 return b;
}
function png({width=512,height=512,encoded}={}){
 const h=Buffer.alloc(13);h.writeUInt32BE(width);h.writeUInt32BE(height,4);h[8]=8;h[9]=2;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',h),chunk('IDAT',encoded??deflateSync(Buffer.alloc(height*(width*3+1)))),chunk('IEND',Buffer.alloc(0))]);
}
test('SDXS PNG validator rejects corrupt, truncated, misdimensioned, and invalid pixel compression',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-sdxs-'));t.after(()=>rm(dir,{force:true,recursive:true}));
 const file=join(dir,'image.png');
 await writeFile(file,png());assert.equal(await validateSdxsPng(file),file);
 const bad=png();bad[36]^=1;
 for(const bytes of [bad,png().subarray(0,-4),png({width:256}),png({encoded:Buffer.alloc(50)})]){
  await writeFile(file,bytes);await assert.rejects(validateSdxsPng(file),/Invalid/);
 }
 await assert.rejects(verifySdxsWeight(file),/size/);
});
test('SDXS command uses pinned CPU settings and file checks, removes failed output, and never falls back',async()=>{
 const executable=resolve('sd-cli'),model=resolve('local.gguf'),output=resolve('out.png');
 const env={EVOAI_SDXS_EXECUTABLE:executable,EVOAI_SDXS_MODEL:model};
 let checked=false, removed=false;
 const adapters={
  checkExecutable:async path=>assert.equal(path,executable),
  verifyWeight:async path=>{assert.equal(path,model);checked=true;},
  makeNative:config=>{
   assert.equal(checked,true);assert.equal(config.executable,executable);
   for(const [flag,value] of [['--model',model],['--prompt','{prompt}'],['--output','{output}'],['--width','512'],['--height','512'],['--steps','1'],['--cfg-scale','1']]){
    assert.equal(config.profiles.cpu[config.profiles.cpu.indexOf(flag)+1],value);
   }
   return async (prompt,opts)=>{assert.equal(prompt,'a red apple');assert.equal(opts.device,'cpu');return output;};
  },
  validate:async result=>{assert.equal(result,output);throw Error('PNG failed');},
  remove:async path=>{assert.equal(path,output);removed=true;},
 };
 await assert.rejects(generateSdxs('a red apple',{env,onProgress:()=>{}},adapters),/PNG failed/);
 assert.equal(removed,true);
 await assert.rejects(generateSdxs('apple',{env:{}}),/absolute paths/);
 await assert.rejects(generateSdxs('apple\nbanana',{env}),/single-line/);
});

test('SDXS-0.9 is explicit, pinned independently, and cannot use the default DreamShaper file',async()=>{
 const {parseSdxsRequest,sdxs09Profile,sdxsProfile}=await import('../src-nodejs/local-sdxs.js');
 assert.equal(parseSdxsRequest('a red apple').profile,sdxsProfile);
 assert.equal(parseSdxsRequest('--model dreamshaper a red apple').profile,sdxsProfile);
 const selected=parseSdxsRequest('--model sdxs-09 a blue wave');
 assert.equal(selected.prompt,'a blue wave');assert.equal(selected.profile,sdxs09Profile);
 assert.equal(selected.modelVariable,'EVOAI_SDXS09_MODEL');
 assert.equal(sdxs09Profile.revision,'baed838f4d9dadf5ac369570d45ddc72c1cb1ad4');
 assert.equal(sdxs09Profile.authorReferenceRevision,'ac2953cd81085e34e979ce51795a017e7238a4e3');
 assert.notEqual(sdxs09Profile.sha256,sdxsProfile.sha256);
 assert.throws(()=>parseSdxsRequest('--model unknown a red apple'),/Use/);
 const executable=resolve('sd-cli'),wrong=resolve('default.gguf'),right=resolve('sdxs09.safetensors');
 const env={EVOAI_SDXS_EXECUTABLE:executable,EVOAI_SDXS_MODEL:wrong};
 await assert.rejects(generateSdxs('--model sdxs-09 a blue wave',{env}),/EVOAI_SDXS09_MODEL/);
 await assert.rejects(generateSdxs('--model sdxs-09 a blue wave',{env:{...env,EVOAI_SDXS09_MODEL:right},onProgress:()=>{}},{
  checkExecutable:async path=>assert.equal(path,executable),
  verifyWeight:async(path,_signal,profile)=>{assert.equal(path,right);assert.equal(profile,sdxs09Profile);throw Error('wrong bytes');},
  makeNative:()=>assert.fail('a failed weight check cannot start inference'),
 }),/wrong bytes/);
});

test('Segmind Tiny-SD selects independent weight integrity and the documented 20-step native profile',async()=>{
 const {parseSdxsRequest,segmindTinySdProfile,sdxsProfile}=await import('../src-nodejs/local-sdxs.js');
 const selected=parseSdxsRequest('--model segmind-tiny-sd a blue wave');
 assert.equal(selected.profile,segmindTinySdProfile);assert.equal(selected.modelVariable,'EVOAI_SEGMIND_TINY_SD_MODEL');
 assert.equal(parseSdxsRequest('a blue wave').profile,sdxsProfile);
 assert.notEqual(segmindTinySdProfile.sha256,sdxsProfile.sha256);
 assert.equal(segmindTinySdProfile.revision,'4764edaaba1ec50aa785f0589532bdc14391337f');
 const executable=resolve('sd-cli'),model=resolve('segmind_tiny-sd.safetensors'),out=resolve('fixture.png');
 const env={EVOAI_SDXS_EXECUTABLE:executable,EVOAI_SEGMIND_TINY_SD_MODEL:model};
 let verified=false,decoded=false;
 const result=await generateSdxs('--model segmind-tiny-sd a blue wave',{env,onProgress:()=>{}},{
  checkExecutable:async p=>assert.equal(p,executable),
  verifyWeight:async (p,_sig,profile)=>{assert.equal(p,model);assert.equal(profile,segmindTinySdProfile);verified=true;},
  makeNative:conf=>{
   assert.equal(verified,true);
   const args=conf.profiles.cpu;
   assert.equal(args[args.indexOf('--model')+1],model);
   assert.equal(args[args.indexOf('--cfg-scale')+1],'7');
   assert.equal(args[args.indexOf('--steps')+1],'20');
   assert.equal(args[args.indexOf('--sampling-method')+1],'euler_a');
   assert.ok(args.includes('--diffusion-fa'));
   return async (text,opts)=>{assert.equal(text,'a blue wave');assert.equal(opts.device,'cpu');return out;};
  },
  validate:async p=>{assert.equal(p,out);decoded=true;},
 });
 assert.equal(result,out);assert.equal(decoded,true);
 await assert.rejects(generateSdxs('--model segmind-tiny-sd a blue wave',{env:{EVOAI_SDXS_EXECUTABLE:executable,EVOAI_SDXS_MODEL:resolve('other.gguf')}}),/EVOAI_SEGMIND_TINY_SD_MODEL/);
});
