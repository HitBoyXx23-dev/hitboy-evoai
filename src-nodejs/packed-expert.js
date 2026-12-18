import {readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {pack,openPack} from './neuralpack.js';
export async function readPacked(path,bytes,sha){const p=await openPack(path);try{if(p.size!==bytes)throw Error('Packed size mismatch');const out=Buffer.alloc(bytes);let offset=0;for(let i=0;i<p.blocks;i++){const b=await p.readBlock(i);b.copy(out,offset);offset+=b.length;}if(createHash('sha256').update(out).digest('hex')!==sha)throw Error('Tensor checksum mismatch');return out;}finally{await p.close();}}
export async function packExpert(dir){const m=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));let originalBytes=0,packedBytes=0;for(const t of m.tensors){if(!/^[a-f0-9]{64}\.bin$/.test(t.file)||!Number.isSafeInteger(t.bytes)||t.bytes<1||t.bytes>128*2**20)throw Error('Invalid tensor');const path=join(dir,t.file);const r=await pack(path,path+'.nnp');await readPacked(path+'.nnp',t.bytes,t.sha256);await rm(path);originalBytes+=r.originalBytes;packedBytes+=r.packedBytes;}return {originalBytes,packedBytes};}
