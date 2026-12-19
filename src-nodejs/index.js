import {pinnedTextReadiness,smolLm2Profile,verifySmolLm2} from './pinned-smollm2.js';
import {speakMatchaLjs} from './local-matcha-ljs.js';
import {speakVitsLjs} from './local-vits-ljs.js';
import {pinnedKokoroSpeech} from './local-kokoro.js';
import {generateLocalShape,generateImageShape} from './local-shape.js';
import {speakPiper} from './local-piper.js';
import {generateSdxs} from './local-sdxs.js';
import {askLocalImage} from './local-vqa.js';
import {parseSimilarityRequest} from './local-similarity.js';
import {parseDepthReliefRequest} from './local-depth-relief.js';
import {parseLabelImageRequest} from './local-label-image.js';
import {compatibilityRows} from "./compatibility.js";
import {main as acquireExperts} from './selective.js';
import {benchmark} from "./benchmark.js";
import {writeFile} from "node:fs/promises";
import {parse3DRequest} from './comfy-input.js';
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
const registrations=await localModels();
if(registrations.some(m=>m.id===smolLm2Profile.id))throw Error('The local-smollm2-360m ID is reserved for the pinned profile; set EVOAI_SMOLLM2_GGUF instead.');
const models=[...baseModels,smolLm2Profile,...registrations,...await discoverModels()];
let smolLm2Generated=false;
const smolReadiness=()=>pinnedTextReadiness({verified:language.prepared().includes(smolLm2Profile.id),generated:smolLm2Generated});
let llamaBackend='not loaded';
const getLanguageAPI=languageDependency();
const language=lazyLanguage({models,find:m=>m===smolLm2Profile?verifySmolLm2():findLocal(m),onPrepare:m=>console.log('Preparing language weights: '+m.id),download:async m=>{if(m===smolLm2Profile)throw Error('Pinned SmolLM2 cannot be downloaded automatically.');const {resolveModelFile}=await getLanguageAPI();await mkdir('models',{recursive:true});return resolveModelFile(m.uri,'models');},createRuntime:async()=>{const api=await getLanguageAPI();const llama=await api.getLlama({logLevel:'error',...(cfg.device==='cpu'?{gpu:false}:{})});llamaBackend=llama.gpu;return {llama,LlamaChatSession:api.LlamaChatSession,ChatMLChatWrapper:api.ChatMLChatWrapper};}});
const rl=createInterface({input:process.stdin,output:process.stdout});
let controller,thinking=false;
const pool=runtimePool(async id=>{const path=await language.pathFor(id);const {llama}=await language.getRuntime();return loadWithFallback(llama,path,cfg,memoryPlan(),()=>{});});
async function run(model,prompt,options){
 if(options.signal?.aborted)throw Error('Cancelled');
 const result=await pool.acquire(model.id);
 const {LlamaChatSession,ChatMLChatWrapper}=await language.getRuntime();
 options.signal?.throwIfAborted();
 try{
  const sequence=result.context.getSequence();
  try{
   const pinned=model===smolLm2Profile;
   const systemPrompt=pinned?'You are a helpful assistant. Answer directly and concisely.':SYSTEM_PROMPT;
   const session=new LlamaChatSession({contextSequence:sequence,systemPrompt,...(pinned?{chatWrapper:new ChatMLChatWrapper()}: {})});
   try{const input=model.id.startsWith('core-')&&!thinking?prompt+'\n/no_think':prompt;
    const budget=fitPrompt(input,systemPrompt,result.contextSize,options.maxTokens??512,text=>result.loaded.tokenize(text).length);
    const reply=await session.prompt(input,{...options,maxTokens:budget,stopOnAbortSignal:true,...(pinned?{temperature:0}:{})});
    if(pinned&&reply?.trim()&&!options.signal?.aborted)smolLm2Generated=true;
    return reply;}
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
 if(q==='/model-options'||q.startsWith('/model-options ')){const catalog=JSON.parse(await readFile(new URL('./model-options.json',import.meta.url)));const area=q.split(/\s+/)[1];if(area)console.table(catalog[area]??[]);else console.table(Object.entries(catalog).map(([area,rows])=>({area,candidates:rows.length})));continue;}
 if(q==='/omni'){console.table(omni.status());console.table(await mediaPreflight(await readMediaConfig(),cfg.device));continue;}
 if(/^\/3d(\s|$)/.test(q)){controller=new AbortController();try{const {model,input}=parse3DRequest(q.trim().split(/\s+/).slice(1));const result=await omni.run('3d',input,{model,signal:controller.signal,device:cfg.device});console.log('3D output: '+result);}catch(e){console.error('3D request failed: '+e.message);}finally{controller=undefined;}continue;}
 const inferred=inferRequest(q);if(inferred){console.log('Routing to '+inferred.area+' backend; preparing assets if needed...');q='/'+inferred.area+' '+inferred.prompt;}
 if(q.startsWith('/code ')){controller=new AbortController();try{const answer=await omni.run('coding',q.slice(6),{signal:controller.signal,maxTokens:cfg.maxTokens});console.log(answer);chat.record(q,answer);}catch(e){console.error(e.message);}finally{controller=undefined;}continue;}
 if(/^\/depth-relief(\s|$)/.test(q)){controller=new AbortController();try{const {model,input,solid}=parseDepthReliefRequest(q.slice(13));const path=await omni.run('depth-relief',input,{model,solid,signal:controller.signal});console.log('Depth relief GLB: '+path);}catch(e){console.error('Depth relief failed: '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/translate(\s|$)/.test(q)){controller=new AbortController();try{const text=await omni.run('translate',q.slice(10).trim(),{signal:controller.signal});console.log('Local translation: '+text);}catch(e){console.error('Translation failed: '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/similarity(\s|$)/.test(q)){controller=new AbortController();try{const {model,input}=parseSimilarityRequest(q.slice(11));const rows=await omni.run('similarity',input,{model,signal:controller.signal});console.log('Local semantic ranking: '+JSON.stringify(rows));}catch(e){console.error('Similarity failed: '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/label-audio(\s|$)/.test(q)){controller=new AbortController();try{const labels=await omni.run('audio-labels',q.slice(12).trim(),{signal:controller.signal});console.log('Audio labels (local classifier): '+labels.map(x=>x.label+' ('+(100*x.score).toFixed(1)+'%)').join('; '));}catch(e){console.error('Audio labeling failed: '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/shape-image(\s|$)/.test(q)){controller=new AbortController();try{const result=await generateImageShape(q.slice(12),{signal:controller.signal});console.log('Local Shap-E image mesh: '+result.output+' ('+result.vertices+' vertices, '+result.triangles+' triangles)');}catch(e){console.error('Local Shap-E image failed (no fallback): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/shape-local(\s|$)/.test(q)){controller=new AbortController();try{const result=await generateLocalShape(q.slice(12),{signal:controller.signal});console.log('Local Shap-E mesh: '+result.output+' ('+result.vertices+' vertices, '+result.triangles+' triangles)');}catch(e){console.error('Local Shap-E failed (no fallback): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/speak-local(\s|$)/.test(q)){controller=new AbortController();try{const output=await speakPiper(q.slice(12),{signal:controller.signal});console.log('Local Piper audio: '+output);}catch(e){console.error('Local Piper speech failed (no fallback): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/draw-local(\s|$)/.test(q)){controller=new AbortController();try{const output=await generateSdxs(q.slice(11),{signal:controller.signal});console.log('Local SDXS image: '+output);}catch(e){console.error('Local image generation failed (no fallback): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/ask-image(\s|$)/.test(q)){controller=new AbortController();try{const answer=await askLocalImage(q.slice(10),{signal:controller.signal});console.log('Local image answer: '+answer);}catch(e){console.error('Image question failed (not sent to text model): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/caption-image(\s|$)/.test(q)){controller=new AbortController();try{const text=await omni.run('image-caption',q.slice(14).trim(),{signal:controller.signal});console.log('Local image caption: '+text);}catch(e){console.error('Caption failed: '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/label-image(\s|$)/.test(q)){controller=new AbortController();try{const {input,model}=parseLabelImageRequest(q.slice(12));const labels=await omni.run('image-labels',input,{model,signal:controller.signal});console.log('Image labels (local classifier): '+labels.map(x=>x.label+' ('+(100*x.score).toFixed(1)+'%)').join('; '));}catch(e){console.error('Image labeling failed: '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/ocr(\s|$)/.test(q)){controller=new AbortController();try{if(!omni.status().some(x=>x.area==='ocr'&&x.status.startsWith('configured')))throw Error('Local OCR needs Tesseract with English language data on PATH');const result=await omni.run('ocr',q.slice(4).trim(),{signal:controller.signal});console.log('OCR text: '+result);}catch(e){console.error('OCR failed: '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/speech\s+--model\s+matcha-ljs(?:\s|$)/.test(q)){controller=new AbortController();try{const file=await speakMatchaLjs(q.replace(/^\/speech\s+--model\s+matcha-ljs\s*/,''),{signal:controller.signal});console.log('Local Matcha LJSpeech: '+file);}catch(e){console.error('Matcha LJSpeech failed (no fallback): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/speech\s+--model\s+vits-ljs(?:\s|$)/.test(q)){controller=new AbortController();try{const file=await speakVitsLjs(q.replace(/^\/speech\s+--model\s+vits-ljs\s*/,''),{signal:controller.signal});console.log('Local VITS LJSpeech: '+file);}catch(e){console.error('VITS LJSpeech failed (no fallback): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/speech\s+--model\s+kokoro(?:\s|$)/.test(q)){controller=new AbortController();try{const file=await pinnedKokoroSpeech(q.replace(/^\/speech\s+--model\s+kokoro\s*/,''),{signal:controller.signal});console.log('Local Kokoro speech: '+file);}catch(e){console.error('Kokoro speech failed (no fallback): '+e.message);}finally{controller=undefined;}continue;}
 if(/^\/(image|video|vision|speech|music|transcribe|preview)(\s|$)/.test(q)){controller=new AbortController();try{const result=await omni.run(q.split(/\s+/)[0].slice(1),q.split(/\s+/).slice(1).join(' '),{signal:controller.signal,device:cfg.device});console.log('Media output: '+result);}catch(e){console.error('Media request failed (not sent to text model): '+e.message);}finally{controller=undefined;}continue;}
 if(q==='/use'){console.table(models.map(m=>({id:m.id,parametersB:m.parametersB||'unknown',tasks:m.tasks.join(', '),...(m===smolLm2Profile?{state:smolReadiness().state}:{})})));continue;}
 if(q.startsWith('/use ')){try{active=chooseModel(models,q.slice(5).trim());mode='core';console.log('Selected '+active.id);}catch(e){console.error(e.message);}continue;}
 if(q==='/models'){const catalog=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url)));console.table(inventory(catalog,models));continue;}
 if(q.startsWith('/mode ')){const next=q.slice(6).trim();if(['auto','core','ensemble'].includes(next)){mode=next;console.log('Mode: '+mode);}else console.log('Use /mode auto, core or ensemble');continue;}
 if(q.startsWith("/mosaic ")){try{const r=await mosaicRun(q.slice(8).trim());console.log({evaluation:r.evaluation,loss:r.loss,selected:r.selected,executedParameters:r.executedParameters,status:r.status});}catch(e){console.error(e.message);}continue;}
 if(q==='/status'){console.log({mode,thinking,active:active.id,architecture:mode==='core'?'single model':'sequential ensemble',device:cfg.device,backend:llamaBackend,preparedLanguageModels:language.prepared(),pinnedTextModel:smolReadiness(),models:models.map(m=>m.id),separateModelInventoryParametersB:models.reduce((n,m)=>n+m.parametersB,0),integratedExternalParameters:0,fusedWeights:false});continue;}
 if(q==='/think'||q==='/fast'){thinking=q==='/think';continue;}if(q==='/help'){console.log('/help /think /fast /status /new /exit /video <prompt> /speech --model kokoro|vits-ljs|matcha-ljs <text> /3d [--model ID] <input> /ocr <image.png|image.jpg> /label-image [--model vit|mobilenet] <image> /caption-image <image> /ask-image [--model smolvlm|smolvlm2] <image> <question> /draw-local [--model dreamshaper|sdxs-09|segmind-tiny-sd] <prompt> /speak-local <text> /shape-local <text> /shape-image <local PNG/JPEG> /depth-relief [--model v1|v2] [--solid] <image> /label-audio <audio.wav> /similarity [--model minilm|multilingual] [query,candidate,...] /translate en-es|es-en|en-fr <text> /transcribe [--model tiny-en|tiny|base-en|small-en|distil-small-en|distil-medium-en|distil-large-v3] [--language en] <wav>');continue;}if(q==='/reset'||q==='/new'){chat.reset();console.log('Conversation cleared.');continue;}
 const identity=identityAnswer(q);if(identity){console.log(identity);chat.record(q,identity);continue;}
 if(/^(like which|which models|what model are you|what models do you use)[?.!]*$/i.test(q.trim())){const answer=describeModels(models);console.log(answer);chat.record(q,answer);continue;}
 controller=new AbortController();try{if(q.startsWith('/agent ')){await agentTurn(engine,q.slice(7),rl,controller.signal);}else{await chat.prompt(q,{signal:controller.signal,maxTokens:thinking?Math.max(768,cfg.maxTokens):cfg.maxTokens,temperature:0.6,onTextChunk:c=>process.stdout.write(c)});console.log();}}catch(e){console.error(e.message);}finally{controller=undefined;}
}}finally{try{await pool.close();}finally{rl.close();}}
