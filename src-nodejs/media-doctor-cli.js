import {readMediaConfig} from './media-backends.js';
import {checkMediaDoctor} from './media-doctor.js';
async function main(){
 const rows=await checkMediaDoctor(await readMediaConfig());
 console.table(rows);if(rows.some(x=>x.missing))process.exitCode=1;
}
main().catch(e=>{console.error('Media doctor failed:',e.message);process.exitCode=1;});
