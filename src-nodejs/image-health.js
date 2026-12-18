import {statfs} from 'node:fs/promises';
export async function checkImageSpace(directory,bytes,{inspect=statfs,reserve=1024**3}={}){
 if(!Number.isSafeInteger(bytes)||bytes<0||!Number.isSafeInteger(reserve)||reserve<0)throw Error('Invalid storage requirement');
 const info=await inspect(directory,{bigint:true});
 const available=BigInt(info.bavail)*BigInt(info.bsize);
 if(available<BigInt(bytes)+BigInt(reserve))throw Error('Insufficient disk space for image weights: need '+Math.ceil((bytes+reserve)/2**20)+' MiB including reserve');
 return available;
}
