import {modelMemoryPolicy} from './quality.js';

export function route(models,prompt,budget=8,memory={}) {
 const policy=modelMemoryPolicy(memory);
 const task=/\\b(code|javascript|debug|function|programming|typescript)\\b/i.test(prompt)?'code':/\\b(math|equation|calculate|proof)\\b/i.test(prompt)?'math':'general';
 const eligible=models.filter(m=>Number.isFinite(m.parametersB)&&m.parametersB>=policy.minParametersB&&m.parametersB<policy.maxParametersB&&m.weightGB<=budget&&m.tasks.includes(task));
 if(!eligible.length)throw Error('No '+policy.tier+' '+task+' model fits '+budget+' GB weight budget. Models must be '+(policy.tier==='under-1b'?'below 1B parameters':'at least 1B parameters')+' for this host.');
 return eligible.sort((a,b)=>b.parametersB-a.parametersB)[0];
}
