import test from 'node:test';
import assert from 'node:assert/strict';
import {GiB,memoryPlan,memoryWarning} from '../src-nodejs/memory.js';

test('uses a conservative plan on low-memory systems',()=>{
 const plan=memoryPlan({free:8*GiB,total:16*GiB});
 assert.equal(plan.reserve,4*GiB);
 assert.equal(plan.headroom,4*GiB);
 assert.equal(plan.batchSize,4);
 assert.equal(plan.contextSize,1024);
});

test('scales batch and context for larger available memory',()=>{
 const plan=memoryPlan({free:40*GiB,total:64*GiB});
 assert.equal(plan.batchSize,32);
 assert.equal(plan.contextSize,4096);
});

test('keeps a memory reserve when calculating usable headroom',()=>{
 const plan=memoryPlan({free:20*GiB,total:32*GiB,reserve:6*GiB});
 assert.equal(plan.headroom,14*GiB);
 assert.equal(plan.batchSize,16);
 assert.equal(plan.contextSize,2048);
});

test('rejects invalid memory measurements',()=>{
 assert.throws(()=>memoryPlan({free:-1,total:8*GiB}),/Invalid memory measurements/);
 assert.throws(()=>memoryPlan({free:4*GiB,total:0}),/Invalid memory measurements/);
});

test('reports memory pressure below the reserve',()=>{
 assert.equal(memoryWarning(3*GiB),true);
 assert.equal(memoryWarning(8*GiB),false);
});
