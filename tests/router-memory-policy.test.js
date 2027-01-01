import test from 'node:test';
import assert from 'node:assert/strict';
import {route} from '../src-nodejs/router.js';

const models=[
 {id:'tiny',parametersB:0.5,weightGB:0.5,tasks:['general']},
 {id:'mid',parametersB:1.5,weightGB:1.2,tasks:['general']},
 {id:'large',parametersB:4,weightGB:3,tasks:['general']}
];
const GiB=2**30;

test('secondary router uses sub-1B models on 2/4/8 GiB systems',()=>{
 for(const total of [2,4,8].map(n=>n*GiB)){
  assert.equal(route(models,'hello',8,{total,available:total*0.8}).id,'tiny');
 }
});

test('secondary router uses only 1B+ models above 8 GiB',()=>{
 for(const total of [9,16].map(n=>n*GiB)){
  assert.equal(route(models,'hello',8,{total,available:total*0.8}).id,'large');
 }
});

test('secondary router rejects a model catalog with no eligible parameter tier',()=>{
 assert.throws(()=>route([models[0]],'hello',8,{total:16*GiB,available:12*GiB}),/at least 1B parameters/);
 assert.throws(()=>route([models[1]],'hello',8,{total:8*GiB,available:6*GiB}),/below 1B parameters/);
});
