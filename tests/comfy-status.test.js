import test from 'node:test';
import assert from 'node:assert/strict';
import {checkComfyStatus, comfyOrigin} from '../src-nodejs/comfy-status.js';
import {checkMediaDoctor} from '../src-nodejs/media-doctor.js';
const result=await Promise.resolve({system:{os:'linux'},devices:[{type:'cpu',name:'CPU'}]});

test('ComfyUI doctor uses the default local origin and accepts CPU-shaped status',async()=>{
 assert.equal(comfyOrigin().origin,'http://127.0.0.1:8188');
 await checkComfyStatus(undefined,{fetcher:async(url,options)=>{
  assert.equal(url.href,'http://127.0.0.1:8188/system_stats');
  assert.equal(options.redirect,'error');return Response.json(result);
 }});
 await checkComfyStatus(undefined,{fetcher:async()=>Response.json({system:{},devices:[]})});
 assert.throws(()=>comfyOrigin('https://example.test/subpath'),/server origin/);
 assert.throws(()=>comfyOrigin('https://u:p@example.test/'),/Invalid ComfyUI URL/);
});
test('ComfyUI rejects proxy HTML, malformed status and excessive reply bodies',async()=>{
 const check=(response)=>checkComfyStatus(undefined,{fetcher:async()=>response});
 await assert.rejects(check(new Response('<html>OK</html>',{headers:{'content-type':'text/html'}})),/Expected JSON/);
 await assert.rejects(check(Response.json({okay:true})),/Unrecognized/);
 await assert.rejects(check(new Response('{',{headers:{'content-type':'application/json'}})),/Invalid JSON/);
 await assert.rejects(check(new Response('x'.repeat(257*1024),{headers:{'content-type':'application/json'}})),/size limit/);
 await assert.rejects(check(new Response(null,{status:503})),/HTTP 503/);
});
test('doctor checks each origin once, never probes missing prerequisites and never claims inference',async()=>{
 const config={image:{protocol:'comfyui'},'3d':{protocol:'comfyui',url:'http://127.0.0.1:8188/'},speech:{protocol:'comfyui',url:'https://example.test'}};
 const calls=[];const rows=await checkMediaDoctor(config,{
  preflight:async()=>[{area:'image',missing:''},{area:'3d',missing:''},{area:'speech',missing:'workflow path'}],
  probe:async origin=>{calls.push(origin);},
 });
 assert.deepEqual(calls,['http://127.0.0.1:8188']);
 assert.ok(rows.slice(0,2).every(row=>row.status.endsWith('inference unverified')));
 const failed=await checkMediaDoctor({image:config.image},{
  preflight:async()=>[{area:'image',missing:''}],probe:async()=>{throw Error('bad reply');},
 });
 assert.match(failed[0].missing,/bad reply/);
});
