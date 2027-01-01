import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseLarge} from '../src-nodejs/quality.js';

const GiB=2**30;

test('uses the large text model when enough host RAM is available',()=>{
 const [selected]=chooseLarge('text','Explain this topic',{available:24*GiB});
 assert.equal(selected.id,'qwen25-general32');
});

test('falls back to a lightweight text model when large checkpoints do not fit',()=>{
 const [selected]=chooseLarge('text','Explain this topic',{available:16*GiB});
 assert.equal(selected.id,'local-smollm2-360m');
});

test('falls back to the lightweight coding model when large checkpoints do not fit',()=>{
 const [selected]=chooseLarge('coding','Write a JavaScript function',{available:16*GiB});
 assert.equal(selected.id,'local-qwen25-coder');
});

test('reports the real minimum requirement only when no supported model fits',()=>{
 assert.throws(
  ()=>chooseLarge('text','Hello',{available:4*GiB}),
  /smallest supported checkpoint and runtime reserve/
 );
});

test('still prefers the large model when it fits',()=>{
 const [selected]=chooseLarge('coding','Write a JavaScript function',{available:24*GiB});
 assert.equal(selected.id,'qwen25-coder32');
});
