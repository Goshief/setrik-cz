#!/usr/bin/env node
// Read-only project intelligence. No network, AI, or runtime dependencies.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
const git=(args,opts={})=>execFileSync('git',args,{maxBuffer:64*1024*1024,...opts});
const root=git(['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
process.chdir(root);
const args=process.argv.slice(2);
const cmd=args.shift()||'map';
const safe=p=>!p.split('/').some(s=>/^(?:\.env(?:\.|$)|\.dev\.vars(?:\.|$)|node_modules$|\.next$|parser$|\.git$|\.vercel$)/i.test(s))&&!/\.(?:pem|key|p12|pfx|crt|sql\.gz)$/i.test(p);
const source=p=>/^(?:src|scripts|workers)\//.test(p)&&/\.[cm]?[jt]sx?$/.test(p);
const rows=git(['ls-files','--stage','-z'],{encoding:'utf8'}).split('\0').filter(Boolean).map(s=>{const i=s.indexOf('\t');const [mode,sha,stage]=s.slice(0,i).split(' ');return {path:s.slice(i+1),sha,mode,stage};}).filter(x=>x.stage==='0'&&safe(x.path));
const paths=new Set(rows.map(x=>x.path));
const cachePath=resolve(root,git(['rev-parse','--git-path','setrik-intelligence-v1.json'],{encoding:'utf8'}).trim());
let old={};
try{old=JSON.parse(readFileSync(cachePath,'utf8')).blobs||{};}catch{/* cold cache */}
const blobs=Object.create(null), imports=new Map();
let read=0,reused=0;
function scan(s){
  const found=new Set();
  // Heuristic static imports, re-exports, literal require/import. Not a compiler graph.
  const re=/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"\r\n]+)['"]/g;
  for(const m of s.matchAll(re))if(m[1].startsWith('.')||m[1].startsWith('@/'))found.add(m[1]);
  return [...found].sort();
}
function target(p,s){
 const base=s.startsWith('@/')?'src/'+s.slice(2):posix.normalize(posix.join(posix.dirname(p),s));
 for(const candidate of [base,...['.ts','.tsx','.js','.jsx','.mjs','.cjs','.json','.css'].map(e=>base+e),...['ts','tsx','js','jsx'].map(e=>base+'/index.'+e),base.replace(/\.js$/,'.ts')])if(paths.has(candidate))return candidate;
 return null;
}
function index(){
 for(const x of rows.filter(x=>source(x.path)&&x.mode.startsWith('100'))){
  let specs=blobs[x.sha]||old[x.sha];
  if(Array.isArray(specs)&&specs.every(s=>typeof s==='string'))reused++;
  else{specs=scan(git(['cat-file','blob',x.sha],{encoding:'utf8'}));read++;}
  blobs[x.sha]=specs;
  imports.set(x.path,[...new Set(specs.map(s=>target(x.path,s)).filter(Boolean))].sort());
 }
 mkdirSync(dirname(cachePath),{recursive:true});
 const tmp=cachePath+'.'+process.pid+'.tmp';
 writeFileSync(tmp,JSON.stringify({version:1,blobs}),{mode:0o600});
 renameSync(tmp,cachePath);
}
const output=x=>console.log(JSON.stringify(x,null,2));
const stats=()=>({tracked:rows.length,sourceFiles:imports.size,blobsRead:read,blobsReused:reused});
if(cmd==='changed'){
 const base=args[0]||'HEAD';
 const sha=git(['rev-parse','--verify','--end-of-options',base+'^{commit}'],{encoding:'utf8'}).trim();
 const changed=git(['diff','--name-only','-z',sha,'--'],{encoding:'utf8'}).split('\0').filter(p=>p&&safe(p));
 output({base:sha,trackedChanges:[...new Set(changed)].sort(),note:'Untracked files excluded; index/map describes staged content, not unstaged edits.'});
}else if(cmd==='find'){
 const terms=args.map(s=>s.toLowerCase()).filter(Boolean);
 if(!terms.length)throw Error('Usage: find term [term...]');
 const matches=rows.map(x=>({path:x.path,score:terms.filter(t=>x.path.toLowerCase().includes(t)).length})).filter(x=>x.score).sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path));
 output({total:matches.length,paths:matches.slice(0,30).map(x=>x.path),limit:30});
}else if(cmd==='map'||cmd==='deps'||cmd==='stats'){
 index();
 if(cmd==='stats')output(stats());
 if(cmd==='map'){
  const groups={};
  for(const x of rows){const p=x.path.split('/');const key=p.length>2?p.slice(0,2).join('/'):p.length===2?p[0]:'.';groups[key]=(groups[key]||0)+1;}
  output({scope:'Git index; tracked paths only',...stats(),groups,entrypoints:['AGENTS.md','docs/','src/app/','.github/workflows/']});
 }
 if(cmd==='deps'){
  const p=args[0];
  if(!p||!paths.has(p))throw Error('Provide an exact tracked file path from find');
  const reverse=[...imports].filter(([,v])=>v.includes(p)).map(([k])=>k).sort();
  output({path:p,imports:imports.get(p)||[],usedBy:reverse.slice(0,30),usedByTotal:reverse.length,limitations:'Static literal local imports only; inspect runtime/dynamic links separately.',...stats()});
 }
}else throw Error('Commands: map, find, deps, changed, stats');
