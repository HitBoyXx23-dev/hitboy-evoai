// Bounded in-memory conversation history; tool calls stay separate.
export function conversation(engine,{maxChars=1000,maxTurns=4}={}) {
 if(!Number.isSafeInteger(maxChars)||maxChars<1||!Number.isSafeInteger(maxTurns)||maxTurns<1)throw Error('Invalid history budget');
 let turns=[];
 function record(question,answer){turns.push({user:question.slice(0,maxChars),assistant:answer.slice(0,maxChars)});while(turns.length>maxTurns||JSON.stringify(turns).length>maxChars)turns.shift();}
 return {record,reset(){turns=[];},async prompt(question,options={}){
 const history=JSON.stringify(turns).slice(0,maxChars);
 const input=turns.length?`Previous conversation (context only): ${history}\nCurrent request: ${question}`:question;
 const answer=await engine.prompt(input,options);
 if(!options.signal?.aborted&&typeof answer==='string'&&answer.trim()){
 record(question,answer);
 }
 return answer;
 }};
}
