import {stat,readdir} from 'node:fs/promises';
import {resolve,delimiter} from 'node:path';
import {IMAGE_FILE} from './auto-image-assets.js';
import {imageProfile} from './image-setup.js';
const exists=async p=>{try{const s=await stat(p);return s.isFile()&&s.size>0;}catch{return false;}};
// Discover only conventional, explicitly named local assets; never execute downloaded code.
export async function discoverMedia(config,{root=process.cwd(),path=process.env.PATH??'',platform=process.platform}={}){
 if(config.image)return config;
 const name=platform==='win32'?'sd-cli.exe':'sd-cli';
 const dirs=[resolve(root,'tools'),resolve(root,'tools','stable-diffusion'),...path.split(delimiter).filter(Boolean)];
 let exe;for(const dir of dirs){const p=resolve(dir,name);if(await exists(p)){exe=p;break;}}
 if(!exe)return config;
 const folder=resolve(root,'models','image');let files;try{files=await readdir(folder);}catch(e){if(e.code==='ENOENT')files=[];else throw e;}
 // Only known single-file SD 1.5 checkpoints; arbitrary diffusion components are not interchangeable.
 for(const name of ['v1-5-pruned-emaonly.safetensors','sd-v1-5.safetensors'])if(files.includes(name)&&await exists(resolve(folder,name)))return {...config,image:{...await imageProfile(exe,resolve(folder,name)),discovered:true}};
 const weights=resolve(folder,IMAGE_FILE);
 return {...config,image:{protocol:'native-png',executable:exe,profiles:{auto:['-m',weights,'-p','{prompt}','-o','{output}','-W','512','-H','512','--steps','20']},assets:[weights],autoImage:true,discovered:true}};
}
export function inferRequest(q){
 const text=q.trim().replace(/^(?:please\s+|(?:can|could|would) you\s+)+/i,'');
 const m=text.match(/^(generate|create|make|draw|render|paint|illustrate)\s+(?:me\s+)?(.+)$/i);
 if(!m)return null;
 const subject=m[2].replace(/^(?:an?\s+|the\s+)/i,'');
 if(/^(?:image|video|music|3-?d model|mesh) (?:generator|generation (?:code|script|app)|editor|player)\b/i.test(subject))return null;
 const model=subject.match(/^(?:3-?d(?: model| mesh)?|mesh)\b(?:\s+(?:of|showing)\s+)?(.*)$/i);
 if(model)return {area:'3d',prompt:model[1].trim()};
 const explicit=subject.match(/^(image|picture|illustration|photo|artwork|video|animation|music|song|audio|speech|voice)\b\s*(?:of\s+|showing\s+)?(.*)$/i);
 if(explicit)return {area:/video|animation/i.test(explicit[1])?'video':/music|song/i.test(explicit[1])?'music':/audio|speech|voice/i.test(explicit[1])?'speech':'image',prompt:explicit[2]};
 if(/^(?:code|program|script|website|app|function|text|story|description|list|plan|essay|prompt|image generator|video generator)\b/i.test(subject))return null;
 if(/^(?:draw|paint|illustrate|render)$/i.test(m[1])||/^(?:anime\b|portrait\b|character\b|wallpaper\b|logo\b|digital art\b)/i.test(subject))return {area:'image',prompt:m[2]};
 return null;
}
