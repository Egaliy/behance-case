// The browser agent operates Behance. This process is its durable single-action queue.
// No credentials, browser profiles, undocumented endpoints or API keys are used here.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {read} from './launch/story.mjs';

function assert(ok,message){if(!ok)throw Error(message)}
function fingerprint(value){return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex')}
function address(raw,live=false){
  const u=new URL(raw);
  assert(u.protocol==='https:' && ['behance.net','www.behance.net'].includes(u.host) &&
    !u.username&&!u.password && !u.search&&!u.hash && (live?/^\/gallery\/\d+(\/|$)/:/^\/(portfolio\/editor|gallery|project|editor)(\/|$)/).test(u.pathname),
    'Expected a clean Behance '+(live?'gallery':'project editor')+' URL');
  return u.href;
}
export function buildQueue(folder,account,mode){
  assert(/^[a-zA-Z0-9_.-]{1,80}$/.test(account||''),'Specify --account=handle (without @)');
  assert(['draft','publish'].includes(mode),'Use draft or publish');
  const dir=fs.realpathSync(folder),m=read(path.join(dir,'manifest.json'));
  const records=m.files.filter(f=>f.file.startsWith('behance/')).sort((a,b)=>a.file<b.file?-1:1);
  const cover=records.find(f=>f.file==='behance/00-cover.jpg');
  const notes=records.find(f=>f.file==='behance/README.txt');
  assert(cover&&notes&&m.behance?.title&&m.behance.fields?.length,'Rebuild kit with cover, title and creative fields');
  const modules=records.filter(f=>f!==cover&&f!==notes);
  assert(modules.length,'Empty project');
  assert(new Set(records.map(x=>x.file)).size===records.length,'Duplicate file');
  for(const r of records){
    assert(/^behance\/(?:README\.txt|\d\d-[\w.-]+\.(?:txt|mp4|jpg|gif)|\d\d\.jpg)$/.test(r.file),'Unexpected file '+r.file);
    const src=path.join(dir,r.file);
    assert(fs.realpathSync(src)===src&&fs.statSync(src).size===r.bytes&&r.bytes>0,'Unexpected source or size '+r.file);
  }
  const pointer=r=>({file:path.join(dir,r.file),sha256:r.sha256});
  const actions=[
    {action:'verify-account-and-find-existing-project',account,title:m.behance.title},
    {action:'create-or-reopen-draft',account},
    ...modules.map((r,i)=>({action:r.file.endsWith('.txt')?'insert-native-text':'upload-one',position:i+1,...pointer(r)})),
    {action:'set-cover-and-details',...pointer(cover),metadata:m.behance,notes:pointer(notes)},
    {action:'save-draft',expectedModules:modules.length},
    {action:'compare-saved-draft-with-preview',preview:path.join(dir,'behance-preview.html'),expectedModules:modules.length},
    ...(mode==='publish'?[{action:'publish-once',account,title:m.behance.title},{action:'verify-public-page',account,title:m.behance.title}]:[])
  ];
  return {id:fingerprint([account,m.behance,records]),mode,account,actions};
}
function verifyFile(item){
  if(!item?.file)return;
  const digest=crypto.createHash('sha256').update(fs.readFileSync(item.file)).digest('hex');
  assert(digest===item.sha256,'Files changed. Stop and compare the draft before continuing.');
}
export function step(folder,account,mode,cmd='next',token='',proof=''){
  const q=buildQueue(folder,account,mode);
  const file=path.join(folder,'.behance-'+account+'.json');
  const state=fs.existsSync(file)?read(file):{id:q.id,done:[]};
  assert(state.id===q.id,'This kit changed. Reconcile the previous draft or publication first.');
  const i=state.done.length, item=q.actions[i];
  if(cmd==='check'||item?.action==='publish-once')for(const a of q.actions){verifyFile(a);verifyFile(a.notes)}
  if(cmd==='check')return {id:q.id,mode,completed:i,actions:q.actions};
  if(!item)return {status:state.live?'published':'draft',url:state.live||state.draft};
  verifyFile(item);verifyFile(item.notes);
  const key=fingerprint([q.id,i,item.action]).slice(0,16);
  if(cmd==='ack'){
    assert(key===token,'Stale step. Inspect next again.');
    assert(proof.trim().length>=3 && proof.length<=500,'Supply a short observation or project URL');
    if(item.action==='verify-account-and-find-existing-project')assert(proof===account,'Wrong signed-in account');
    if(item.action==='save-draft')state.draft=address(proof);
    if(item.action==='publish-once'||item.action==='verify-public-page'){
      const url=address(proof,true);
      if(state.submitted)assert(url===state.submitted,'Different published project');
      if(item.action==='publish-once')state.submitted=url;else state.live=url;
    }
    state.done.push({step:item.action,proof,time:new Date().toISOString()});
    const tmp=file+'.'+process.pid;
    fs.writeFileSync(tmp,JSON.stringify(state,null,2),{flag:'wx',mode:0o600});fs.renameSync(tmp,file);
    return {saved:i+1,remaining:q.actions.length-i-1};
  }
  assert(cmd==='next','Expected check, next or ack');
  return {mode,number:i+1,total:q.actions.length,token:key,draft:state.draft,submitted:state.submitted,...item};
}
if(process.argv[1]&&fs.realpathSync(process.argv[1])===fs.realpathSync(new URL(import.meta.url))){
  const [dir,...args]=process.argv.slice(2);
  const option=(key,def)=>args.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??def;
  const [cmd,token,proof]=args.filter(a=>!a.startsWith('--'));
  try{console.log(JSON.stringify(step(dir,option('account'),option('mode','draft'),cmd,token,proof),null,2))}
  catch(err){console.error(err.message);process.exitCode=1}
}
