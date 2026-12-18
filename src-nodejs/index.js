import {compatibilityRows} from "./compatibility.js";
import {main as acquireExperts} from './selective.js';
import {benchmark} from "./benchmark.js";
import {writeFile} from "node:fs/promises";
import {inferRequest} from './auto-media.js';
import {mediaResources} from './media-resource.js';
import {mediaPreflight} from './media-preflight.js';
import {configuredMedia,readMediaConfig} from './media-backends.js';
import {omniEngine,selectCodingModel} from './omni.js';
import {localModels,discoverModels,inventory,chooseModel} from './inventory.js';
import {mosaicRun} from './mosaic-cli.js';
import {selectedModels,describeModels} from './backbone.js';
import {capabilityRows,areas} from "./capabilities.js";
import {fitPrompt} from './prompt-budget.js';
import {generateVisible} from './generation.js';
import {VERSION,SYSTEM_PROMPT,identityAnswer} from './identity.js';
import {loadWithFallback} from './startup.js';
import {agentTurn} from './agent.js';
import {lazyLanguage} from './lazy-language.js';
import {languageDependency} from './language-dependency.js';
import {readFile,mkdir} from 'node:fs/promises';
import {createInterface} from 'node:readline/promises';
import {config} from './config.js';
import {findLocal} from './local.js';
import {memoryPlan} from './memory.js';
import {combinedEngine} from './combined.js';
import {runtimePool} from './runtime-pool.js';
import {conversation} from './conversation.js';
const cfg=config();
const baseModels=selectedModels(JSON.parse(await readFile(new URL('./models.json',import.meta.url))));
const models=[...baseModels,...await localModels(),...await discoverModels()];
let llamaBackend='not loaded';
const getLanguageAPI=languageDependency();
const language=lazyLanguage({models,find:findLocal,onPrepare:m=>console.log('Preparing language weights: '+m.id),download:async m=>{const {resolveModelFile}=await getLanguageAPI();await mkdir('models',{recursive:true});return resolveModelFile(m.uri,'models');},createRuntime:async()=>{const api=await getLanguageAPI();const llama=await api.getLlama({logLevel:'error',...(cfg.device==='cpu'?{gpu:false}:{})});llamaBackend=llama.gpu;return {llama,LlamaChatSession:api.LlamaChatSession};}});
const rl=createInterface({input:process.stdin,output:process.stdout});
let controller,thinking=false;
const pool=runtimePool(async id=>{const path=await language.pathFor(id);const {llama}=await language.getRuntime();return loadWithFallback(llama,path,cfg,memoryPlan(),()=>{});});
async function run(model,prompt,options){
 if(options.signal?.aborted)throw Error('Cancelled');
 const result=await pool.acquire(model.id);
 const {LlamaChatSession}=await language.getRuntime();
 options.signal?.throwIfAborted();
 try{
  const sequence=result.context.getSequence();
  try{
   const session=new LlamaChatSession({contextSequence:sequence,systemPrompt:SYSTEM_PROMPT});
   try{const input=model.id.startsWith('core-')&&!thinking?prompt+'\n/no_think':prompt;
    const budget=fitPrompt(input,SYSTEM_PROMPT,result.contextSize,options.maxTokens??512,text=>result.loaded.tokenize(text).length);
    return await session.prompt(input,{...options,maxTokens:budget,stopOnAbortSignal:true});}
   finally{session.dispose({disposeSequence:false});}
  }finally{sequence.dispose();}
 }catch(e){await pool.close();throw e;}
}
const ensemble=combinedEngine(run,baseModels[0],baseModels.at(-1));
let mode='auto', active=baseModels[0];
const engine={async prompt(q,o={}){if(mode==='ensemble'||(mode==='auto'&&thinking&&active===baseModels[0]))return ensemble.prompt(q,o);return generateVisible(run,active,q,o);}};
const chat=conversation(engine);
const omni=omniEngine({...mediaResources(await configuredMedia(),()=>pool.close()),text:(q,o)=>engine.prompt(q,o),coding:(q,o)=>generateVisible(run,selectCodingModel(models,active),q,o)});
rl.on('SIGINT',()=>controller?controller.abort():rl.close());
console.log('HitBoy EvoAI v'+VERSION+' | Combined Engine | /help /think /fast /status /new /exit');
try{while(true){let q;try{q=await rl.question('You > ');}catch{break;}if(q==='/exit')break;if(!q.trim())continue;
 if(q==="/compatibility"){console.table(compatibilityRows(JSON.parse(await readFile(new URL("./catalog.json",import.meta.url))),models,await readMediaConfig()));continue;}
 if(q==="/areas"||q.startsWith("/areas ")){const area=q.split(/\s+/)[1];if(area&&!Object.hasOwn(areas,area))console.log("Areas: "+Object.keys(areas).join(", "));else console.table(capabilityRows(area));continue;}
 if(q.startsWith("/bench ")){controller=new AbortController();try{const cases=JSON.parse(await readFile(q.slice(7).trim(),"utf8"));const report=await benchmark((p,o)=>engine.prompt(p,o),cases,{signal:controller.signal,maxTokens:cfg.maxTokens});report.version=VERSION;report.mode=mode;report.active=active.id;report.thinking=thinking;await writeFile("benchmark-"+Date.now()+".json",JSON.stringify(report,null,2),{flag:"wx"});console.log({accuracy:report.accuracy,cases:report.cases,errors:report.errors,peakProcessRssBytes:report.peakProcessRssBytes});}catch(e){console.error(e.message);}finally{controller=undefined;}continue;}
 if(q==='/research'||q.startsWith('/research ')){controller=new AbortController();try{await pool.close();await acquireExperts(q.slice(9).trim(),{signal:controller.signal});}catch(e){console.error(e.message);}finally{controller=undefined;}continue;}
 if(q==='/omni'){console.table(omni.status());console.table(await mediaPreflight(await readMediaConfig(),cfg.device));continue;}
 const inferred=inferRequest(q);if(inferred){console.log('Routing to '+inferred.area+' backend; preparing assets if needed...');q='/'+inferred.area+' '+inferred.prompt;}
 if(q.startsWith('/code ')){controller=new AbortController();try{const answer=await omni.run('coding',q.slice(6),{signal:controller.signal,maxTokens:cfg.maxTokens});console.log(answer);chat.record(q,answer);}catch(e){console.error(e.message);}finally{controller=undefined;}continue;}
 if(/^\/(image|video|vision|speech|music|transcribe)(\s|$)/.test(q)){controller=new AbortController();try{const result=await omni.run(q.split(/\s+/)[0].slice(1),q.split(/\s+/).slice(1).join(' '),{signal:controller.signal,device:cfg.device});console.log('Media output: '+result);}catch(e){console.error('Media request failed (not sent to text model): '+e.message);}finally{controller=undefined;}continue;}
 if(q==='/use'){console.table(models.map(m=>({id:m.id,parametersB:m.parametersB||'unknown',tasks:m.tasks.join(', ')})));continue;}
 if(q.startsWith('/use ')){try{active=chooseModel(models,q.slice(5).trim());mode='core';console.log('Selected '+active.id);}catch(e){console.error(e.message);}continue;}
 if(q==='/models'){const catalog=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url)));console.table(inventory(catalog,models));continue;}
 if(q.startsWith('/mode ')){const next=q.slice(6).trim();if(['auto','core','ensemble'].includes(next)){mode=next;console.log('Mode: '+mode);}else console.log('Use /mode auto, core or ensemble');continue;}
 if(q.startsWith("/mosaic ")){try{const r=await mosaicRun(q.slice(8).trim());console.log({evaluation:r.evaluation,loss:r.loss,selected:r.selected,executedParameters:r.executedParameters,status:r.status});}catch(e){console.error(e.message);}continue;}
 if(q==='/status'){console.log({mode,thinking,active:active.id,architecture:'sequential ensemble',device:cfg.device,backend:llamaBackend,preparedLanguageModels:language.prepared(),models:models.map(m=>m.id),separateModelInventoryParametersB:models.reduce((n,m)=>n+m.parametersB,0),integratedExternalParameters:0,fusedWeights:false});continue;}
 if(q==='/think'||q==='/fast'){thinking=q==='/think';continue;}if(q==='/help'){console.log('/help /think /fast /status /new /exit');continue;}if(q==='/reset'||q==='/new'){chat.reset();console.log('Conversation cleared.');continue;}
 const identity=identityAnswer(q);if(identity){console.log(identity);chat.record(q,identity);continue;}
 if(/^(like which|which models|what model are you|what models do you use)[?.!]*$/i.test(q.trim())){const answer=describeModels(models);console.log(answer);chat.record(q,answer);continue;}
 controller=new AbortController();try{if(q.startsWith('/agent ')){await agentTurn(engine,q.slice(7),rl,controller.signal);}else{await chat.prompt(q,{signal:controller.signal,maxTokens:thinking?Math.max(768,cfg.maxTokens):cfg.maxTokens,temperature:0.6,onTextChunk:c=>process.stdout.write(c)});console.log();}}catch(e){console.error(e.message);}finally{controller=undefined;}
}}finally{try{await pool.close();}finally{rl.close();}}
