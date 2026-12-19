import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {comfyWorkflow} from '../src-nodejs/comfy-workflow.js';
test('ComfyUI selects only configured model workflow and reports progress',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-comfy-'));
 try{
  const a=join(dir,'a.json'),b=join(dir,'b.json');
  await writeFile(a,JSON.stringify({one:{inputs:{text:'old'}},out:{}}));
  await writeFile(b,JSON.stringify({two:{inputs:{prompt:'old'}},result:{}}));
  const statuses=[];let submitted;
  const fetcher=async(url,options={})=>{
   if(url.pathname==='/prompt'){submitted=JSON.parse(options.body);return {ok:true,json:async()=>({prompt_id:'job1'})};}
   if(url.pathname==='/history/job1')return {ok:true,json:async()=>({job1:{status:{completed:true},outputs:{result:{files:[{filename:'sample.wav'}]}}}})};
   if(url.pathname==='/view')return {ok:true,body:(async function*(){yield Buffer.from('RIFF1234WAVEdata')})()};
   throw Error('unexpected '+url);
  };
  const run=comfyWorkflow('speech',{url:'http://127.0.0.1:8188',workflow:a,promptNode:'one',outputNode:'out',models:{voice:{workflow:b,promptNode:'two',promptField:'prompt',outputNode:'result'}}},{fetcher,root:dir,pollMs:1});
  await assert.rejects(run('hello',{model:'missing'}),/Unknown configured/);
  const path=await run('hello',{model:'voice',onProgress:e=>statuses.push(e.status)});
  assert.equal(submitted.prompt.two.inputs.prompt,'hello');
  assert.ok(path.endsWith('.wav'));
  assert.deepEqual(statuses,['submitting','queued','complete']);
 }finally{await rm(dir,{recursive:true,force:true});}
});
