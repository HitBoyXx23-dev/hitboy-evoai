import {readOcrImage} from './local-ocr.js';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {access,mkdir,open,rm} from 'node:fs/promises';
import {dirname,isAbsolute,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateGlb} from './glb.js';

const sidecar=fileURLToPath(new URL('../tools/shap-e-cpu.py',import.meta.url));
const maxBytes=48*1024*1024;
const magnitude=Math.hypot;
const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const reasonableInt=(n)=>Number.isSafeInteger(n)&&n>=0;

export function inspectShapeMesh(data){
 const invalid=()=>{throw Error('Shap-E output must be a finite nonplanar indexed triangle mesh');};
 if(data.length>maxBytes)invalid();
 validateGlb(data);
 const jsonBytes=data.readUInt32LE(12);
 const doc=JSON.parse(data.toString('utf8',20,20+jsonBytes));
 const binHead=20+jsonBytes;
 if(binHead+8>=data.length||data.readUInt32LE(binHead+4)!==0x004e4942||binHead+8+data.readUInt32LE(binHead)!==data.length)invalid();
 const bin=data.subarray(binHead+8);
 if(doc.buffers?.length!==1||doc.buffers[0]?.uri!==undefined||!reasonableInt(doc.buffers[0]?.byteLength)||doc.buffers[0].byteLength>bin.length||doc.images?.some(x=>x.uri!==undefined))invalid();
 // The shipped exporter writes one mesh with one indexed primitive.
 const primitive=doc.meshes.length===1&&doc.meshes[0]?.primitives?.length===1?doc.meshes[0].primitives[0]:null;
 if(!primitive||!reasonableInt(primitive.indices)||!reasonableInt(primitive.attributes?.POSITION)||![undefined,4].includes(primitive.mode))invalid();
 function layout(index,type,size,num){
  const acc=doc.accessors?.[index],v=doc.bufferViews?.[acc?.bufferView];
  if(acc?.type!==type||acc.sparse||acc.normalized||!v||v.buffer!==0||!reasonableInt(acc.count)||acc.count>3000000||acc.count===0)invalid();
  const start=v.byteOffset??0,inner=acc.byteOffset??0,stride=v.byteStride??size*num;
  if(![start,inner,stride,v.byteLength].every(reasonableInt)||stride<size*num||
   inner+(acc.count-1)*stride+size*num>v.byteLength||start+v.byteLength>doc.buffers[0].byteLength)invalid();
  return {acc,offset:start+inner,stride};
 }
 const p=layout(primitive.attributes.POSITION,'VEC3',4,3);
 if(p.acc.componentType!==5126||p.acc.count<32||p.acc.count>1000000)invalid();
 const point=i=>{
  const pos=p.offset+i*p.stride;
  return [bin.readFloatLE(pos),bin.readFloatLE(pos+4),bin.readFloatLE(pos+8)];
 };
 const p0=point(0);
 const min=p0.slice(),max=p0.slice();let u=[0,0,0],extent=0;
 for(let i=0;i<p.acc.count;i++){
  const xyz=point(i);
  if(!xyz.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6))invalid();
  xyz.forEach((x,k)=>{min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);});
  const delta=sub(xyz,p0),norm=magnitude(...delta);
  if(norm>extent){extent=norm;u=delta;}
 }
 if(extent<1e-4)invalid();
 let n=[0,0,0],area=0;
 for(let i=0;i<p.acc.count;i++){
  const c=cross(u,sub(point(i),p0)),a=magnitude(...c);
  if(a>area){n=c;area=a;}
 }
 if(area<extent*extent*1e-5)invalid();
 let depth=0;
 for(let i=0;i<p.acc.count;i++)depth=Math.max(depth,Math.abs(dot(n,sub(point(i),p0)))/area);
 if(depth<extent*0.005)invalid();
 const indexType=doc.accessors?.[primitive.indices]?.componentType;
 const width={5121:1,5123:2,5125:4}[indexType];if(!width)invalid();
 const ix=layout(primitive.indices,'SCALAR',width,1);
 if(ix.acc.count%3||ix.acc.count<96)invalid();
 let real=0;
 for(let i=0;i<ix.acc.count;i+=3){
  const ids=[i,i+1,i+2].map(j=>bin.readUIntLE(ix.offset+j*ix.stride,width));
  if(ids.some(id=>id>=p.acc.count))invalid();
  if(magnitude(...cross(sub(point(ids[1]),point(ids[0])),sub(point(ids[2]),point(ids[0]))))>1e-12)real++;
 }
 if(real<32)invalid();
 return {vertices:p.acc.count,triangles:real,extents:sub(max,min),planeDistance:depth};
}

