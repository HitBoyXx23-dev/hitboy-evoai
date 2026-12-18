import {spawn} from 'node:child_process';
import {mkdir,readFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
export async function windowsSpeech(prompt,{signal}={}){
 signal?.throwIfAborted(); await mkdir('outputs',{recursive:true});
 const output=resolve('outputs',randomUUID()+'.wav');
 try { await new Promise((ok,fail)=>{const child=spawn('cscript.exe',['//Nologo',fileURLToPath(new URL('./speech.vbs',import.meta.url)),output],{shell:false,windowsHide:true,signal,timeout:120000,stdio:['pipe','ignore','pipe']});let err='';child.stderr.on('data',b=>err=(err+b).slice(-2048));child.on('error',fail);child.stdin.on('error',fail);child.on('close',c=>c===0?ok():fail(Error('Speech failed: '+err)));child.stdin.end(prompt);});
 const b=await readFile(output);if(b.length<44||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE')throw Error('Invalid WAV');return output;
 }catch(e){await rm(output,{force:true});throw e;}
}
