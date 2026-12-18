import {architecture} from './architecture.js';
import {readFile,writeFile,statfs,mkdir} from 'node:fs/promises';
import {candidates} from './research.js';
import {inspect,extract,select} from './fusion.js';
import {join} from 'node:path';
const MiB=2**20;
export function samplePlan(models){return models.map(m=>({repo:m.repo,category:m.category,revision:m.revision,license:m.license,sample:candidates(m)[0]??null}));}
export async function prepare(){
 const models=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url)));
 const plan=samplePlan(models);await mkdir('research',{recursive:true});
 const results=[];
 await writeFile('research/architecture.json',JSON.stringify(architecture(models),null,2));
 // Research weights are deliberately not loaded into the chat model.
 for(const m of plan){const r={...m,status:'metadata-only'};results.push(r);}
 await writeFile('research/plan.json',JSON.stringify(results,null,2));
 console.log(`Prepared ${results.length} source architectures. Research weights are not fused.`);
 // Opt-in bounded samples, never download unusable weights by default.
 if(process.env.NAVURYX_RESEARCH!=='1')return;
 let remaining=256*MiB;
 for(const r of results){if(!r.sample||!r.revision||r.license!=='apache-2.0')continue;
 const g=r.sample;const dir=join('research',r.repo.replaceAll('/','_'));
 try{await readFile(join(dir,'manifest.json'));r.status='cached';continue;}catch{}
 try{const disk=await statfs('.');if(disk.bavail*disk.bsize<10*2**30)throw Error('Disk reserve reached');
 const info=await inspect(`https://huggingface.co/${r.repo}/resolve/${r.revision}/${g.shard}`);
 const ts=select(info,g.layer,g.expert);const bytes=ts.reduce((a,t)=>a+t.bytes,0);
 if(bytes>remaining||!bytes)throw Error('Sample budget exceeded');
 remaining-=bytes;await extract(info,g.layer,g.expert,dir,bytes);r.status='sample downloaded';
 }catch(e){r.status='skipped: '+e.message;}finally{await writeFile('research/plan.json',JSON.stringify(results,null,2));}
 }
}
