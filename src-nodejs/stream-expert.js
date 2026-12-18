import {openPack} from './neuralpack.js';
import {createHash} from 'node:crypto';
// Reference matrix multiplication with one decompressed block resident at a time.
export async function packedMatvec(path,x,rows,sha){
 if(!Number.isSafeInteger(rows)||rows<1||!x.length||!x.every(Number.isFinite)||! /^[a-f0-9]{64}$/.test(sha))throw Error('Invalid matrix input');
 const p=await openPack(path);try{
 if(p.size!==2*rows*x.length)throw Error('Shape mismatch');
 const y=new Float32Array(rows), scratch=new DataView(new ArrayBuffer(4)), hash=createHash('sha256');let r=0,c=0,sum=0;
 for(let i=0;i<p.blocks;i++){const b=await p.readBlock(i);hash.update(b);for(let j=0;j<b.length;j+=2){const v=b.readUInt16LE(j);if((v&0x7f80)===0x7f80)throw Error('Nonfinite weight');scratch.setUint32(0,v<<16,true);sum+=scratch.getFloat32(0,true)*x[c++];if(c===x.length){y[r++]=sum;c=0;sum=0;}}}
 if(hash.digest('hex')!==sha)throw Error('Tensor checksum mismatch');return y;
 }finally{await p.close();}
}

// Packed-only expert loader for the uncached paged router. Budget covers
// decompressed block and activation buffers, not archive metadata or process RSS.
export async function loadStreamingExpert(dir,{maxBytes=128*2**20}={}){
 const {readFile}=await import('node:fs/promises');const {join}=await import('node:path');
 const m=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));const parts={};let parameters=0;
 for(const t of m.tensors){const match=t.name.match(/\.(gate_proj|up_proj|down_proj)\.weight$/);if(!match)continue;const key=match[1].split('_')[0];
 if(parts[key]||t.dtype!=='BF16'||!Array.isArray(t.shape)||t.shape.length!==2||!t.shape.every(v=>Number.isSafeInteger(v)&&v>0)||!Number.isSafeInteger(t.bytes)||t.bytes!==2*t.shape[0]*t.shape[1]||!/^[a-f0-9]{64}\.bin$/.test(t.file)||!/^[a-f0-9]{64}$/.test(t.sha256))throw Error('Invalid streaming tensor');parts[key]=t;parameters+=t.bytes/2;}
 const {gate:g,up:u,down:d}=parts;if(!g||!u||!d)throw Error('Missing projection');const [inner,width]=g.shape;
 if(u.shape[0]!==inner||u.shape[1]!==width||d.shape[0]!==width||d.shape[1]!==inner)throw Error('Projection shape mismatch');
 if(!Number.isSafeInteger(maxBytes)||maxBytes<131072+4*(2*inner+width))throw Error('Streaming buffer budget exceeded');
 const mul=(t,x)=>packedMatvec(join(dir,t.file+'.nnp'),x,t.shape[0],t.sha256);
 return {width,inner,parameters,async forward(x){if(x.length!==width||!x.every(Number.isFinite))throw Error('Invalid input');const a=await mul(g,x),b=await mul(u,x);for(let i=0;i<inner;i++)a[i]=a[i]/(1+Math.exp(-a[i]))*b[i];return mul(d,a);}};
}
