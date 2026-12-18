import {readPacked} from './packed-expert.js';
import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {validateBF16,bf16ExpertForward} from './expert.js';
export async function loadExpert(dir,{maxBytes=128*2**20}={}){
 const m=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));
 const parts={}; let total=0;
 for(const t of m.tensors){const match=t.name.match(/\.(gate_proj|up_proj|down_proj)\.weight$/);if(!match)continue;
 const key=match[1].split('_')[0];if(parts[key])throw Error('Duplicate projection');
 if(t.dtype!=='BF16'||t.shape.length!==2||!t.shape.every(v=>Number.isSafeInteger(v)&&v>0)||!Number.isSafeInteger(t.bytes)||t.bytes!==2*t.shape[0]*t.shape[1]||!/^[a-f0-9]{64}\.bin$/.test(t.file))throw Error('Unsupported tensor');
 total+=t.bytes;if(total>maxBytes)throw Error('Memory budget exceeded');parts[key]=t;
 }
 const {gate:g,up:u,down:d}=parts;if(!g||!u||!d)throw Error('Missing projection');
 const [inner,width]=g.shape;if(u.shape[0]!==inner||u.shape[1]!==width||d.shape[0]!==width||d.shape[1]!==inner)throw Error('Projection shape mismatch');
 const weights={};for(const [key,t] of Object.entries(parts)){const p=join(dir,t.file);let b;try{if((await stat(p)).size!==t.bytes)throw Error('File size mismatch');b=await readFile(p);}catch(e){if(e.code!=='ENOENT')throw e;b=await readPacked(p+'.nnp',t.bytes,t.sha256);}if(b.length!==t.bytes||createHash('sha256').update(b).digest('hex')!==t.sha256)throw Error('Checksum mismatch');weights[key]=validateBF16(b);}
 return {width,inner,weights,parameters:total/2,residentBytes:total,forward(x){if(x.length!==width||!x.every(Number.isFinite))throw Error('Invalid input');return bf16ExpertForward(weights,x,inner);}};
}
