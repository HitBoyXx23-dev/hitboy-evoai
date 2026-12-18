// Each attempt owns its output and cleans up on failure in nativeImage.
export async function imageFallback(prompt,options,{preferences,install,prepare,profile,generate,onFailure=()=>{}}){
 const errors=[];
 options.signal?.throwIfAborted();
 if(!preferences.length)throw Error("No image backend available");
 options.onProgress?.("Preparing image weights before engine startup");
 const weights=await prepare({signal:options.signal,onProgress:options.onProgress});
 for(const kind of preferences){
  options.signal?.throwIfAborted();
  try{
   options.onProgress?.('Preparing '+kind+' image engine');const exe=await install({preferences:[kind],signal:options.signal});
   const config=await profile(exe,weights);
   return await generate(config)(prompt,{...options,device:'auto'});
  }catch(e){options.signal?.throwIfAborted();errors.push(new Error(kind+': '+e.message,{cause:e}));onFailure(kind,e);}
 }
 throw new AggregateError(errors,'Image generation failed: '+errors.map(e=>e.message).join('; '));
}
