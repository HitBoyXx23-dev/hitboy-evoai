import {parse3DRequest} from './comfy-input.js';
import {readMediaConfig,mediaBackends} from './media-backends.js';
try{
 const {model,input}=parse3DRequest(process.argv.slice(2));
 const config=await readMediaConfig();
 const run=mediaBackends({'3d':config['3d']})['3d'];
 if(!run)throw Error('3D is not configured. Set up the 3d entry in media-backends.json first.');
 const output=await run(input,{model});
 console.log('3D output: '+output);
}catch(e){
 console.error(e.message);
 process.exitCode=1;
}
