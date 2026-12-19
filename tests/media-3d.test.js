import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parse3DRequest} from '../src-nodejs/comfy-input.js';
import {mediaBackends} from '../src-nodejs/media-backends.js';
import {comfyWorkflow} from '../src-nodejs/comfy-workflow.js';
import {mediaPreflight} from '../src-nodejs/media-preflight.js';
import {auditMediaModels} from '../src-nodejs/media-model-manager.js';
import {omniEngine} from '../src-nodejs/omni.js';

function triangleGlb(){
 const positions=Buffer.alloc(36);
 [0,0,0,1,0,0,0,1,0].forEach((v,i)=>positions.writeFloatLE(v,i*4));
 const json=Buffer.from(JSON.stringify({asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],
  buffers:[{byteLength:36}],bufferViews:[{buffer:0,byteLength:36,target:34962}],
  accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}]}));
 const len=(json.length+3)&~3;
 const b=Buffer.alloc(28+len+positions.length);
 b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);
 b.writeUInt32LE(len,12);b.writeUInt32LE(0x4e4f534a,16);b.fill(32,20,20+len);json.copy(b,20);
 b.writeUInt32LE(positions.length,20+len);b.writeUInt32LE(0x004e4942,24+len);positions.copy(b,28+len);
 return b;
}
async function fixtures(dir){
 const workflow=join(dir,'shape.json');
 await writeFile(workflow,JSON.stringify({
  photo:{class_type:'LoadImage',inputs:{image:'example.png'}},
  text:{class_type:'CLIPTextEncode',inputs:{text:''}},
  output:{class_type:'SaveGLB',inputs:{}}
 }));
 return {protocol:'comfyui',url:'http://127.0.0.1:8188',workflow,inputMode:'image',imageNode:'photo',outputNode:'output',
  models:{painted:{inputMode:'text',promptNode:'text'}}};
}
const json=o=>new Response(JSON.stringify(o));
test('3D command dispatches image or text workflows and saves a real GLB container',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-glb-'));
 try{
  const config=await fixtures(dir),data=triangleGlb();
  assert.equal(typeof mediaBackends({'3d':config})['3d'],'function');
  assert.throws(()=>mediaBackends({'3d':{protocol:'native-png'}}),/requires a ComfyUI/);
  const submitted=[];
  const fetcher=async (url,options)=>{
   assert.equal(url.origin,config.url);
   if(url.pathname==='/prompt'){submitted.push(JSON.parse(options.body).prompt);return json({prompt_id:'mesh'});}
   if(url.pathname==='/history/mesh')return json({mesh:{status:{completed:true},outputs:{output:{images:[{filename:'preview.png'}],'3d':[{filename:'mesh.glb',subfolder:'3d',type:'output'}]}}}});
   assert.equal(url.pathname,'/view');assert.equal(url.searchParams.get('filename'),'mesh.glb');assert.equal(url.searchParams.get('subfolder'),'3d');
   return new Response(data);
  };
  const omni=omniEngine({'3d':comfyWorkflow('3d',config,{fetcher,root:dir})});
  for(const args of [['model picture.png'],['--model','painted','a', 'clay', 'teapot']]){
   const {model,input}=parse3DRequest(args);
   const result=await omni.run('3d',input,{model});
   assert.match(result,/\.glb$/);
   assert.deepEqual(await readFile(result),data);
  }
  assert.equal(submitted[0].photo.inputs.image,'model picture.png');
  assert.equal(submitted[1].text.inputs.text,'a clay teapot');
  const rows=(await auditMediaModels({'3d':config})).filter(x=>x.category==='3d');
  assert.deepEqual(rows.map(x=>x.status),['ready for backend test','ready for backend test']);
  assert.equal((await mediaPreflight({'3d':config}))[0].status,'configured; inference unverified');
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('3D rejects unconfigured profiles and input paths, and never saves an invalid or preview-only result',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-glb-invalid-'));
 try{
  const config=await fixtures(dir); let requests=0,previewOnly=true;
  const run=comfyWorkflow('3d',config,{root:dir,fetcher:async (url)=>{
   requests++;
   if(url.pathname==='/prompt')return json({prompt_id:'mesh'});
   if(url.pathname==='/history/mesh')return json({mesh:{status:{completed:true},outputs:{output:previewOnly?{images:[{filename:'fake.glb'}]}:{'3d':[{filename:'mesh.glb'}]}}}});
   return new Response('not a GLB');
  }});
  await assert.rejects(run('cat.png',{model:'toString'}),/Unknown configured/);
  await assert.rejects(run('../cat.png'),/paths and URLs/);
  assert.equal(requests,0);
  await assert.rejects(run('cat.png'),/without expected 3d output/);
  previewOnly=false;
  await assert.rejects(run('cat.png'),/Invalid GLB/);
  assert.deepEqual(await readdir(dir),['shape.json']);
 }finally{await rm(dir,{recursive:true,force:true});}
});
