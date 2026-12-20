import {autoWanVideo} from "./auto-wan.js";
import {captionLocalImage} from './local-caption-image.js';
import {localTranslate} from './local-translate.js';
import {localSimilarity} from './local-similarity.js';
import {labelLocalAudio} from './local-label-audio.js';
import {generateDepthRelief} from './local-depth-relief.js';
import {labelLocalImage} from './local-label-image.js';
import {findTesseract,localOcr} from './local-ocr.js';
import {comfyWorkflow} from './comfy-workflow.js';
import {autoTranscribe} from './auto-transcribe.js';
import {autoMusic} from './auto-music.js';
import {neuralSpeech} from './neural-speech.js';
import {wanConfigured,wanVideo} from './local-wan.js';
import {animatedPreview} from './auto-video.js';
import {imageFallback} from "./image-fallback.js";
import {installEngine,enginePreferences,detectGraphics} from './auto-engine.js';
import {prepareAutoImage} from './auto-image-assets.js';
import {dirname} from 'node:path';
import {discoverMedia} from './auto-media.js';
import {prepareAssets} from './media-prepare.js';
import {mediaPreflight} from './media-preflight.js';
import {nativeVideo} from "./native-video.js";
import {nativeImage} from "./native-image.js";
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const areas=['image','video','vision','speech','music','3d'];
export function mediaBackends(config={},launch=spawn){const out={};for(const area of areas){const c=config[area];if(!c)continue;if(c.protocol==='comfyui'){out[area]=comfyWorkflow(area,c);continue;}if(area==='3d')throw Error('3D requires a ComfyUI workflow');if(area==="video"&&c.protocol==="native-mp4"){out[area]=nativeVideo(c);continue;}if(area==="image"&&c.protocol==="native-png"){out[area]=nativeImage(c);continue;}if(typeof c.executable!=='string'||!c.executable.trim()||!Array.isArray(c.args)||!c.args.every(a=>typeof a==='string'))throw Error('Invalid media configuration: '+area);out[area]=(prompt,options={})=>new Promise((resolve,reject)=>{if(options.signal?.aborted)return reject(Error('Cancelled'));const child=launch(c.executable,c.args,{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe'],signal:options.signal,timeout:600000});let stdout='',stderr='';child.on('error',reject);child.stdin.on('error',reject);child.stdout.on('data',b=>{stdout+=b;if(stdout.length>1048576){child.kill();reject(Error('Backend output limit'));}});child.stderr.on('data',b=>{stderr=(stderr+b).slice(-4096);});child.on('close',code=>{if(code!==0)return reject(Error('Media backend failed: '+stderr));try{const r=JSON.parse(stdout);if(!r||typeof r!=='object'||typeof r.result!=='string'||!r.result.trim())throw Error('Missing result');resolve(r.result);}catch(e){reject(Error('Invalid backend response: '+e.message));}});child.stdin.end(JSON.stringify({area,prompt,device:options.device??'auto'})+'\n');});}return out;}
export async function readMediaConfig(){let raw;try{raw=await readFile('media-backends.json','utf8');}catch(e){if(e.code==='ENOENT')return discoverMedia({});throw e;}return discoverMedia(JSON.parse(raw));}

export async function readAssetPlan(){try{return JSON.parse(await readFile('media-assets.json','utf8'));}catch(e){if(e.code==='ENOENT')return {};throw e;}}
export function requestMedia(config,backends,{readPlan=readAssetPlan,prepare=prepareAssets,preflight=mediaPreflight,autoPrepare=prepareAutoImage}={}){
 return Object.fromEntries(Object.entries(backends).map(([area,run])=>[area,async(prompt,options={})=>{
  options.signal?.throwIfAborted();
  const c=config[area];if(c.protocol==='comfyui')return run(prompt,options);const device=options.device??'auto';
  // Check executable and profile before spending bandwidth on weights.
  const [initial]=await preflight({[area]:{...c,assets:[]}},device);
  if(initial.missing)throw Error('Missing media prerequisites: '+initial.missing);
  if(c.autoImage){const [check]=await preflight({[area]:c},device);if(check.missing)await autoPrepare({root:dirname(c.assets[0]),signal:options.signal,onProgress:options.onProgress??console.log});}
  const plan=await readPlan();
  if(Object.hasOwn(plan,area))await prepare(plan[area],{signal:options.signal,onProgress:options.onProgress??console.log});
  options.signal?.throwIfAborted();
  const [row]=await preflight({[area]:c},device);
  if(row.missing)throw Error('Missing media prerequisites: '+row.missing);
  return run(prompt,options);
 }]));
}
export async function configuredMedia({readConfig=readMediaConfig,platform=process.platform,arch=process.arch,detect=detectGraphics,install=installEngine,prepareImage=prepareAutoImage,generate=nativeImage,detectOcr=findTesseract,env=process.env,generateVideo=wanVideo,autoVideo=autoWanVideo}={}){const config=await readConfig();const backends=requestMedia(config,mediaBackends(config));if((!backends.image||config.image?.discovered)&&platform==='win32'&&arch==='x64')backends.image=async(prompt,options={})=>{const preferences=enginePreferences(options.device,await detect());const {imageProfile}=await import('./image-setup.js');return imageFallback(prompt,{...options,onProgress:console.log},{preferences,install,prepare:async o=>{await prepareImage(o);return 'models/image/v1-5-pruned-emaonly.safetensors';},profile:imageProfile,generate,onFailure:(kind,e)=>console.warn('Image backend '+kind+' failed: '+e.message)});};if(!backends.video&&wanConfigured(env))backends.video=(prompt,options)=>generateVideo(prompt,options,{env});else if(!backends.video&&env.EVOAI_AUTO_INSTALL!=='0')backends.video=(prompt,options)=>autoVideo(prompt,options,{env,platform,arch,generate:generateVideo});const tesseract=await detectOcr({platform});if(tesseract)backends.ocr=localOcr(tesseract);if(!backends.speech)backends.speech=neuralSpeech;if(backends.image)backends.preview=animatedPreview(backends.image);if(!backends.music)backends.music=autoMusic;if(!backends.transcribe)backends.transcribe=autoTranscribe;backends['image-labels']=labelLocalImage;backends['image-caption']=captionLocalImage;backends['depth-relief']=generateDepthRelief;backends['audio-labels']=labelLocalAudio;backends.similarity=localSimilarity;backends.translate=localTranslate;return backends;}
