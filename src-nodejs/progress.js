const DECIMAL=1000;
export function formatBytes(bytes){
 if(!Number.isFinite(bytes)||bytes<0)throw Error('Byte count must be a non-negative number');
 if(bytes<DECIMAL)return bytes+' B';
 const units=['kB','MB','GB','TB'];
 let value=bytes,unit=-1;
 do{value/=DECIMAL;unit++;}while(value>=DECIMAL&&unit<units.length-1);
 const digits=value>=100?0:value>=10?1:2;
 return value.toFixed(digits)+' '+units[unit];
}
export function formatProgressBar(percent,width=24){
 const safe=Math.max(0,Math.min(100,Number(percent)||0));
 const filled=Math.round(width*safe/100);
 return '['+'#'.repeat(filled)+'-'.repeat(width-filled)+']';
}
export function formatDownloadProgress({filename,downloadedBytes=0,totalBytes=0,percent=0}){
 const ratio=totalBytes>0?Math.max(0,Math.min(100,downloadedBytes/totalBytes*100)):percent;
 return formatProgressBar(ratio)+' '+ratio.toFixed(1)+'%  '+formatBytes(downloadedBytes)+' / '+formatBytes(totalBytes)+'  '+filename;
}
let lastNonTtyBucket=new Map();
export function renderDownloadProgress(event){
 if(!event||typeof event!=='object')return;
 if(event.type==='start'){
  console.log('Installing '+event.id+' ('+formatBytes(event.totalBytes)+'); first use only. Source: '+event.repo);
  lastNonTtyBucket.set(event.filename,-1);
  return;
 }
 const line=formatDownloadProgress(event);
 if(process.stdout.isTTY){
  process.stdout.write('\\r\\x1b[2K'+line);
  if(event.type==='done'){process.stdout.write('\\n');lastNonTtyBucket.delete(event.filename);}
  return;
 }
 const bucket=Math.floor((event.percent??0)/10);
 const previous=lastNonTtyBucket.get(event.filename)??-1;
 if(event.type==='done'||bucket>previous){
  console.log(line);
  lastNonTtyBucket.set(event.filename,bucket);
 }
 if(event.type==='done')lastNonTtyBucket.delete(event.filename);
}
