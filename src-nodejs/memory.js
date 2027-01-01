import {freemem,totalmem} from 'node:os';
export const GiB=2**30;

// Reserve memory for the OS, native runtime, tokenizer, and other applications.
// Batch/context recommendations use remaining headroom rather than total RAM.
export function memoryPlan({free=freemem(),total=totalmem(),reserve=4*GiB}={}) {
 if(!Number.isFinite(free)||!Number.isFinite(total)||!Number.isFinite(reserve)||free<0||total<=0||reserve<0) {
  throw new Error('Invalid memory measurements');
 }
 const headroom=Math.max(0,free-reserve);
 const batchSize=headroom>=24*GiB?32:headroom>=12*GiB?16:headroom>=6*GiB?8:4;
 const contextSize=headroom>=24*GiB?4096:headroom>=10*GiB?2048:1024;
 return {free,total,reserve,headroom,batchSize,contextSize};
}
export function memoryWarning(free,reserve=4*GiB){return free<reserve;}
