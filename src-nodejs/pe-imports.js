import {readFile} from 'node:fs/promises';
// Inspect ordinary PE import tables without executing the binary.
export async function peImports(path){
 const b=await readFile(path);const u16=p=>b.readUInt16LE(p),u32=p=>b.readUInt32LE(p);
 if(b.length<64||u16(0)!==0x5a4d)throw Error('Not a PE file');const p=u32(60);if(u32(p)!==0x4550)throw Error('Invalid PE signature');
 const n=u16(p+6),size=u16(p+20),o=p+24,magic=u16(o),d=o+(magic===0x20b?112:magic===0x10b?96:0);if(d===o||d+16>o+size||n>96)throw Error('Invalid PE optional header');
 const sections=o+size;function offset(r){for(let i=0;i<n;i++){const s=sections+i*40,v=u32(s+12),len=u32(s+16);if(r>=v&&r-v<len){const x=u32(s+20)+r-v;if(x<b.length)return x;}}throw Error('Invalid import RVA');}
 const r=u32(d+8),length=u32(d+12);if(!r||!length)return [];const start=offset(r),names=[];for(let i=0;i<Math.min(4096,Math.floor(length/20));i++){const q=start+i*20;if(q+20>b.length)throw Error('Truncated imports');const name=u32(q+12);if(!name)break;const x=offset(name),end=b.indexOf(0,x);if(end<0||end-x>255)throw Error('Invalid DLL name');const s=b.toString('ascii',x,end);if(/^[a-z0-9_.-]+\.dll$/i.test(s))names.push(s);}return [...new Set(names)];
}