async function inspectFile(file){
 const h=await open(file,'r');
 try {
  const info=await h.stat();
  if(!info.isFile()||info.size<20||info.size>maxBytes)throw Error('Unexpected Shap-E GLB size');
  const b=Buffer.alloc(info.size);
  for(let offset=0;offset<b.length;){
   const {bytesRead}=await h.read(b,offset,b.length-offset,offset);
   if(!bytesRead)throw Error('Incomplete Shap-E GLB');
   offset+=bytesRead;
  }
  return inspectShapeMesh(b);
 }finally{await h.close();}
}

export function generateLocalShape(input, options, adapters){return runLocalShape(input,options,adapters,false);}
export function generateImageShape(input, options, adapters){return runLocalShape(input,options,adapters,true);}

async function runLocalShape(input,{signal,onProgress=console.log,env=process.env}={},{
 check=p=>access(p,constants.X_OK),makeDir=mkdir,launch=spawn,inspect=inspectFile,remove=rm,readImage=readOcrImage,
}={},useImage=false){
 signal?.throwIfAborted();
 const prompt=input.trim();
 let name;
 if(useImage){
  const quoted=/^"([^"]+)"$/.exec(prompt);
  name=quoted?.[1]??prompt;
  if(!name||/["\x00-\x1f]/u.test(name)||/^[a-z][a-z0-9+.-]*:\/\//i.test(name)||/^[\\/]{2}/.test(name)||!/(?:\.png|\.jpe?g)$/i.test(name))throw Error('Provide one local PNG/JPEG path, not a URL or text prompt');
 }else if(!prompt||prompt.length>240||/[^\x20-\x7e]/u.test(prompt))throw Error('Provide a single text prompt of 1 to 240 printable ASCII characters');
 const {EVOAI_SHAPE_PYTHON:executable}=env;
 const directoryKey=useImage?'EVOAI_SHAPE_IMAGE_MODEL_DIR':'EVOAI_SHAPE_MODEL_DIR';
 const modelDir=env[directoryKey];
 if(!executable||!modelDir||!isAbsolute(executable)||!isAbsolute(modelDir))throw Error('Set EVOAI_SHAPE_PYTHON and '+directoryKey+' to absolute paths for the optional trusted Shap-E sidecar');
 const body=useImage?await readImage(resolve(name)):prompt+'\n';
 signal?.throwIfAborted();
 await check(executable);
 signal?.throwIfAborted();
 await makeDir('outputs',{recursive:true});
 const output=resolve('outputs',randomUUID()+'.glb');
 try{
  onProgress('Running local Shap-E CPU geometry (may take several minutes)...');
  await new Promise((ok,fail)=>{
   const child=launch(executable,['-I',sidecar,...(useImage?['--image']:[]),modelDir,output],{cwd:dirname(executable),signal,timeout:900000,
     shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
   let sidecarError='';
   child.stdout.on('data',b=>{if(String(b).includes('Shap-E prior generated latent'))onProgress('Decoding the generated 3D surface...');});
   child.stderr.on('data',b=>{sidecarError=(sidecarError+b).slice(-1024);});
   child.once('error',fail);
   child.once('close',(code,sig)=>code===0?ok():fail(Error('Shap-E sidecar failed ('+(code??sig??'unknown')+'): '+sidecarError.trim().split('\n').at(-1))));
   child.stdin.once('error',fail);child.stdin.end(body);
  });
  signal?.throwIfAborted();
  const stats=await inspect(output);
  signal?.throwIfAborted();
  return {output,...stats};
 }catch(error){await remove(output,{force:true}).catch(()=>{});throw error;}
}
