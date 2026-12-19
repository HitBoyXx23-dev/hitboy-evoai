import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mediaPreflight} from '../src-nodejs/media-preflight.js';
test('ComfyUI preflight accepts valid graph without requiring executable',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-test-'));
 try{const workflow=join(dir,'graph.json');await writeFile(workflow,JSON.stringify({'6':{inputs:{text:'original'}},'9':{inputs:{}}}));
 const [ok]=await mediaPreflight({video:{protocol:'comfyui',url:'http://127.0.0.1:8188',workflow,promptNode:'6',outputNode:'9'}});
 assert.equal(ok.missing,'');
 const [bad]=await mediaPreflight({video:{protocol:'comfyui',url:'http://127.0.0.1:8188',workflow,promptNode:'missing',outputNode:'9'}});
 assert.match(bad.missing,/workflow prompt/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
