import {resolve} from 'node:path';
import {runtime} from './auto-music.js';
import {readOcrImage} from './local-ocr.js';

export const vqaProfile=Object.freeze({
 repo:'HuggingFaceTB/SmolVLM-256M-Instruct',
 revision:'d039ab0d4b9311b617e8ffec1d06c8464364aeb3',
});

export const vqa2Profile=Object.freeze({
 repo:'HuggingFaceTB/SmolVLM2-256M-Video-Instruct',
 revision:'95f00dd555fa20204e1b1839ad20e4f4da919e12',
});

export function parseVqaModel(input){
 const line=input.trim();
 if(!line.startsWith('--'))return {profile:vqaProfile,body:line};
 const match=/^--model\s+(smolvlm|smolvlm2)\s+(.+)$/s.exec(line);
 if(!match)throw Error('Usage: /ask-image [--model smolvlm|smolvlm2] <local PNG or JPEG> <question>');
 return {profile:match[1]==='smolvlm2'?vqa2Profile:vqaProfile,body:match[2]};
}

export function parseVqaRequest(input){
 const pattern=/^("([^"\r\n]+)"|([^\s"]+))\s+(.+)$/s;
 const match=pattern.exec(input.trim());
 if(!match)throw Error('Usage: /ask-image <local PNG or JPEG> <question>; quote paths with spaces');
 const name=match[2]??match[3], question=match[4].trim();
 if(/^[a-z][a-z0-9+.-]*:\/\//i.test(name)||/^(?:[/\\]{2}|[a-z]+:.*(?:,|;))/i.test(name))throw Error('Image questions require a local file, not a URL or network path');
 if(!question||question.length>1000||/<(?:\||image\b|fake_token_around_image\b)/i.test(question))throw Error('Use a plain-text question of 1 to 1000 characters');
 return {name,question};
}

export async function askLocalImage(input,{signal,onProgress=console.log}={},{
 readImage=readOcrImage,loadRuntime=runtime,
}={}){
 signal?.throwIfAborted();
 const {profile,body}=parseVqaModel(input);
 const {name,question}=parseVqaRequest(body);
 const bytes=await readImage(resolve(name));
 signal?.throwIfAborted();
 const {AutoProcessor,AutoModelForImageTextToText,RawImage,env}=await loadRuntime();
 env.cacheDir=resolve('models','transformers');env.allowLocalModels=false;
 const image=await RawImage.fromBlob(new Blob([bytes]));
 signal?.throwIfAborted();
 onProgress('Preparing local CPU visual question answering (first use may download public model files)...');
 const opts={revision:profile.revision, progress_callback:e=>{if(e.status==='initiate')onProgress('Loading '+e.file);}};
 const processor=await AutoProcessor.from_pretrained(profile.repo,opts);
 signal?.throwIfAborted();
 const model=await AutoModelForImageTextToText.from_pretrained(profile.repo,{...opts,device:'cpu',dtype:'q8',session_options:{intraOpNumThreads:2,interOpNumThreads:1}});
 try{
  signal?.throwIfAborted();
  const prompt=processor.apply_chat_template([{role:'user',content:[{type:'image'},{type:'text',text:question}]}],{add_generation_prompt:true});
  // A single global overview bounds CPU work and intentionally trades away fine detail.
  const modelInputs=await processor(prompt,[image],{do_image_splitting:false});
  signal?.throwIfAborted();
  const generated=await model.generate({...modelInputs,max_new_tokens:64,do_sample:false});
  signal?.throwIfAborted();
  const ids=generated.slice(null,[modelInputs.input_ids.dims.at(-1),null]);
  const [answer]=processor.batch_decode(ids,{skip_special_tokens:true});
  if(typeof answer!=='string'||!answer.trim())throw Error('Local vision model returned no answer');
  return answer.trim();
 }finally{await model.dispose();}
}
