export function route(models, prompt, budget=8) {
 const task=/\b(code|javascript|debug|function|programming|typescript)\b/i.test(prompt)?'code':/\b(math|equation|calculate|proof)\b/i.test(prompt)?'math':'general';
 const eligible=models.filter(m=>m.weightGB<=budget && m.tasks.includes(task));
 if(!eligible.length) throw Error(`No ${task} model fits ${budget} GB weight budget`);
 return eligible.sort((a,b)=>b.parametersB-a.parametersB)[0];
}
