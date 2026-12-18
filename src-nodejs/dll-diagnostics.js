import {dirname,join,win32} from 'node:path';
import {existsSync} from 'node:fs';
import {peImports} from './pe-imports.js';
import {runtimeEnvironment} from './windows-runtime-path.js';
export async function missingDlls(exe,{env=runtimeEnvironment(),exists=existsSync,imports=peImports,path=win32}={}){
 const get=k=>Object.entries(env).find(([name])=>name.toLowerCase()===k.toLowerCase())?.[1]??'';
 const windows=get('SystemRoot')||get('windir');
 const dirs=[path.dirname(exe),...(windows?[path.join(windows,'System32'),windows]:[]),...get('PATH').split(';').map(x=>x.trim().replace(/^"|"$/g,'')).filter(Boolean)];
 const missing=new Set(),seen=new Set(),queue=[exe];
 while(queue.length&&seen.size<128){const file=queue.shift();if(seen.has(file.toLowerCase()))continue;seen.add(file.toLowerCase());let names;try{names=await imports(file);}catch{continue;}
 for(const name of names){if(!/^[a-z0-9_.-]+\.dll$/i.test(name)||/^(api-ms-|ext-ms-)/i.test(name))continue;const found=dirs.map(d=>path.join(d,name)).find(exists);if(!found)missing.add(name.toLowerCase());else if(path.dirname(found).toLowerCase()===path.dirname(exe).toLowerCase())queue.push(found);}}
 return [...missing].sort();
}
