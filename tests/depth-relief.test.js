import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {depthReliefGlb} from '../src-nodejs/depth-mesh.js';
import {generateDepthRelief,depthRepo,depthRevision,depthProfiles,parseDepthReliefRequest} from '../src-nodejs/local-depth-relief.js';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR5kAAAAASUVORK5CYII=','base64');
function parse(glb) {
 const jsonLen=glb.readUInt32LE(12);
 return {doc:JSON.parse(glb.toString('utf8',20,20+jsonLen)),bin:28+jsonLen};
}
test('relative depth emits actual vertices and faces in a depth relief GLB',()=>{
 const glb=depthReliefGlb({dims:[2,3],data:new Float32Array([0,1,2,3,4,5])},1.5);
 const {doc,bin}=parse(glb);
 assert.equal(doc.accessors[0].count,6);assert.equal(doc.accessors[1].count,12);
 assert.ok(doc.accessors[0].max[2]>doc.accessors[0].min[2]);
 assert.ok(glb.readFloatLE(bin+12+8)>glb.readFloatLE(bin+8));
 const index=bin+doc.bufferViews[1].byteOffset;
 assert.deepEqual(Array.from({length:6},(_,i)=>glb.readUInt16LE(index+i*2)),[0,3,1,1,3,4]);
 assert.throws(()=>depthReliefGlb({dims:[2,2],data:[1,1,1,1]}),/flat/);
 assert.throws(()=>depthReliefGlb({dims:[2,2],data:[1,1,1,NaN]}),/Nonfinite/);
});
test('local depth path pins the model, generates a file, and disposes the pipeline',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-relief-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const infer=async()=>({predicted_depth:{dims:[2,2],data:[1,2,3,4]}});
 let disposed=0;infer.dispose=async()=>{disposed++;};
 const output=await generateDepthRelief('local.png',{onProgress:()=>{}},{
  root:dir,encodeTexture:async()=>png,readImage:async()=>Buffer.alloc(1),loadRuntime:async()=>({env:{},RawImage:{fromBlob:async()=>({width:2,height:2})},
   pipeline:async(task,repo,options)=>{assert.equal(task,'depth-estimation');assert.equal(repo,depthRepo);assert.equal(options.revision,depthRevision);return infer;}})
 });
 assert.match(output,/\.glb$/);assert.equal(parse(await readFile(output)).doc.accessors[0].count,4);assert.equal(disposed,1);
});

test('selects pinned V2 only by supported name and records model provenance in the GLB',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-relief-v2-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 assert.deepEqual(parseDepthReliefRequest('--model v2 "with spaces.png"'),{model:'v2',input:'"with spaces.png"'});
 assert.deepEqual(parseDepthReliefRequest('plain.png'),{model:'v1',input:'plain.png'});
 assert.throws(()=>parseDepthReliefRequest('--model made-up image.png'),/Use \/depth-relief/);
 await assert.rejects(generateDepthRelief('local.png',{model:'__proto__'}),/Unknown local depth model/);
 const profile=depthProfiles.v2;
 const infer=async()=>({predicted_depth:{dims:[2,2],data:[1,2,3,4]}});infer.dispose=async()=>{};
 const output=await generateDepthRelief('local.png',{model:'v2',onProgress:()=>{}},{
  root:dir,encodeTexture:async()=>png,readImage:async()=>Buffer.alloc(1),loadRuntime:async()=>({env:{},RawImage:{fromBlob:async()=>({width:2,height:2})},
   pipeline:async(task,repo,options)=>{assert.equal(task,'depth-estimation');assert.equal(repo,profile.repo);assert.equal(options.revision,profile.revision);return infer;}})
 });
 assert.deepEqual(parse(await readFile(output)).doc.asset.extras,{depthModel:profile.repo,revision:profile.revision});
});

test('depth relief embeds aligned PNG bytes in GLB and binds UVs to the unlit material',()=>{
 const glb=depthReliefGlb({dims:[2,2],data:[1,2,3,4]},1,undefined,png);
 const {doc,bin}=parse(glb);
 const primitive=doc.meshes[0].primitives[0], image=doc.images[0], view=doc.bufferViews[image.bufferView];
 assert.equal(primitive.attributes.TEXCOORD_0,2);
 assert.equal(primitive.material,0);assert.equal(image.mimeType,'image/png');
 assert.ok(!Object.hasOwn(image,'uri'));assert.equal(view.byteOffset%4,0);
 assert.deepEqual(glb.subarray(bin+view.byteOffset,bin+view.byteOffset+view.byteLength),png);
 assert.equal(doc.materials[0].pbrMetallicRoughness.baseColorTexture.index,0);
 assert.deepEqual(doc.materials[0].extensions.KHR_materials_unlit,{});
 const uv=bin+doc.bufferViews[2].byteOffset;
 assert.deepEqual(Array.from({length:8},(_,i)=>glb.readFloatLE(uv+i*4)),[0,0,1,0,0,1,1,1]);
 assert.throws(()=>depthReliefGlb({dims:[2,2],data:[1,2,3,4]},1,undefined,Buffer.alloc(33)),/Invalid embedded PNG/);
});

test('solid relief closes every edge with consistent winding and preserves front texture',()=>{
 const glb=depthReliefGlb({dims:[3,4],data:new Float32Array(12).map((_,i)=>i)},1,undefined,png,{solid:true});
 const {doc,bin}=parse(glb);
 assert.equal(doc.asset.extras.solidDepthRelief,true);
 assert.equal(doc.accessors[0].count,24);assert.equal(doc.accessors[1].count/3,44);
 assert.ok(doc.accessors[0].min[2]<0);assert.equal(doc.materials[0].pbrMetallicRoughness.baseColorTexture.index,0);
 const index=bin+doc.bufferViews[1].byteOffset,edges=new Map();
 for(let i=0;i<doc.accessors[1].count;i+=3){
  const tri=[0,1,2].map(j=>glb.readUInt16LE(index+2*(i+j)));
  assert.equal(new Set(tri).size,3);
  for(let j=0;j<3;j++){
   const a=tri[j],b=tri[(j+1)%3],key=a<b?a+':'+b:b+':'+a;
   const entry=edges.get(key)??[0,0];entry[0]++;entry[1]+=a<b?1:-1;edges.set(key,entry);
  }
 }
 assert.ok([...edges.values()].every(([count,direction])=>count===2&&direction===0));
 assert.deepEqual(parseDepthReliefRequest('--solid --model v2 "a b.png"'),{model:'v2',solid:true,input:'"a b.png"'});
 assert.deepEqual(parseDepthReliefRequest('--model v2 --solid a.png'),{model:'v2',solid:true,input:'a.png'});
 assert.throws(()=>parseDepthReliefRequest('--solid --solid a.png'),/Use/);
});
