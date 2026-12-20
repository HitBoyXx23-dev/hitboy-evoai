import {spawn} from 'node:child_process';
import {access} from 'node:fs/promises';
// Keep the dependency installer out of the media startup path.
export function languageDependency({load=()=>import('node-llama-cpp'),present=async()=>{try{await access(new URL('../node_modules/node-llama-cpp/package.json',import.meta.url));return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}},install=installLanguage}={}){
 let pending;
 return async()=>{
  if(!pending)pending=(async()=>{if(!await present())await install();return load();})().catch(e=>{pending=undefined;throw e;});
  return pending;
 };
}
function installLanguage(){
 if(process.env.EVOAI_AUTO_INSTALL==='0')throw Error('Automatic installation disabled; run npm ci manually');
 console.log('Installing language runtime dependencies (first text request)...');
 const win=process.platform==='win32';
 return new Promise((resolve,reject)=>{const child=spawn(win?'cmd.exe':'npm',win?['/d','/c','npm ci --no-fund']:['ci','--no-fund'],{cwd:new URL('../',import.meta.url),shell:false,stdio:'inherit',windowsHide:true});child.once('error',reject);child.once('close',code=>code===0?resolve():reject(Error('Language runtime installation failed: '+code)));});
}
