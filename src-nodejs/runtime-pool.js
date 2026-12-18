// Keep one model/context resident. Never hold two full models in memory.
export function runtimePool(load){
 let current,key;
 async function close(){const old=current;current=undefined;key=undefined;if(old){try{await old.context.dispose();}finally{await old.loaded.dispose();}}}
 return {async acquire(id){if(current&&key===id)return current;await close();current=await load(id);key=id;return current;},close};
}
