import {delimiter,join} from 'node:path';
import {existsSync} from 'node:fs';
export function runtimeEnvironment(env=process.env,{platform=process.platform,exists=existsSync}={}){
 if(platform!=='win32')return env;
 const key=Object.keys(env).find(k=>k.toLowerCase()==='path')??'Path';
 const roots=Object.entries(env).filter(([k,v])=>/^CUDA_PATH(?:_V\d+_\d+)?$/i.test(k)&&typeof v==='string'&&v).map(([,v])=>v);
 const dirs=roots.flatMap(r=>[join(r,'bin'),join(r,'bin','x64')]).filter(exists);
 return {...env,[key]:[env[key]??'',...new Set(dirs)].filter(Boolean).join(';')};
}
