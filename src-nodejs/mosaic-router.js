// Supervised linear router over numerical representations, not token IDs.
export function createRouter(width,count,weights){
 if(!Number.isSafeInteger(width)||width<1||!Number.isSafeInteger(count)||count<1||width*count>4_000_000)throw Error('Invalid router dimensions');
 const w=Float32Array.from(weights??new Float32Array(width*count));
 if(w.length!==width*count||!w.every(Number.isFinite))throw Error('Invalid router weights');
 function scores(x){if(x.length!==width||!x.every(Number.isFinite))throw Error('Invalid representation');return Array.from({length:count},(_,i)=>{let s=0;for(let j=0;j<width;j++)s+=w[i*width+j]*x[j];return s;});}
 function train(samples,{epochs=20,rate=.05}={}){if(!samples.length||!Number.isInteger(epochs)||epochs<1||epochs>1000||!Number.isFinite(rate)||rate<=0)throw Error('Invalid training options');for(const {x,label} of samples){scores(x);if(!Number.isInteger(label)||label<0||label>=count)throw Error('Invalid label');}let loss=0;for(let e=0;e<epochs;e++){loss=0;for(const {x,label} of samples){const s=scores(x),m=Math.max(...s),p=s.map(v=>Math.exp(v-m)),z=p.reduce((a,b)=>a+b,0);loss+=Math.log(z)+m-s[label];for(let i=0;i<count;i++)for(let j=0;j<width;j++)w[i*width+j]-=rate*(p[i]/z-(i===label?1:0))*x[j];if(!w.every(Number.isFinite))throw Error('Nonfinite router weights');}}return loss/samples.length;}
 return {scores,train,export:()=>({width,count,weights:Array.from(w)})};
}
export async function routedForward(engine,router,x,entries,k=1){return engine.forward(x,entries,router.scores(x),k);}
