import {stat,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
export async function findLocal(model){
 const paths=JSON.parse(await readFile('installed.json','utf8').catch(()=> '{}'));
 const candidates=[model.id==='core-small'?process.env.MODEL_PATH:null,paths[model.id],resolve('models',model.filename)].filter(Boolean);
 for(const path of candidates){const s=await stat(path).catch(()=>null);if(s?.isFile()&&s.size>1e9)return resolve(path);}
 return null;
}
