import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {auditMediaModels} from '../src-nodejs/media-model-manager.js';
test('audits each model independently without claiming installed weights',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-model-'));
 try{
  const valid=join(dir,'valid.json');await writeFile(valid,JSON.stringify({'6':{inputs:{text:'prompt'}},'9':{inputs:{}}}));
  const config={video:{protocol:'comfyui',workflow:valid,promptNode:'6',outputNode:'9',models:{broken:{workflow:join(dir,'missing.json')},good:{workflow:valid}}}};
  const rows=await auditMediaModels(config);const video=rows.filter(x=>x.category==='video');
  assert.equal(video.length,3);assert.equal(video[0].status,'ready for backend test');assert.equal(video[1].status,'invalid');assert.equal(video[2].status,'ready for backend test');
  assert.match(video[0].detail,/unverified/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
