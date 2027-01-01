import {freemem,totalmem} from 'node:os';
export const GiB=2**30;
const MiB=2**20;

// Keep a proportional reserve on low-memory devices instead of requiring 4 GiB
// before any model can start. The router independently enforces parameter tiers.
export function memoryPlan({free=freemem(),total=totalmem(),reserve=Math.min(4*GiB,Math.max(512*MiB,total*0.18))}={}) {
 if(!Number.isFinite(free)||!Number.isFinite(total)||!Number.isFinite(reserve)||free<0||total<=0||reserve<0) {
  throw new Error('Invalid memory measurements');
 }
 const headroom=Math.max(0,free-reserve);
 const batchSize=headroom>=24*GiB?32:headroom>=12*GiB?16:headroom>=6*GiB?8:4;
 const contextSize=total<=2*GiB?512:headroom>=24*GiB?4096:headroom>=10*GiB?2048:1024;
 return {free,total,reserve,headroom,batchSize,contextSize};
}
export function memoryWarning(free,reserve=Math.min(4*GiB,Math.max(512*MiB,totalmem()*0.18))){return free<reserve;}
