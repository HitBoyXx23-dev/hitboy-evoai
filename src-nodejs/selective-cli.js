import {main} from './selective.js';
const result=await main(process.argv[2]);if(!result.report.some(r=>r.probe))process.exitCode=1;
