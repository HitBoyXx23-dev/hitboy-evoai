import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyModelWeights} from '../src-nodejs/media-weight-check.js';
test('checks weight presence, size and SHA-256 without downloading',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-weights-'));
 try{
  const path=join(dir,'model.safetensors');const data=Buffer.from('test model placeholder');await writeFile(path,data);
  const sha256=createHash('sha256').update(data).digest('hex');
  assert.equal((await verifyModelWeights({})).status,'unverified');
  assert.equal((await verifyModelWeights({requiredWeights:[]})).status,'invalid');
  assert.equal((await verifyModelWeights({requiredWeights:[{path:join(dir,'missing') }]})).status,'missing weights');
  assert.equal((await verifyModelWeights({requiredWeights:[{path,minBytes:1000}]})).status,'missing weights');
  assert.equal((await verifyModelWeights({requiredWeights:[{path,sha256:'0'.repeat(64)}]})).status,'invalid');
  assert.equal((await verifyModelWeights({requiredWeights:[{path,sha256}]})).status,'weights present; inference unverified');
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('validates the entire manifest before touching any declared file',async()=>{
 const path=join(tmpdir(),'evo-missing-weight');
 let calls=0;
 const check=async()=>{calls++;throw Object.assign(Error('not found'),{code:'ENOENT'});};
 for(const malformed of [{path,minBytes:0},{path,sha256:['0'.repeat(64)]}]){
  const result=await verifyModelWeights({requiredWeights:[{path},malformed]},{check});
  assert.equal(result.status,'invalid');
 }
 assert.equal(calls,0);
});
