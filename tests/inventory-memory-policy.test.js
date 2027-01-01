import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseModel} from '../src-nodejs/inventory.js';

const models=[
 {id:'tiny',parametersB:0.5},
 {id:'mid',parametersB:1.5},
 {id:'large',parametersB:4}
];
const GiB=2**30;

test('local inventory selection rejects 1B+ models on 2/4/8 GiB systems',()=>{
 for(const total of [2,4,8].map(x=>x*GiB)){
  assert.throws(()=>chooseModel(models,'mid',{total,available:total*0.8}),/below 1B parameters/);
  assert.equal(chooseModel(models,'tiny',{total,available:total*0.8}).id,'tiny');
 }
});

test('local inventory selection rejects sub-1B models above 8 GiB',()=>{
 assert.throws(()=>chooseModel(models,'tiny',{total:16*GiB,available:12*GiB}),/at least 1B parameters/);
 assert.equal(chooseModel(models,'mid',{total:16*GiB,available:12*GiB}).id,'mid');
});
