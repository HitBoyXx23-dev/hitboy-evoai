// Bounded candidate verification. Scores must come from an independent verifier.
export async function reflex({generate,verify,maxAttempts=3,target=0.9}) {
 if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>8||!Number.isFinite(target)||target<0||target>1)throw Error('Invalid reflex budget');
 let best=null;const attempts=[];
 for(let i=0;i<maxAttempts;i++){
 const output=await generate({attempt:i,previous:best?.output});
 const score=await verify(output);
 if(!Number.isFinite(score)||score<0||score>1)throw Error('Invalid verifier score');
 attempts.push(score);if(!best||score>best.score)best={output,score};if(score>=target)break;
 }
 return {...best,attempts,verifiedTarget:best.score>=target};
}
