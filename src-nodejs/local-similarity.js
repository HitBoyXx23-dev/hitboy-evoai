import {resolve} from 'node:path';
import {runtime} from './auto-music.js';

export const semanticProfile=Object.freeze({
 repo:'Xenova/all-MiniLM-L6-v2',revision:'751bff37182d3f1213fa05d7196b954e230abad9',
});
export const semanticProfiles=Object.freeze({
 minilm:semanticProfile,
 multilingual:Object.freeze({
  repo:'Xenova/paraphrase-multilingual-MiniLM-L12-v2',revision:'2c4055b12046f11709e9df2c122e59ffbdc2f900',
 }),
});
export function parseSimilarityRequest(input){
 const text=input.trim();
 if(text.startsWith('--')){
  const match=/^--model\s+(\S+)\s+(.+)$/s.exec(text);
  if(!match||!Object.hasOwn(semanticProfiles,match[1]))throw Error('Use /similarity [--model minilm|multilingual] ["query","candidate",...]');
  return {model:match[1],input:match[2]};
 }
 return {model:'minilm',input:text};
}
export function parseSimilarity(input){
 if(input.length>30_000)throw Error('Similarity input is too large');
 let texts;
 try{texts=JSON.parse(input);}catch{throw Error('Use /similarity ["query","candidate",...]');}
 if(!Array.isArray(texts)||texts.length<2||texts.length>8||texts.some(x=>typeof x!=='string'||!x.trim()||x.length>512)){
  throw Error('Similarity needs one query and one to seven candidates, at most 512 characters each');
 }
 return texts.map(x=>x.trim());
}
export function rankEmbeddings(texts,{dims,data}={}){
 const size=dims?.[1];
 if(dims?.length!==2||dims[0]!==texts.length||!Number.isSafeInteger(size)||size<1||size>4096||
  data?.length!==texts.length*size)throw Error('Unexpected embedding shape');
 const norms=texts.map((_,i)=>{
  let sum=0;
  for(let j=0;j<size;j++){const v=data[i*size+j];if(!Number.isFinite(v))throw Error('Nonfinite embedding');sum+=v*v;}
  if(!Number.isFinite(sum)||sum<=0)throw Error('Invalid embedding norm');
  return Math.sqrt(sum);
 });
 return texts.slice(1).map((text,index)=>{
  let dot=0;
  for(let i=0;i<size;i++)dot+=data[i]*data[(index+1)*size+i];
  const similarity=Math.max(-1,Math.min(1,dot/(norms[0]*norms[index+1])));
  return {text,similarity,index};
 }).sort((a,b)=>b.similarity-a.similarity||a.index-b.index).map(({text,similarity})=>({text,similarity}));
}

export async function localSimilarity(input,{signal,onProgress=console.log,model='minilm'}={},{loadRuntime=runtime}={}){
 signal?.throwIfAborted();
 if(!Object.hasOwn(semanticProfiles,model))throw Error('Unknown local embedding model');
 const profile=semanticProfiles[model];
 const texts=parseSimilarity(input);
 const {pipeline,env}=await loadRuntime();
 env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 signal?.throwIfAborted();
 onProgress('Preparing local CPU '+model+' sentence embeddings (first use may download public model files)...');
 signal?.throwIfAborted();
 const encoder=await pipeline('feature-extraction',profile.repo,{
  revision:profile.revision,device:'cpu',dtype:'q8',
  progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}
 });
 try{
  signal?.throwIfAborted();
  const output=await encoder(texts,{pooling:'mean',normalize:true});
  try{
   signal?.throwIfAborted();
   return rankEmbeddings(texts,output);
  }finally{output?.dispose?.();}
 }finally{await encoder.dispose();}
}
