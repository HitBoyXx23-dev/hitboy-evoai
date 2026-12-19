import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {findTesseract, localOcr, readOcrImage} from '../src-nodejs/local-ocr.js';

test('OCR rejects unsupported formats, disguised list files, and giant dimensions before spawn',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-ocr-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await assert.rejects(readOcrImage(join(dir,'a.gif')),/local PNG/);
 const filename=join(dir,'fake.png');await writeFile(filename,'a/path\n'.repeat(7));
 await assert.rejects(readOcrImage(filename),/PNG header/);
 const header=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(header);header.writeUInt32BE(13,8);header.write('IHDR',12);header.writeUInt32BE(5000,16);header.writeUInt32BE(5000,20);
 await writeFile(filename,header);await assert.rejects(readOcrImage(filename),/16 megapixels/);
 assert.equal(await findTesseract({path:'.'}),null);
});
test('OCR passes only validated bytes to fixed no-shell stdin invocation',async()=>{
 const image=Buffer.from('fixture PNG'), input=[];
 let inputs=0;
 const run=localOcr('/usr/bin/tesseract',{
  readImage:async()=>{inputs++;return image;},
  launch:(exe,args,options)=>{
   assert.equal(exe,'/usr/bin/tesseract');assert.deepEqual(args,['stdin','stdout','-l','eng','--psm','6']);
   assert.equal(options.shell,false);assert.equal(options.timeout,30_000);
   const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough()});
   child.stdin.on('data',chunk=>input.push(chunk));
   child.stdin.on('end',()=>{child.stdout.write('  Hello local OCR  ');child.emit('close',0);});
   return child;
  }
 });
 assert.equal(await run('"image with spaces.png"'),'Hello local OCR');
 assert.deepEqual(Buffer.concat(input),image);
 const abort=new AbortController();abort.abort(new Error('cancelled'));
 await assert.rejects(run('example.png',{signal:abort.signal}),/cancelled/);
 assert.equal(inputs,1);
});

test('JPEG validation handles progressive frames, truncation and oversized dimensions',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'evo-jpeg-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'image.JPEG');
 // Minimal metadata fixture: SOI, APP0, progressive SOF, EOI.
 const frame=Buffer.from([0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc2,0,11,8,0,30,0,40,1,1,0x11,0,0xff,0xd9]);
 await writeFile(file,frame);assert.deepEqual(await readOcrImage(file),frame);
 await writeFile(file,frame.subarray(0,17));await assert.rejects(readOcrImage(file),/Truncated JPEG/);
 frame.writeUInt16BE(5000,13);frame.writeUInt16BE(5000,15);
 await writeFile(file,frame);await assert.rejects(readOcrImage(file),/16 megapixels/);
 await writeFile(file,Buffer.from('text pretending to be a JPEG'));await assert.rejects(readOcrImage(file),/Invalid JPEG header/);
});
