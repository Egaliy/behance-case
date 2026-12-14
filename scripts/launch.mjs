import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {launch} from './lib/browser.mjs';
import {read,story,media} from './launch/story.mjs';
import {drafts} from './launch/copy.mjs';
import {frame,pdf} from './launch/art.mjs';
import {posters,cut} from './launch/video.mjs';
import {viewer,mockup} from './launch/view.mjs';

const argv=process.argv.slice(2);
if(!argv[0]||argv.includes('--help')){
  console.log('node scripts/launch.mjs <case-dir> [--stills] [--story=launch.json] [--out=folder]');
  process.exit(argv.length?0:1);
}
const root=fs.realpathSync(argv[0]);
const flag=(name,def)=>argv.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=')||def;
const config=path.resolve(root,flag('story','launch.json'));
const dest=path.resolve(flag('out',path.join(root,'out/launch')));
const c=read(path.join(root,'case.json'));
if(!fs.existsSync(config)&&argv.some(x=>x.startsWith('--story=')))throw Error('Missing '+config);
const s=story(root,c,fs.existsSync(config)?read(config):{});
if(fs.existsSync(dest))throw Error('Folder already exists. Preserve edits by choosing --out=another-folder');
fs.mkdirSync(path.dirname(dest),{recursive:true});
const dir=fs.mkdtempSync(path.join(path.dirname(dest),'.kit-'));
const tmp=fs.mkdtempSync(path.join(dir,'.render-'));
const file=f=>{const target=path.join(dir,f);fs.mkdirSync(path.dirname(target),{recursive:true});return target};
const put=(f,t)=>fs.writeFileSync(file(f),t.trim()+'\n');
const copy=(src,f)=>fs.copyFileSync(src,file(f));
const pad=i=>String(i+1).padStart(2,'0');
const records=[];
let browser;
try{
  const texts=drafts(s);
  for(const [f,t] of Object.entries(texts))put(f,t);
  const pics=posters(s,tmp);
  browser=await launch();
  const page=await browser.newPage({deviceScaleFactor:1});
  await page.route('**/*',r=>r.abort());
  async function still(i,w,h,f){
    await frame(page,s,s.scenes[i],i,w,h,pics[i]);
    await page.screenshot({path:file(f),type:'jpeg',quality:94});
    records.push({file:f,width:w,height:h,alt:s.scenes[i].alt});
  }
  const slides=[], source=path.join(root,'out/upload');
  const original=!s.separate && fs.existsSync(path.join(source,'00-cover.jpg'));
  for(const [i,scene] of s.scenes.entries()){
    const slide='instagram/'+pad(i)+'.jpg';
    console.log('Composing',pad(i),scene.title);
    await still(i,1080,1350,slide);slides.push(file(slide));
    await still(i,1270,760,'product-hunt/'+pad(i)+'.jpg');
    await still(i,1600,1200,'dribbble/'+pad(i)+'.jpg');
    if(!original)await still(i,2800,2000,'behance/'+pad(i)+'.jpg');
  }
  await still(0,1600,900,'x/cover.jpg');
  await still(0,1200,630,'article/cover.jpg');
  copy(file('x/cover.jpg'),'github/preview.jpg');
  await still(0,1280,720,'youtube/thumbnail.jpg');
  await pdf(page,slides,file('linkedin/carousel.pdf'));
  if(original){
    for(const name of fs.readdirSync(source).sort()){
      if(/^(?:\d\d-[\w.-]+\.(?:jpg|gif|mp4|txt)|README\.txt)$/i.test(name)){
        const rel='out/upload/'+name;
        copy(name.endsWith('.txt')?safeText(rel):media(root,rel),'behance/'+name);
      }
    }
  }else{
    put('behance/00-text.txt',[s.title,s.summary,s.credits,s.url].filter(Boolean).join('\n\n'));
    await still(0,1616,1264,'behance/00-cover.jpg');
    put('behance/README.txt',[s.title,s.summary,s.url,s.credits,'Use 00 as the cover. Add the motion edit first if present, then the native text block and numbered images. This is a short gallery. For the full case run the Behance pipeline.'].join('\n\n'));
  }
  if(!argv.includes('--stills')){
    console.log('Rendering vertical and landscape films');
    const render=async(f,w,h,n=s.scenes.length)=>{
      await cut(page,s,tmp,pics,file(f),w,h,n);
      records.push({file:f,width:w,height:h,seconds:n*3});
    };
    await render('instagram/reel.mp4',1080,1920);
    await render('x/demo.mp4',1600,900);
    await render('dribbble/shot.mp4',1600,1200,Math.min(4,s.scenes.length));
    copy(file('instagram/reel.mp4'),'youtube/short.mp4');
    if(!original)copy(file('x/demo.mp4'),'behance/00-film.mp4');
  }else s.warnings.push('Still-only run. New video edits were skipped.');
  await browser.close();browser=null;
  fs.rmSync(tmp,{recursive:true});
  put('alt-text.txt',s.scenes.map((scene,i)=>pad(i)+'  '+scene.alt+'\n'+scene.title+' — '+scene.body).join('\n\n'));
  const files=[];
  for(const folder of fs.readdirSync(dir).sort()){
    if(!fs.statSync(file(folder)).isDirectory())continue;
    for(const n of fs.readdirSync(file(folder)).sort()){
      const f=folder+'/'+n, meta=records.find(x=>x.file===f);
      const hash=createHash('sha256');
      for await (const chunk of fs.createReadStream(file(f)))hash.update(chunk);
      files.push({file:f,bytes:fs.statSync(file(f)).size,sha256:hash.digest('hex'),...meta});
    }
  }
  const behance={title:s.title,description:[s.summary,s.credits,s.url].filter(Boolean).join('\n\n'),
    fields:s.separate?['Interaction Design','Web Design']:c.post?.fields||['Web Design'],
    tags:s.separate?s.tech:c.post?.tags||[],tools:s.separate?s.tech:c.post?.tools||s.tech,spacing:0,background:s.paper};
  const info={version:1,behance,project:s.name,source:s.url,author:s.author,originalBehance:original,review:s.warnings,files};
  put('manifest.json',JSON.stringify(info,null,2));
  put('behance-preview.html',mockup(s,info,dir,fs.readFileSync(new URL('../templates/viewer.html',import.meta.url),'utf8')));
  put('index.html',viewer(s,info,dir));
  fs.renameSync(dir,dest);
  console.log(files.length,'files. Open',path.join(dest,'index.html'));
  for(const w of s.warnings)console.warn('Review:',w);
}finally{
  if(browser)await browser.close();
  if(fs.existsSync(dir))fs.rmSync(dir,{recursive:true,force:true});
}
function safeText(rel){
  const dest=fs.realpathSync(path.join(root,rel));
  if(!dest.startsWith(root+path.sep))throw Error('Text file outside case');
  return dest;
}
