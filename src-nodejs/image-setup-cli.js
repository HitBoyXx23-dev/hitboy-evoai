import {configureImage} from './image-setup.js';
import {configuredMedia} from './media-backends.js';
try{
 const [action,...args]=process.argv.slice(2);
 if(action==='setup'){await configureImage(...args);console.log('Image configured. Run run.bat image-test to test actual generation.');}
 else if(action==='test'){const c=await configuredMedia();if(!c.image)throw Error('No image backend available');console.log('Output:',await c.image(args.join(' ')||'A red apple on a wooden table',{device:'auto',onProgress:console.log}));}
 else throw Error('Expected setup or test');
}catch(e){console.error(e.message);process.exitCode=1;}
