import {freemem,totalmem} from 'node:os';
export const GiB=2**30;
export function memoryPlan({free=freemem(),total=totalmem(),reserve=4*GiB}={}) {
 const headroom=Math.max(0,free-reserve);
 return {free,total,reserve,headroom,batchSize:16,contextSize:free>=12*GiB?2048:1024};
}
export function memoryWarning(free,reserve=4*GiB){return free<reserve;}
