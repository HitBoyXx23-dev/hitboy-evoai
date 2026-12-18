import {writeBank} from './weight-bank.js';
try{const r=await writeBank();console.log(JSON.stringify(r,null,2));console.log('Inventory saved to research/weight-bank.json');}catch(e){console.error(e.message);process.exitCode=1;}
