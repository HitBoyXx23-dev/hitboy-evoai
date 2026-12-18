import * as fs from 'node:fs/promises';
import path from 'node:path';
export function createHarness(root, approve=async()=>false){
 root=path.resolve(root);
 async function safe(name){if(typeof name!=='string'||!name||path.isAbsolute(name)||name.includes(':'))throw Error('Relative workspace path required');const p=path.resolve(root,name);if(p!==root&&!p.startsWith(root+path.sep))throw Error('Outside workspace');let cur=root;for(const part of path.relative(root,p).split(path.sep).filter(Boolean)){cur=path.join(cur,part);try{if((await fs.lstat(cur)).isSymbolicLink())throw Error('Links not allowed');}catch(e){if(e.code!=='ENOENT')throw e;}}return p;}
 async function run(action){const {tool,args={}}=action;await fs.mkdir(root,{recursive:true});if((await fs.lstat(root)).isSymbolicLink())throw Error('Workspace link not allowed');
 if(tool==='list')return (await fs.readdir(await safe(args.path||'.'))).slice(0,100).join('\n');
 if(tool==='read'){const p=await safe(args.path);const h=await fs.open(p,'r');try{const b=Buffer.alloc(12000);const {bytesRead}=await h.read(b);return b.subarray(0,bytesRead).toString();}finally{await h.close();}}
 if(tool==='write'){const p=await safe(args.path);if(typeof args.content!=='string'||args.content.length>100000)throw Error('Invalid content');if(!await approve(`Write ${args.path}?`))return 'Denied';await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,args.content,{flag:'wx'});return 'Created '+args.path;}
 if(tool==='search'){const q=String(args.query||'').slice(0,200);if(!await approve(`Send search query to Wikipedia: ${q}?`))return 'Denied';const u=new URL('https://en.wikipedia.org/w/api.php');u.search=new URLSearchParams({action:'query',list:'search',srsearch:q,format:'json',srlimit:'4'});const r=await fetch(u,{signal:AbortSignal.timeout(12000),redirect:'error',headers:{'User-Agent':'NavuryxAI/0.5 (local research assistant)'}});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();return JSON.stringify(j.query.search.map(x=>({title:x.title,url:'https://en.wikipedia.org/?curid='+x.pageid,snippet:x.snippet.replace(/<[^>]*>/g,'')}))).slice(0,5000);}
 throw Error('Unknown tool');}
 return {run};
}
export function parseAction(s){try{const a=JSON.parse(s.trim());return typeof a.tool==='string'&&a.args&&typeof a.args==='object'?a:null;}catch{return null;}}
