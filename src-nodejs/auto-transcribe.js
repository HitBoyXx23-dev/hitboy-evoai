import {runtime} from './auto-music.js';
import {readFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
export function decodePcmWav(b){
 if(b.length<44||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE')throw Error('Expected PCM WAV');
 let fmt,data;for(let p=12;p+8<=b.length;){const n=b.readUInt32LE(p+4),end=p+8+n;if(end>b.length)throw Error('Truncated WAV');const tag=b.toString('ascii',p,p+4);if(tag==='fmt ')fmt=b.subarray(p+8,end);if(tag==='data')data=b.subarray(p+8,end);p=end+(n%2);}
 if(!fmt||fmt.length<16||!data||fmt.readUInt16LE(0)!==1||fmt.readUInt16LE(14)!==16)throw Error('Expected 16-bit PCM WAV');
 const channels=fmt.readUInt16LE(2),rate=fmt.readUInt32LE(4);if(![1,2].includes(channels)||rate<8000||rate>96000||data.length%(2*channels))throw Error('Unsupported WAV format');
 const frames=data.length/(2*channels);if(!frames||frames>rate*120)throw Error('WAV must be 0–120 seconds');
 const out=new Float32Array(Math.floor(frames*16000/rate));const sample=i=>{let v=0;for(let c=0;c<channels;c++)v+=data.readInt16LE((i*channels+c)*2);return v/(channels*32768);};
 for(let i=0;i<out.length;i++){const x=i*rate/16000,a=Math.floor(x),f=x-a;out[i]=sample(a)*(1-f)+sample(Math.min(a+1,frames-1))*f;}return out;
}
export async function autoTranscribe(path,{signal,onProgress=console.log}={}){
 signal?.throwIfAborted();const file=resolve(path.trim().replace(/^"(.*)"$/,'$1'));const st=await stat(file);if(!st.isFile()||st.size>48*1024*1024)throw Error('WAV file too large or invalid');const audio=decodePcmWav(await readFile(file));
 const {pipeline,env}=await runtime();env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 onProgress('Preparing Whisper tiny (automatic download)...');const model=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny.en',{device:'cpu',dtype:'q8',progress_callback:e=>{if(e.status==='initiate')onProgress('Downloading '+e.file);}});
 try{signal?.throwIfAborted();const result=await model(audio,{chunk_length_s:30,stride_length_s:5});signal?.throwIfAborted();if(typeof result.text!=='string')throw Error('Invalid transcription');return result.text;}finally{await model.dispose();}
}
