import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {resolve} from 'node:path';
import {generateLocalShape,inspectShapeMesh} from '../src-nodejs/local-shape.js';

function testGlb({planar=false,badIndex=false}={}){
 const verts=[],indices=[];
 // Independent fixture of repeated tetrahedra, not model output.
 for(let i=0;i<11;i++){
  const off=verts.length/3;verts.push(i,0,0,i+.5,0,0,i,.5,0,i,.5,planar?0:.5);
  indices.push(off,off+1,off+2,off,off+1,off+3,off,off+2,off+3,off+1,off+2,off+3);
 }
 if(badIndex)indices[8]=2000;
 const b=Buffer.alloc(verts.length*4+indices.length*2);
 verts.forEach((n,i)=>b.writeFloatLE(n,i*4));indices.forEach((n,i)=>b.writeUInt16LE(n,verts.length*4+i*2));
 const j=Buffer.from(JSON.stringify({asset:{version:'2.0'},buffers:[{byteLength:b.length}],
  bufferViews:[{buffer:0,byteLength:verts.length*4},{buffer:0,byteOffset:verts.length*4,byteLength:indices.length*2}],
  accessors:[{bufferView:0,type:'VEC3',componentType:5126,count:verts.length/3},{bufferView:1,type:'SCALAR',componentType:5123,count:indices.length}],
  meshes:[{primitives:[{attributes:{POSITION:0},indices:1,mode:4}]}]}));
 const json=Buffer.alloc((j.length+3)&~3,0x20);j.copy(json);
 const header=Buffer.alloc(20),bin=Buffer.alloc(8);header.write('glTF');header.writeUInt32LE(2,4);
 header.writeUInt32LE(20+json.length+8+b.length,8);header.writeUInt32LE(json.length,12);header.write('JSON',16);
 bin.writeUInt32LE(b.length,0);bin.write('BIN\0',4);
 return Buffer.concat([header,json,bin,b]);
}

test('geometry verifier distinguishes indexed volume-spanning surfaces from coplanar, malformed, and out-of-range meshes',()=>{
 const mesh=inspectShapeMesh(testGlb());assert.equal(mesh.vertices,44);assert.equal(mesh.triangles,44);
 assert.ok(mesh.planeDistance>0.05);
 assert.throws(()=>inspectShapeMesh(testGlb({planar:true})),/nonplanar/);
 assert.throws(()=>inspectShapeMesh(testGlb({badIndex:true})),/nonplanar/);
 assert.throws(()=>inspectShapeMesh(testGlb().subarray(0,-8)),/Invalid GLB/);
});

test('optional local Shap-E spawns one explicit sidecar, sends text over stdin, removes failed mesh',async()=>{
 const py=resolve('trusted-python'),dir=resolve('model');let removed=null;
 const adapters={
  check:async n=>assert.equal(n,py),makeDir:async n=>assert.equal(n,'outputs'),
  launch:(exe,args,o)=>{
   assert.equal(exe,py);assert.equal(args[0],'-I');assert.match(args[1],/shap-e-cpu\.py$/);assert.equal(args[2],dir);
   assert.equal(o.shell,false);assert.equal(o.timeout,900000);assert.ok(!args.includes('a small apple'));
   const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.stdin=new EventEmitter();
   child.stdin.end=text=>{assert.equal(text,'a small apple\n');queueMicrotask(()=>child.emit('close',0,null));};
   return child;
  },inspect:async()=>{throw Error('geometry failed');},remove:async p=>{removed=p;},
 };
 const env={EVOAI_SHAPE_PYTHON:py,EVOAI_SHAPE_MODEL_DIR:dir};
 await assert.rejects(generateLocalShape('a small apple',{env,onProgress:()=>{}},adapters),/geometry failed/);
 assert.match(removed,/\.glb$/);
 await assert.rejects(generateLocalShape('hello',{env:{}}),/absolute paths/);
});
