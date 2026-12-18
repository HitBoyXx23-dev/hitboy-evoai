import {loadExpert} from './expert-loader.js';
import {decodeBF16} from './expert.js';
import {quantize} from './quantize.js';
export function quantizedMatvec(p,x,rows){
 if(!Number.isSafeInteger(rows)||rows<1||!x.length||p.length!==rows*x.length||!x.every(Number.isFinite))throw Error('Shape mismatch');
 const {bits,blockSize,data,scales}=p;
 if(![1,2,4,8].includes(bits)||!Number.isSafeInteger(blockSize)||blockSize<1||data.length!==Math.ceil(p.length*bits/8)||scales.length!==Math.ceil(p.length/blockSize)||!scales.every(s=>Number.isFinite(s)&&s>=0))throw Error('Invalid packed matrix');
 const y=new Float32Array(rows),sign=1<<(bits-1),mask=(1<<bits)-1;
 for(let r=0;r<rows;r++){let sum=0;for(let c=0;c<x.length;c++){const i=r*x.length+c,b=i*bits;let q=(data[Math.floor(b/8)]>>(b%8))&mask;if(bits===1)q=q?1:-1;else if(q&sign)q-=1<<bits;sum+=q*scales[Math.floor(i/blockSize)]*x[c];}y[r]=sum;}return y;
}
export async function loadQuantizedExpert(dir,{bits=4,blockSize=64,maxBytes=128*2**20}={}){
 // Conservative temporary memory budget: BF16 source, FP32 conversion and packed output.
 const original=await loadExpert(dir,{maxBytes:Math.floor(maxBytes/5)});
 const {width,inner,parameters}=original,weights={};let residentBytes=0;
 for(const [key,b] of Object.entries(original.weights)){const p=quantize(decodeBF16(b),bits,blockSize);weights[key]=p;residentBytes+=p.data.byteLength+p.scales.byteLength;}
 return {width,inner,parameters,residentBytes,bits,weights,forward(x){if(x.length!==width)throw Error('Shape mismatch');const g=quantizedMatvec(weights.gate,x,inner),u=quantizedMatvec(weights.up,x,inner);for(let i=0;i<inner;i++)g[i]=g[i]/(1+Math.exp(-g[i]))*u[i];return quantizedMatvec(weights.down,g,width);}};
}

// Persistent expert snapshots, with explicit dimensions and aggregate byte budget.
import {saveQuantized,readQuantized} from './quantized-storage.js';
import {join} from 'node:path';
import {mkdir,writeFile,readFile,stat,rename,rm} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
export async function saveExpertSnapshot(dir,weights,width,inner){
 const stage=dir+'.'+randomUUID()+'.partial';await mkdir(stage);
 try{for(const key of ['gate','up','down']){if(weights[key]?.length!==width*inner)throw Error('Shape mismatch');await saveQuantized(join(stage,key+'.nq'),weights[key]);}await writeFile(join(stage,'expert.json'),JSON.stringify({version:1,width,inner}));await rename(stage,dir);}finally{await rm(stage,{recursive:true,force:true});}
}
export async function openExpertSnapshot(dir,{maxBytes=128*2**20}={}){
 const meta=join(dir,'expert.json');if((await stat(meta)).size>4096)throw Error('Invalid metadata');const {version,width,inner}=JSON.parse(await readFile(meta,'utf8'));
 if(version!==1||![width,inner].every(n=>Number.isSafeInteger(n)&&n>0)||!Number.isSafeInteger(width*inner)||!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('Invalid dimensions or budget');
 const weights={};let used=0;for(const key of ['gate','up','down']){const path=join(dir,key+'.nq');const size=(await stat(path)).size;if(used+size*3>maxBytes)throw Error('Memory budget exceeded');const p=await readQuantized(path,{maxBytes:size});if(p.length!==width*inner)throw Error('Shape mismatch');weights[key]=p;used+=p.data.byteLength+p.scales.byteLength;}
 return {width,inner,parameters:3*width*inner,residentBytes:used,forward(x){if(x.length!==width)throw Error('Shape mismatch');const g=quantizedMatvec(weights.gate,x,inner),u=quantizedMatvec(weights.up,x,inner);for(let i=0;i<inner;i++)g[i]=g[i]/(1+Math.exp(-g[i]))*u[i];return quantizedMatvec(weights.down,g,width);}};
}
