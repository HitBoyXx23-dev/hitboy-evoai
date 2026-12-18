import {matvec,expertForward} from './expert.js';
// CPU reference bridge: trainable input/output projections around a frozen expert.
export function bridge({input,output,sourceWidth,targetWidth,inner,weights}){
 if(input.length!==sourceWidth*targetWidth||output.length!==targetWidth*sourceWidth)throw Error('Bridge shape mismatch');
 return {input,output,sourceWidth,targetWidth,inner,weights,forward(x){if(x.length!==targetWidth)throw Error('Input shape mismatch');return matvec(output,expertForward(weights,matvec(input,x,sourceWidth),inner),targetWidth);},features(x){return expertForward(weights,matvec(input,x,sourceWidth),inner);}};
}
export function trainOutput(model,samples,{epochs=100,rate=.01}={}){
 if(!samples.length||!Number.isInteger(epochs)||epochs<1||!Number.isFinite(rate)||rate<=0)throw Error('Invalid training options');
 let loss;
 for(let e=0;e<epochs;e++){loss=0;for(const {x,y} of samples){if(x.length!==model.targetWidth||y.length!==model.targetWidth)throw Error('Sample shape mismatch');const h=model.features(x),p=matvec(model.output,h,model.targetWidth);for(let r=0;r<y.length;r++){const d=p[r]-y[r];loss+=d*d;for(let c=0;c<h.length;c++)model.output[r*h.length+c]-=rate*d*h[c];}}loss/=samples.length*model.targetWidth;if(!Number.isFinite(loss))throw Error('Training diverged');}return loss;
}
export function sparseForward(x,experts,scores,k){if(scores.length!==experts.length||!Number.isInteger(k)||k<1||k>experts.length||!scores.every(Number.isFinite))throw Error('Invalid routing');const chosen=scores.map((s,i)=>({s,i})).sort((a,b)=>b.s-a.s||a.i-b.i).slice(0,k);const norm=chosen.reduce((a,b)=>a+Math.exp(b.s-chosen[0].s),0);const out=new Float32Array(x.length);for(const {s,i} of chosen){const y=experts[i].forward(x);if(y.length!==x.length)throw Error('Expert output mismatch');const w=Math.exp(s-chosen[0].s)/norm;for(let j=0;j<out.length;j++)out[j]+=w*y[j];}return {out,selected:chosen.map(v=>v.i)};}
