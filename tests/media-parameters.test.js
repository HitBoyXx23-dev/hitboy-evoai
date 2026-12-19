import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {comfyWorkflow} from '../src-nodejs/comfy-workflow.js';
const wav=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(4),Buffer.from('WAVEfmt '),Buffer.alloc(32)]);
test('model-specific generation parameters reach the submitted workflow and output is saved',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-params-'));
 try{
  const workflow=join(dir,'workflow.json');await writeFile(workflow,JSON.stringify({'6':{inputs:{text:'old'}},'7':{inputs:{seed:0,steps:10}},'9':{inputs:{}}}));
  let submitted;
  const fetcher=async(url,opts={})=>{
   const path=new URL(url).pathname;
   if(path==='/prompt'){submitted=JSON.parse(opts.body);return new Response(JSON.stringify({prompt_id:'test-id'}),{status:200});}
   if(path==='/history/test-id')return new Response(JSON.stringify({'test-id':{status:{completed:true},outputs:{'9':{audio:[{filename:'result.wav'}]}}}}));
   if(path==='/view')return new Response(wav);
   throw Error('Unexpected request: '+path);
  };
  const generate=comfyWorkflow('music',{url:'http://127.0.0.1:8188',workflow,promptNode:'6',outputNode:'9',parameterNodes:{seed:{node:'7',field:'seed',type:'integer',min:0,max:1000},steps:{node:'7',field:'steps',type:'integer',min:1,max:100}}},{fetcher,root:join(dir,'output'),pollMs:1});
  const output=await generate('jazz',{parameters:{seed:42,steps:30}});
  assert.equal(submitted.prompt['6'].inputs.text,'jazz');assert.equal(submitted.prompt['7'].inputs.seed,42);assert.equal(submitted.prompt['7'].inputs.steps,30);
  assert.deepEqual(await readFile(output),wav);
  await assert.rejects(generate('jazz',{parameters:{seed:1001}}),/out of range/);
  await assert.rejects(generate('jazz',{parameters:{unknown:1}}),/Unsupported/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
