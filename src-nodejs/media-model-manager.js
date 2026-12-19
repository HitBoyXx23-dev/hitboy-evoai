import {readFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {verifyModelWeights} from './media-weight-check.js';
import {workflowInput} from './comfy-input.js';
const categories=['video','music','speech','image','3d'];
export async function auditMediaModels(config,{read=readFile,check=stat}={}){
 const rows=[];
 for(const category of categories){
  const backend=config[category];
  if(!backend||backend.protocol!=='comfyui'){rows.push({category,model:'default',status:'not configured',detail:'ComfyUI backend not configured'});continue;}
  const profiles=[['default',backend],...Object.entries(backend.models??{})];
  for(const [model,profile] of profiles){
   const selected={...backend,...profile};let status='ready for backend test',detail='Workflow structure valid; model weights and inference unverified';
   try{
    if(!selected.workflow||!selected.outputNode)throw Error('Missing workflow or node identifiers');
    const file=resolve(selected.workflow);const s=await check(file);if(!s.isFile()||!s.size)throw Error('Workflow file empty');
    const graph=JSON.parse(await read(file,'utf8'));
    if(!graph||Array.isArray(graph)||typeof graph!=='object')throw Error('Expected ComfyUI API workflow object');
    workflowInput(category,selected,graph);
    for(const [name,spec] of Object.entries(selected.parameterNodes??{})){
     if(!spec||typeof spec.node!=='string'||typeof spec.field!=='string'||!graph[spec.node]?.inputs||(spec.field in graph[spec.node].inputs)===false)throw Error('Invalid parameter mapping: '+name);
     if(!['integer','number','string','boolean'].includes(spec.type))throw Error('Invalid parameter type: '+name);
    }
    const weights=await verifyModelWeights(selected);
    if(weights.status!=='unverified'){status=weights.status;detail=weights.detail;}
   }catch(e){status='invalid';detail=e.message;}
   rows.push({category,model,status,detail});
  }
 }
 return rows;
}
