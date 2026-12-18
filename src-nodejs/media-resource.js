// Serialize media jobs and release resident language weights before execution.
export function mediaResources(backends,release){
 let busy=false;
 return Object.fromEntries(Object.entries(backends).map(([area,backend])=>[area,async(prompt,options={})=>{
  if(options.signal?.aborted)throw Error('Cancelled');
  if(busy)throw Error('Another media request is running');
  busy=true;
  try{await release();if(options.signal?.aborted)throw Error('Cancelled');return await backend(prompt,options);}
  finally{busy=false;}
 }]));
}
