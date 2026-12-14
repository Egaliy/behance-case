// Assemble the public, local-only screenshot editor with the bundled sample.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const sample=path.join(root,'examples/egor-digital');
const kit=path.resolve(process.argv[2]||path.join(sample,'out/launch'));
const out=path.join(kit,'playground');
fs.mkdirSync(path.join(out,'media'),{recursive:true});
for(const name of ['index.html','editor.js'])fs.copyFileSync(path.join(root,'playground',name),path.join(out,name));
for(const v of ['portrait','gallery','objects','globe']){
  const src=path.join(sample,'clips',v+'.mp4');
  fs.copyFileSync(src,path.join(out,'media',v+'.mp4'));
  execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y','-ss','1.3','-i',src,'-frames:v','1','-q:v','2',path.join(out,'media',v+'.jpg')]);
}
for(const [f,n] of Object.entries({'x/demo.mp4':'film.mp4','x/cover.jpg':'poster.jpg','linkedin/carousel.pdf':'slides.pdf','instagram/reel.mp4':'vertical.mp4','dribbble/shot.mp4':'shot.mp4'}))
  fs.copyFileSync(path.join(kit,f),path.join(out,'media',n));
const local=fs.readFileSync(path.join(out,'index.html'),'utf8')
  .replace('href="preview.html"','href="../behance-preview.html"').replace('14-module Behance mockup','Behance mockup').replace('<link rel="icon" href="../favicon.svg">','');
fs.writeFileSync(path.join(out,'index.html'),local);
console.log('Open',path.join(out,'index.html'));

const home=path.join(kit,'index.html');
const content=fs.readFileSync(home,'utf8');
if(!content.includes('href="playground/index.html"'))fs.writeFileSync(home,content.replace('<a href="alt-text.txt">','<a href="playground/index.html">Remix a screenshot ↗</a> &nbsp; <a href="alt-text.txt">'));
