import {readFile,mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {setWorkflowInput} from './comfy-input.js';
import {validateGlb} from './glb.js';
import {comfyOrigin} from './comfy-status.js';
const formats={video:['.mp4','.webm'],music:['.wav','.mp3','.flac','.ogg'],speech:['.wav','.mp3','.flac','.ogg'],image:['.png','.jpg','.jpeg','.webp'],'3d':['.glb']};
export function comfyWorkflow(area,c,{fetcher=fetch,root='outputs',pollMs=1000}={}){
 const base=comfyOrigin(c.url);
 if(!Object.hasOwn(formats,area)||typeof c.workflow!=='string'||typeof c.outputNode!=='string')throw Error('Invalid ComfyUI workflow configuration');
 return async(prompt,{signal,model,onProgress,parameters={}}={})=>{
 // Only locally configured model profiles can select a different workflow.
 const profile=model===undefined?c:(c.models&&Object.hasOwn(c.models,model)?c.models[model]:null);
 if(!profile)throw Error('Unknown configured media model: '+model);
 signal?.throwIfAborted();
 const selected={...c,...profile};
 const deadline=AbortSignal.timeout(c.timeoutMs??1800000);const abort=signal?AbortSignal.any([signal,deadline]):deadline;
 const request=async(path,opts={})=>{abort.throwIfAborted();const r=await fetcher(new URL(path,base),{...opts,signal:abort,redirect:'error'});if(!r.ok)throw Error('ComfyUI HTTP '+r.status);return r;};
 const graph=JSON.parse(await readFile(selected.workflow,'utf8'));setWorkflowInput(area,selected,graph,prompt);
 // Explicit parameter-to-node mappings avoid mutating arbitrary workflow fields.
 // Example: parameterNodes: {seed:{node:'12',field:'seed',type:'integer',min:0,max:2147483647}}
 if(parameters===null||typeof parameters!=='object'||Array.isArray(parameters))throw Error('Invalid generation parameters');
 const mappings=selected.parameterNodes??{};
 for(const [name,value] of Object.entries(parameters)){
  const spec=mappings[name];
  if(!spec||typeof spec.node!=='string'||typeof spec.field!=='string'||!graph[spec.node]?.inputs||!(spec.field in graph[spec.node].inputs))throw Error('Unsupported workflow parameter: '+name);
  if(spec.type==='integer'&&(!Number.isSafeInteger(value)||typeof value!=='number'))throw Error('Expected integer parameter: '+name);
  if(spec.type==='number'&&(typeof value!=='number'||!Number.isFinite(value)))throw Error('Expected numeric parameter: '+name);
  if(spec.type==='string'&&(typeof value!=='string'||value.length>4096))throw Error('Expected string parameter: '+name);
  if(!['integer','number','string','boolean'].includes(spec.type))throw Error('Invalid parameter mapping type: '+name);
  if(spec.type==='boolean'&&typeof value!=='boolean')throw Error('Expected boolean parameter: '+name);
  if(typeof value==='number'&&((spec.min!==undefined&&value<spec.min)||(spec.max!==undefined&&value>spec.max)))throw Error('Parameter out of range: '+name);
  graph[spec.node].inputs[spec.field]=value;
 }
 onProgress?.({status:'submitting',model:model??'default'});
 const submitted=await (await request('/prompt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:graph,client_id:randomUUID()})})).json();
 if(typeof submitted.prompt_id!=='string'||!submitted.prompt_id.trim()||Object.keys(submitted.node_errors??{}).length)throw Error('ComfyUI rejected workflow');
 let remoteDone=false;
 try{
 onProgress?.({status:'queued',promptId:submitted.prompt_id});
 while(true){abort.throwIfAborted();const history=await (await request('/history/'+encodeURIComponent(submitted.prompt_id))).json();const job=history[submitted.prompt_id];if(job){if(job.status?.status_str==='error'||job.status?.status_str==='failed')throw Error('ComfyUI workflow execution failed');if(job.status?.completed){remoteDone=true;const out=job.outputs?.[selected.outputNode]??{};const files=area==='3d'?(Array.isArray(out['3d'])?out['3d']:[]):Object.values(out).filter(Array.isArray).flat();const file=files.find(f=>typeof f?.filename==='string'&&formats[area].includes(extname(f.filename).toLowerCase()));if(!file)throw Error('Workflow completed without expected '+area+' output');const params=new URLSearchParams({filename:file.filename,subfolder:file.subfolder??'',type:file.type??'output'});const response=await request('/view?'+params);const chunks=[];let size=0;for await(const chunk of response.body){abort.throwIfAborted();size+=chunk.length;if(size>256*1024*1024)throw Error('Media exceeds 256 MiB limit');chunks.push(chunk);}abort.throwIfAborted();if(!size)throw Error('Empty media output');const data=Buffer.concat(chunks);const ext=extname(file.filename).toLowerCase();if(ext==='.glb')validateGlb(data);if(ext==='.mp4'&&data.toString('ascii',4,8)!=='ftyp')throw Error('Invalid MP4 output');if(ext==='.wav'&&(data.toString('ascii',0,4)!=='RIFF'||data.toString('ascii',8,12)!=='WAVE'))throw Error('Invalid WAV output');abort.throwIfAborted();await mkdir(root,{recursive:true});const output=resolve(root,randomUUID()+ext);try{await writeFile(output+'.part',data,{flag:'wx',signal:abort});abort.throwIfAborted();await rename(output+'.part',output);}catch(e){await rm(output+'.part',{force:true});throw e;}onProgress?.({status:'complete',path:output});return output;}}
 onProgress?.({status:'running',promptId:submitted.prompt_id});
 await sleep(pollMs,undefined,{signal:abort});}}finally{
 if(abort.aborted&&!remoteDone){try{await fetcher(new URL('/queue',base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({delete:[submitted.prompt_id]}),signal:AbortSignal.timeout(2000),redirect:'error'});}catch{}}
 }
 };
}
