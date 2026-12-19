import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

test('media models CLI fails for a missing declared weight and passes when it is present',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-media-cli-'));
 try{
  const path=join(dir,'example.safetensors');
  const workflow=join(dir,'workflow.json');
  await writeFile(workflow,JSON.stringify({prompt:{inputs:{text:''}},out:{}}));
  await writeFile(join(dir,'media-backends.json'),JSON.stringify({
   video:{protocol:'comfyui',workflow,promptNode:'prompt',outputNode:'out',requiredWeights:[{path}]}
  }));
  const cli=fileURLToPath(new URL('../src-nodejs/media-models-cli.js',import.meta.url));
  const run=()=>spawnSync(process.execPath,[cli],{cwd:dir,encoding:'utf8',timeout:5000,env:{...process.env,PATH:''}});
  const missing=run();
  assert.ifError(missing.error);
  assert.match(missing.stdout,/missing weights/);
  assert.equal(missing.status,1,missing.stderr);
  await writeFile(path,'fixture only');
  const present=run();
  assert.ifError(present.error);
  assert.match(present.stdout,/inference unverified/);
  assert.equal(present.status,0,present.stderr);
 }finally{await rm(dir,{recursive:true,force:true});}
});
