import {readdir,lstat,writeFile,rename,mkdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {loadExpert} from './expert-loader.js';
import {openExpertSnapshot} from './quantized-expert.js';
export async function scanBank(root='research/selective',{maxBytes=128*2**20}={}){
 const entries=[];let dirs;try{dirs=await readdir(root,{withFileTypes:true});}catch(e){if(e.code==='ENOENT')dirs=[];else throw e;}
 for(const d of dirs.sort((a,b)=>a.name.localeCompare(b.name))){if(!d.isDirectory()||d.name.startsWith('stage-')||d.name.endsWith('.partial'))continue;
 const path=join(root,d.name),r={id:d.name,status:'invalid',parameters:0,originalBytes:0,snapshotBytes:0};entries.push(r);
 try{for(const f of await readdir(path,{withFileTypes:true})){if(f.isFile())r.originalBytes+=(await lstat(join(path,f.name))).size;}
 const e=await loadExpert(path,{maxBytes});r.parameters=e.parameters;r.status='bf16 verified';
 try{const qdir=join(path,'quantized');if(!(await lstat(qdir)).isDirectory())throw Error('Invalid snapshot directory');for(const f of await readdir(qdir,{withFileTypes:true})){if(f.isFile())r.snapshotBytes+=(await lstat(join(qdir,f.name))).size;}const q=await openExpertSnapshot(qdir,{maxBytes});if(q.width!==e.width||q.inner!==e.inner)throw Error('Snapshot dimensions differ');r.status='snapshot readable';}catch(e){r.snapshotError=e.message;}
 }catch(e){r.error=e.message;}
 }
 return {version:1,entries,verifiedExpertParameters:entries.reduce((s,r)=>s+r.parameters,0),accountedBytes:entries.reduce((s,r)=>s+r.originalBytes+r.snapshotBytes,0),integratedLanguageParameters:0};
}
export async function writeBank(root='research/selective',output='research/weight-bank.json'){
 const report=await scanBank(root);await mkdir(join(output,'..'),{recursive:true});const tmp=output+'.'+randomUUID()+'.partial';try{await writeFile(tmp,JSON.stringify(report,null,2),{flag:'wx'});await rename(tmp,output);}finally{await rm(tmp,{force:true});}return report;
}
