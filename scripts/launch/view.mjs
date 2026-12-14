import {escape as e} from './story.mjs';
import fs from 'node:fs';
import path from 'node:path';
const platforms={
  behance:['Behance','Use the cover separately. Follow README.txt for the exact order.'],
  dribbble:['Dribbble','Lead with the motion edit or choose a single 4:3 shot.'],
  'product-hunt':['Product Hunt','Check product eligibility. Upload gallery images in order. Keep the first comment separate.'],
  instagram:['Instagram','Choose the vertical edit or select the numbered carousel slides.'],
  linkedin:['LinkedIn','Attach the PDF as a document and use the post as its introduction.'],
  x:['X','Attach the demo to the first post. Each numbered text file is a separate post.'],
  article:['Article','Edit the Markdown in your CMS. Choose the original URL before syndicating.'],
  github:['GitHub','Place preview.jpg next to the Markdown. Merge it with your existing README.'],
  youtube:['YouTube Shorts','Check the vertical video and description. Provide a separate title on upload.'],
};
export function viewer(s,info,dir){
  const cards=Object.entries(platforms).map(([key,[label,note]])=>{
    const items=info.files.filter(f=>f.file.startsWith(key+'/'));
    const pics=items.filter(f=>/\.(jpg|gif|mp4)$/i.test(f.file));
    const text=items.filter(f=>/\.(txt|md)$/i.test(f.file));
    const visual=pics.map(({file,alt},i)=>`<figure ${i?'hidden':''}>${file.endsWith('.mp4')?'<video playsinline preload="none" controls src="'+file+'"></video>':'<img loading="lazy" alt="'+e(alt)+'" src="'+file+'">'}<figcaption>${e(file)}</figcaption></figure>`).join('');
    return `<section id="${key}"><h2>${label}</h2><p>${note}</p>
    <div class="grid"><div>${key==='behance'?'<a class="primary" href="behance-preview.html">Open project mockup ↗</a>':''}
    ${key==='linkedin'?'<a href="linkedin/carousel.pdf"><img src="instagram/01.jpg" alt="Open the PDF carousel"></a>':''}
    ${visual}<div class="pills">${pics.map((f,i)=>'<button data-i="'+i+'" aria-pressed="'+(!i)+'">'+(f.file.endsWith('.mp4')?'▶ ':'')+(i+1)+'</button>').join('')}</div>
    <details><summary>Files (${items.length})</summary>${items.map(x=>'<a download href="'+x.file+'">'+e(path.basename(x.file))+' ↓</a>').join('')}</details></div>
    <div>${text.map(f=>`<div class="copy"><button>Copy</button><b>${e(path.basename(f.file))}</b><pre>${e(fs.readFileSync(path.join(dir,f.file),'utf8').trim())}</pre></div>`).join('')}</div></div></section>`;
  }).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(s.name)} — Launch kit</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f5f3ed;color:#171614;font:16px/1.45 system-ui}main{max-width:1180px;margin:auto;padding:40px 5%}h1,h2{font-size:clamp(38px,6vw,80px);letter-spacing:-.06em;line-height:1;margin:18px 0;overflow-wrap:anywhere}h2{font-size:36px}p{max-width:680px;color:#5a554d}nav,.pills{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0}nav{position:sticky;top:0;background:#f5f3ed;z-index:2;padding:12px 0}button,a{color:inherit;font:inherit;cursor:pointer}button,nav a,.primary{padding:8px 13px;text-decoration:none;border:1px solid #ccc7bc;border-radius:24px;background:transparent;font-size:14px}button:hover,nav a:hover,button[aria-pressed=true],.primary{background:#161616;color:white}section{border-top:1px solid #c3bdb1;padding:18px 0 42px;scroll-margin-top:130px}.grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:4vw}img,video{width:100%;max-height:62vh;object-fit:contain;display:block;background:#171614;border-radius:8px}figure{margin:0}figcaption,small,b{font:13px monospace}details a,.primary{display:block;width:fit-content;margin:9px 0}.copy{border-top:1px solid #d6d1c7;padding:12px 0}.copy button{float:right}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:16px/1.55 system-ui;max-height:430px;overflow:auto;clear:both}summary{cursor:pointer}@media(max-width:780px){.grid{grid-template-columns:100%;gap:20px}nav{position:static}section{scroll-margin-top:0}}</style>
<main><small>LOCAL PREVIEW / ${info.files.length} FILES / NOTHING POSTED</small><h1>${e(s.name)}</h1>
<p>${e(s.summary)}</p><a href="${e(s.url)}">${e(s.link)} ↗</a> &nbsp; <a href="alt-text.txt">Alt text</a> &nbsp; <a href="manifest.json">Manifest</a>
${info.review.map(t=>'<p>Review — '+e(t)+'</p>').join('')}
<nav>${Object.entries(platforms).map(([k,v])=>'<a href="#'+k+'">'+v[0]+'</a>').join('')}</nav>
${cards}</main><script>
document.querySelectorAll('.pills button').forEach(b=>b.onclick=()=>{const s=b.closest('section');s.querySelectorAll('video').forEach(v=>v.pause());s.querySelectorAll('figure').forEach((f,i)=>f.hidden=+b.dataset.i!==i);s.querySelectorAll('.pills button').forEach(v=>v.setAttribute('aria-pressed',v===b))});
document.querySelectorAll('.copy button').forEach(b=>b.onclick=async()=>{const t=b.parentNode.querySelector('pre');try{await navigator.clipboard.writeText(t.textContent);b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1600)}catch{const r=document.createRange();r.selectNodeContents(t);getSelection().removeAllRanges();getSelection().addRange(r);b.textContent='Select & copy'}})
</script></html>`;
}

export function mockup(s,info,dir,template){
  const list=info.files.filter(x=>x.file.startsWith('behance/')).map(x=>x.file).sort();
  const mods=[];
  for(const file of list){
    if(file.endsWith('README.txt')||file.endsWith('00-cover.jpg'))continue;
    if(file.endsWith('.txt'))mods.push({t:'<div class="bt"><p>'+e(fs.readFileSync(path.join(dir,file),'utf8'))+'</p></div>'});
    else if(file.endsWith('.mp4'))mods.push({v:file});
    else mods.push({p:file,alt:info.files.find(x=>x.file===file)?.alt||''});
  }
  const values={TITLE:e(s.title),AUTHOR:e(s.author||s.name),N:mods.length,V:mods.filter(m=>m.v||m.p?.endsWith('.gif')).length,
    COVER:'behance/00-cover.jpg',README:'behance/README.txt',MODS:JSON.stringify(mods).replaceAll('<','\\u003c')};
  return template.replace(/{{(\w+)}}/g,(_,k)=>values[k]);
}
