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
export const whisperProfiles=Object.freeze({
 'distil-large-v3':Object.freeze({repo:'distil-whisper/distil-large-v3',revision:'8d451f7dd78e428d06b6b2f4ee2b2b43f24932f5'}),
 'distil-small-en':Object.freeze({repo:'distil-whisper/distil-small.en',revision:'c1b11b580a9dffee27951799c52d2a652c5f51cb'}),
 'distil-medium-en':Object.freeze({repo:'distil-whisper/distil-medium.en',revision:'6e61418885eaf4d5cc9f64e508e80ac5b4c052b7'}),
 'small-en':Object.freeze({repo:'Xenova/whisper-small.en',revision:'fa16a75f5d91e83ecb6a2ccb690f14d91ef00ca4'}),
 'base-en':Object.freeze({repo:'Xenova/whisper-base.en',revision:'95bf40a508535962c6483ead40270b2e32267508'}),
 'tiny-en':Object.freeze({repo:'Xenova/whisper-tiny.en',revision:'79fb389fc764e7c395bd330e9531d9d32ada7049'}),
 tiny:Object.freeze({repo:'Xenova/whisper-tiny',revision:'5332fcc35e32a33b86612b9a57a89be7906102b1'})
});
export function parseWhisperRequest(line){
 const usage='Use /transcribe [--model tiny-en|tiny|base-en|small-en|distil-small-en|distil-medium-en|distil-large-v3] [--language en] <local WAV>';
 let input=line.trim(),model='tiny-en',language='en';const selected=new Set();
 while(input.startsWith('--')){
  const option=/^--(model|language)\s+(\S+)\s+(.+)$/s.exec(input);
  if(!option||selected.has(option[1]))throw Error(usage);
  const [,flag,value,rest]=option;selected.add(flag);input=rest.trim();
  if(flag==='model')model=value;else language=value;
 }
 if(!input||!Object.hasOwn(whisperProfiles,model))throw Error(usage);
 if(language!=='en')throw Error('Only English transcription is verified in this preview');
 return {input,model,language};
}
async function readWhisperWav(path){
 if(!path.toLowerCase().endsWith('.wav'))throw Error('Transcription requires a local PCM WAV');
 const st=await stat(path);
 if(!st.isFile()||st.size>48*1024*1024)throw Error('WAV file too large or invalid');
 return decodePcmWav(await readFile(path));
}
export async function autoTranscribe(line,{signal,onProgress=console.log}={},
 {loadRuntime=runtime,readAudio=readWhisperWav}={}){
 signal?.throwIfAborted();
 const {input,model,language}=parseWhisperRequest(line),profile=whisperProfiles[model];
 const name=input.replace(/^"(.*)"$/s,'$1');
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(name))throw Error('Transcription requires a local PCM WAV, not a URL');
 const audio=await readAudio(resolve(name));signal?.throwIfAborted();
 const {pipeline,env}=await loadRuntime();env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 signal?.throwIfAborted();
 onProgress('Preparing local Whisper '+model+' (first use may download public model files)...');
 signal?.throwIfAborted();
 const encoder=await pipeline('automatic-speech-recognition',profile.repo,{revision:profile.revision,device:'cpu',dtype:'q8',
  progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}
 });
 try{
  signal?.throwIfAborted();
  // This English-only official export supplies multilingual-style defaults.
  // Clear them per call; leave its pinned cache and sibling model options untouched.
  const selection=(model==='tiny'||model==='distil-large-v3')?{language,task:'transcribe'}:model==='distil-small-en'?{language:null,task:null}:{};
  const options={chunk_length_s:30,stride_length_s:5,...selection};
  const result=await encoder(audio,options);signal?.throwIfAborted();
  if(typeof result?.text!=='string')throw Error('Invalid transcription');
  return result.text;
 }finally{await encoder.dispose();}
}
