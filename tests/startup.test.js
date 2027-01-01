import test from 'node:test';
import assert from 'node:assert/strict';
import {batchCandidates,contextCandidates} from '../src-nodejs/startup.js';

test('context fallback steps down without exceeding the requested context',()=>{
 assert.deepEqual(contextCandidates(4096),[4096,2048,1024,512]);
 assert.deepEqual(contextCandidates(2048),[2048,1024,512]);
 assert.deepEqual(contextCandidates(1024),[1024,512]);
 assert.deepEqual(contextCandidates(512),[512]);
});

test('batch fallback prefers the requested batch before smaller allocations',()=>{
 assert.deepEqual(batchCandidates(32),[32,16,8,4]);
 assert.deepEqual(batchCandidates(16),[16,8,4]);
 assert.deepEqual(batchCandidates(8),[8,4]);
 assert.deepEqual(batchCandidates(4),[4,2]);
});

test('invalid context and batch sizes are filtered',()=>{
 assert.deepEqual(contextCandidates(256),[]);
 assert.deepEqual(batchCandidates(0),[]);
});
