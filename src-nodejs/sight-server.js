import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
export async function startSight(){
 const token=randomBytes(24).toString('hex');
 const html=await readFile(new URL('./sight.html',import.meta.url));
 const server=http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Permissions-Policy','display-capture=(self), camera=(), microphone=()');
  if(req.method!=='GET'||req.url!=='/'+token){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; img-src blob: data:; connect-src 'none'; frame-ancestors 'none'");res.end(html);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 return {server,url:`http://127.0.0.1:${server.address().port}/${token}`};
}
if(process.argv[1] && import.meta.url===new URL('file:'+process.argv[1].replaceAll('\\','/')).href){const {url}=await startSight();console.log('Open this local URL in Edge or Chrome: '+url);}
