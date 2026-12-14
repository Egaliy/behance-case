import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {step} from '../scripts/publish.mjs';
import {story,media} from '../scripts/launch/story.mjs';
import {drafts,splitThread} from '../scripts/launch/copy.mjs';
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'case-test-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.mkdirSync(root+'/behance');
 const files=['README.txt','02-text.txt','01-intro.mp4','00-cover.jpg'].map(n=>{
   const file='behance/'+n;
   fs.writeFileSync(root+'/'+file,'abc');
   return {file,bytes:3,sha256:createHash('sha256').update('abc').digest('hex')};
 });
 fs.writeFileSync(root+'/manifest.json',JSON.stringify({behance:{title:'Test',fields:['Web Design']},files}));
 return root;
}
test('draft stops, resumes into publish once and validates a receipt',t=>{
 const root=fixture(t);
 const run=(mode,...args)=>step(root,'artist',mode,...args);
 const advance=(mode,proof)=>run(mode,'ack',run(mode).token,proof);
 const id=run('draft').token;
 assert.throws(()=>advance('draft','other'));
 advance('draft','artist');
 assert.throws(()=>run('draft','ack',id,'again'));
 for(const action of ['create-or-reopen-draft','upload-one','insert-native-text','set-cover-and-details']){
   assert.equal(run('draft').action,action);advance('draft','mock observed');
 }
 assert.throws(()=>advance('draft','https://example.org/editor/1'));
 advance('draft','https://www.behance.net/portfolio/editor/123');
 advance('draft','compared two modules');
 assert.equal(run('draft').status,'draft');
 assert.equal(run('publish').action,'publish-once');
 const url='https://www.behance.net/gallery/123/test';
 advance('publish',url);
 assert.equal(run('publish').action,'verify-public-page');
 assert.throws(()=>advance('publish',url+'2'));
 advance('publish',url);
 assert.deepEqual(run('publish'),{status:'published',url});
});
test('modified bytes and path escapes stop the queue',t=>{
 const root=fixture(t);
 fs.writeFileSync(root+'/behance/02-text.txt','xyz');
 assert.throws(()=>step(root,'artist','publish','check'),/changed/);
 assert.throws(()=>media(root,'../case.jpg'));
 fs.symlinkSync(os.tmpdir(),root+'/outside.jpg');
 assert.throws(()=>media(root,'outside.jpg'));
 assert.throws(()=>step(root,'../other','draft'));
});
test('no need for a new config on a rendered case',t=>{
 const root=fixture(t);
 fs.mkdirSync(root+'/out/png',{recursive:true});
 fs.writeFileSync(root+'/out/png/M01-work.png','x');
 const c={site:{url:'https://portfolio.example'},brief:{name:'Sample',what:'Description'},modules:[{title:'Slide',body:'Text'}]};
 const s=story(root,c);
 assert.equal(s.scenes.length,1);
 assert.ok(drafts(s)['article/story.md'].includes('Slide'));
 assert.throws(()=>story(root,c,{url:'https://portfolio.example/?secret=key'}));
});
test('copy is reusable without appending a tool credit',t=>{
 const dir=fixture(t);
 const s=story(dir,{brief:{name:'Project',what:'Short'},site:{url:'https://project.example'}},{scenes:[{title:'First',src:'behance/00-cover.jpg'}]});
 const txt=Object.values(drafts(s)).join('\n');
 assert.doesNotMatch(txt,/Galiy|egor\.digital/);
 assert.ok(splitThread(['test '.repeat(200)]).every(t=>t.length<=260));
});
