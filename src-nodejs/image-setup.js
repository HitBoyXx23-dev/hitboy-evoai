import {stat,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {nativeImage} from './native-image.js';
export async function imageProfile(executable,weights){
 if(!executable||!weights)throw Error('Provide executable and model paths');
 const assets=[resolve(weights)],exe=resolve(executable);
 for(const p of [exe,...assets]){const s=await stat(p);if(!s.isFile()||!s.size)throw Error('Not a nonempty file: '+p);}
 const args=['-m',assets[0],'-p','{prompt}','-o','{output}','-W','512','-H','512','--steps','20'];
 return {protocol:'native-png',executable:exe,profiles:{auto:args},assets};
}
export async function configureImage(executable,weights,{file='media-backends.json'}={}){
 const image=await imageProfile(executable,weights);let config={};
 try{config=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(!config||typeof config!=='object'||Array.isArray(config))throw Error('Invalid backend configuration');
 if(Object.hasOwn(config,'image'))throw Error('Image already configured; edit or remove its entry first');
 await writeFile(file,JSON.stringify({...config,image},null,2)+'\n',{flag:'w'});return image;
}
export async function smokeImage(config,prompt='A red apple on a wooden table',options={}){return nativeImage(config,options)(prompt,{device:'auto'});}
