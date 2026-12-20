import {autoProfiles,createLocalAssetVerifier} from './auto-language.js';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,open,link,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function installPinned(p,{root=resolve('models'),fetcher=fetch,signal,onProgress=()=>{}}={}){
 if(!/^[\w.-]+\.(?:gguf|safetensors)$/.test(p.filename)||!/^[\w.-]+\/[\w.-]+$/.test(p.repo)||!/^[a-f0-9]{40}$/.test(p.revision)||!Number.isSafeInteger(p.bytes)||p.bytes<1||!(/^[a-f0-9]{64}$/).test(p.sha256))throw Error('Invalid pinned model profile');
 await mkdir(root,{recursive:true});const destination=resolve(root,p.filename);const verify=createLocalAssetVerifier({root,env:{}});
 try{await verify(p,signal);return {path:destination,state:'already verified'};}catch(e){if(e.code!=='ENOENT')throw Error('Existing model is not the pinned asset; move it aside first.');}
 const remote=p.remotePath??p.filename;
 if(remote.split('/').some(x=>!x||x==='.'||x==='..'||!/^[\w.-]+$/.test(x))||remote.split('/').at(-1)!==p.filename)throw Error('Invalid pinned model URL path');
 const dir=await mkdtemp(join(root,'.download-'));const temp=join(dir,p.filename);
 try{
  const url=`https://huggingface.co/${p.repo}/resolve/${p.revision}/${remote}`;
  const response=await fetcher(url,{signal:AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(3600000)])});
  if(!response.ok||!response.body)throw Error('Model download failed: HTTP '+response.status);
  const h=await open(temp,'wx');const hash=createHash('sha256');let bytes=0;
  try{for await(const chunk of response.body){signal?.throwIfAborted();bytes+=chunk.length;if(bytes>p.bytes)throw Error('Model download exceeds pinned size');hash.update(chunk);await h.writeFile(chunk);onProgress(bytes,p.bytes);}}finally{await h.close();}
  if(bytes!==p.bytes||hash.digest('hex')!==p.sha256)throw Error('Model download size or SHA-256 mismatch');
  signal?.throwIfAborted();await link(temp,destination);await verify(p,signal);return {path:destination,state:'downloaded and verified'};
 }finally{await rm(dir,{recursive:true,force:true});}
}
async function main(){const args=process.argv.slice(2);if(!args.length||args.includes('--help')){console.log('npm run models:install -- <text|coding|all> --accept-download\nReview the upstream model licenses in README.md before accepting.');return;}
 const [role,...rest]=args;if(!['text','coding','all'].includes(role)||rest.length!==1||rest[0]!=='--accept-download')throw Error('Choose text, coding or all and explicitly accept the download with --accept-download');
 const selected=role==='all'?autoProfiles:[autoProfiles.find(p=>p.roles.includes(role))];const controller=new AbortController();const cancel=()=>controller.abort();process.once('SIGINT',cancel);try{for(const p of selected){console.log(p.id,`${Math.round(p.bytes/1e6)} MB`);console.log(await installPinned(p,{signal:controller.signal}));}}finally{process.removeListener('SIGINT',cancel);}}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
