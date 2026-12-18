import {pack,openPack} from './neuralpack.js';
const [cmd,path,dest]=process.argv.slice(2);
if(cmd==='pack'&&path&&dest)console.log(await pack(path,dest));else if(cmd==='inspect'&&path){const p=await openPack(path);try{console.log({bytes:p.size,blocks:p.blocks});}finally{await p.close();}}else throw Error('Usage: neuralpack pack INPUT OUTPUT | inspect ARCHIVE');
