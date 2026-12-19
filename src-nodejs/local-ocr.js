import {spawn} from 'node:child_process';
import {constants} from 'node:fs';
import {access, open, stat} from 'node:fs/promises';
import {delimiter, isAbsolute, resolve} from 'node:path';

const maxBytes=12*1024*1024, maxPixels=16_000_000;
const pngSignature=Buffer.from([137,80,78,71,13,10,26,10]);

export async function findTesseract({path=process.env.PATH??'',platform=process.platform}={}) {
 for(const folder of path.split(delimiter)) {
  if(!isAbsolute(folder))continue;
  const executable=resolve(folder,platform==='win32'?'tesseract.exe':'tesseract');
  try{
   if((await stat(executable)).isFile()){await access(executable,constants.X_OK);return executable;}
  }catch{}
 }
 return null;
}
function pngDimensions(data) {
 if(data.length<33||!data.subarray(0,8).equals(pngSignature)||data.readUInt32BE(8)!==13||data.toString('ascii',12,16)!=='IHDR')throw Error('Invalid PNG header');
 return [data.readUInt32BE(16),data.readUInt32BE(20)];
}
const jpegSof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
function jpegDimensions(data) {
 if(data.length<14||data.readUInt16BE(0)!==0xffd8)throw Error('Invalid JPEG header');
 let offset=2;
 while(offset<data.length) {
  if(data[offset++]!==0xff)throw Error('Invalid JPEG marker');
  while(data[offset]===0xff)offset++;
  if(offset>=data.length)break;
  const marker=data[offset++];
  if(marker===0xd9||marker===0xda)break;
  if(marker===0xd8||marker===0||marker===1||(marker>=0xd0&&marker<=0xd7))throw Error('Invalid JPEG marker');
  if(offset+2>data.length)throw Error('Truncated JPEG segment');
  const size=data.readUInt16BE(offset);
  if(size<2||offset+size>data.length)throw Error('Truncated JPEG segment');
  if(jpegSof.has(marker)) {
   if(size<8)throw Error('Invalid JPEG frame');
   return [data.readUInt16BE(offset+5),data.readUInt16BE(offset+3)];
  }
  offset+=size;
 }
 throw Error('JPEG frame dimensions missing');
}
export async function readOcrImage(file) {
 const ext=file.toLowerCase();
 const png=ext.endsWith('.png');
 if(!png&&!ext.endsWith('.jpg')&&!ext.endsWith('.jpeg'))throw Error('OCR expects a local PNG or JPEG image');
 // Check for a regular file before opening then verify the opened file as well.
 const before=await stat(file);
 if(!before.isFile()||before.size>maxBytes)throw Error('OCR expects an image of at most 12 MiB');
 const handle=await open(file,'r');
 try {
  const info=await handle.stat();
  if(!info.isFile()||info.size<4||info.size>maxBytes)throw Error('Invalid or oversized image');
  const data=Buffer.alloc(info.size);
  for(let offset=0;offset<data.length;){
   const {bytesRead}=await handle.read(data,offset,data.length-offset,offset);
   if(!bytesRead)throw Error('Image changed during read');
   offset+=bytesRead;
  }
  const [width,height]=png?pngDimensions(data):jpegDimensions(data);
  if(!width||!height||width*height>maxPixels)throw Error('OCR image exceeds 16 megapixels or has invalid dimensions');
  return data;
 }finally{await handle.close();}
}
export function localOcr(executable,{launch=spawn,readImage=readOcrImage}={}) {
 return async(input,{signal}={})=>{
  signal?.throwIfAborted();
  const path=resolve(input.trim().replace(/^"(.*)"$/s,'$1'));
  const image=await readImage(path);
  signal?.throwIfAborted();
  return new Promise((resolve,reject)=>{
   const child=launch(executable,['stdin','stdout','-l','eng','--psm','6'],{stdio:['pipe','pipe','pipe'],shell:false,windowsHide:true,signal,timeout:30_000,killSignal:'SIGKILL'});
   const chunks=[];let size=0;
   child.on('error',reject);
   child.stderr.resume();
   child.stdin.on('error',error=>{if(error.code!=='EPIPE')reject(error);});
   child.stdout.on('data',chunk=>{
    size+=chunk.length;
    if(size>256*1024){reject(Error('OCR output exceeds 256 KiB'));child.kill('SIGKILL');return;}
    chunks.push(chunk);
   });
   child.on('close',code=>{
    if(signal?.aborted)return reject(signal.reason);
    if(code!==0)return reject(Error('Local Tesseract OCR failed or timed out; check the English language data'));
    const text=Buffer.concat(chunks).toString('utf8').trim();
    if(!text)return reject(Error('No text was recognized'));
    resolve(text);
   });
   child.stdin.end(image);
  });
 };
}
