import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {comfyWorkflow} from '../src-nodejs/comfy-workflow.js';

async function fixture(t, fetcher) {
 const dir=await mkdtemp(join(tmpdir(),'evo-cancel-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const workflow=join(dir,'workflow.json'), root=join(dir,'out');
 await mkdir(root);
 await writeFile(workflow,JSON.stringify({in:{inputs:{text:'fixture'}},out:{inputs:{}}}));
 return {run:comfyWorkflow('music',{workflow,promptNode:'in',outputNode:'out'},{root,fetcher}),root};
}
const cancelled=()=>new Error('operator cancelled');

test('pre-abort does not submit or remove any job',async t=>{
 const controller=new AbortController();controller.abort(cancelled());
 const calls=[];
 const {run,root}=await fixture(t,url=>{calls.push(url.pathname);throw Error('unexpected fetch')});
 await assert.rejects(run('sample',{signal:controller.signal}),/operator cancelled/);
 assert.deepEqual(calls,[]);assert.deepEqual(await readdir(root),[]);
});
test('queued abort removes only acknowledged prompt; cleanup uses separate signal',async t=>{
 const controller=new AbortController(),calls=[];
 const {run,root}=await fixture(t,async(url,opts)=>{
  calls.push(url.pathname);
  if(url.pathname==='/prompt')return Response.json({prompt_id:'owned-job'});
  assert.equal(url.pathname,'/queue');
  assert.deepEqual(JSON.parse(opts.body),{delete:['owned-job']});
  assert.equal(opts.signal.aborted,false);return Response.json({});
 });
 await assert.rejects(run('sample',{signal:controller.signal,onProgress:e=>{if(e.status==='queued'){controller.abort(cancelled());throw controller.signal.reason;}}}),/operator cancelled/);
 assert.deepEqual(calls,['/prompt','/queue']);assert.deepEqual(await readdir(root),[]);
});
test('abort while reading a completed output saves no file and never deletes a completed job',async t=>{
 const controller=new AbortController(),calls=[];
 const {run,root}=await fixture(t,async url=>{
  calls.push(url.pathname);
  if(url.pathname==='/prompt')return Response.json({prompt_id:'done'});
  if(url.pathname==='/history/done')return Response.json({done:{status:{completed:true},outputs:{out:{audio:[{filename:'x.wav'}]}}}});
  if(url.pathname==='/view')return {ok:true,body:(async function*(){controller.abort(cancelled());yield Buffer.from('RIFF1234WAVEfixture');})()};
  throw Error('unexpected fetch '+url.pathname);
 });
 await assert.rejects(run('sample',{signal:controller.signal}),/operator cancelled/);
 assert.deepEqual(calls,['/prompt','/history/done','/view']);assert.deepEqual(await readdir(root),[]);
});
test('abort with an unacknowledged prompt never sends queue deletion',async t=>{
 const controller=new AbortController(),calls=[];
 const {run}=await fixture(t,async url=>{
  calls.push(url.pathname);
  controller.abort(cancelled());
  return Response.json({prompt_id:''});
 });
 await assert.rejects(run('sample',{signal:controller.signal}),/rejected workflow/);
 assert.deepEqual(calls,['/prompt']);
});
