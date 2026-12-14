import fs from 'node:fs';
import {escape as e} from './story.mjs';

const contrast = hex => {
  const linear=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722>.179?'#0d0d0d':'#ffffff';
};
export const data = file=>'data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64');
const number=n=>String(n).padStart(2,'0');

export async function frame(page,story,scene,index,w,h,poster,overlay=false) {
  const tall=h>w*1.55, wide=w/h>1.5, landscape=w>h, first=index===0;
  const bg=first?story.accent:[story.paper,'#f6f4ee',story.paper,story.accent][(index-1)%4];
  const fg=contrast(bg), gap=Math.round(w*.055);
  // The video layer and image preview share exactly the same even-pixel window.
  const even=n=>Math.floor(n/2)*2;
  const box={x:even(w*(wide?.46:.046)),y:even(h*(wide?.115:tall?.335:landscape?.30:.335)),
    w:even(w*(wide?.49:.908)),h:even(h*(wide?.77:tall?.365:landscape?.55:.475))};
  const title=scene.title;
  const style=`*{box-sizing:border-box}body{margin:0;background:${bg};color:${fg};font-family:"${story.font}",Arial,sans-serif;width:${w}px;height:${h}px;overflow:hidden}
    header,footer{position:absolute;left:${gap}px;width:${wide?'36%':'89%'};display:flex;align-items:center;justify-content:space-between;gap:1em;font:600 ${Math.round(w*(wide?.014:.022))}px/1.15 'SFMono-Regular',monospace}
    header{top:${tall?10:5}%;padding-bottom:.7em;border-bottom:2px solid currentColor}
    header div{display:flex;align-items:center;gap:.5em;max-width:77%}
    header b{flex-shrink:0;display:block;width:1.35em;height:1em;background:repeating-linear-gradient(90deg,currentColor 0 18%,transparent 18% 30%);transform:skew(-18deg)}
    h1{margin:0;position:absolute;left:${gap}px;top:${wide?22:tall?16:landscape?12:11}%;width:${wide?36:89}%;font-weight:600;font-size:${Math.round(w*(wide?.057:landscape?.067:.102))}px;letter-spacing:-.062em;line-height:.98;text-wrap:balance;overflow-wrap:anywhere}
    figure{margin:0;position:absolute;left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;background:${story.paper};overflow:hidden}
    img{width:100%;height:100%;object-fit:contain}
    footer{bottom:${tall?14:5}%;align-items:flex-end;font:500 ${Math.round(w*(wide?.018:landscape?.019:.028))}px/1.25 "${story.font}",Arial,sans-serif;letter-spacing:-.025em}
    footer span{max-width:${wide?100:88}%;overflow-wrap:anywhere}footer i{font-style:normal;font-size:1.6em}
    .window{position:absolute;inset:0;background:transparent}
    `;
  const caption=scene.body||story.link;
  await page.setViewportSize({width:w,height:h});
  await page.setContent(`<!doctype html><meta charset=utf-8><style>${style}</style>
    <header><div><b></b><span>${e(story.name)}</span></div><span>${number(index+1)} / ${number(story.scenes.length)}</span></header>
    <h1>${e(title)}</h1><figure><img src="${data(poster)}"></figure>
    <footer><span>${e(caption)}</span><i>${index===story.scenes.length-1?'↗':'→'}</i></footer>`);
  await page.evaluate(async({box,wide,tall,h,w})=>{
    await document.fonts.ready; await document.images[0].decode();
    for(const [sel,height] of [['header',h*.06],['h1',wide?h*.46:box.y-document.querySelector('h1').offsetTop-h*.017],['footer',wide?h*.23:h*(tall?.134:.112)]]){
      const el=document.querySelector(sel);
      let size=parseFloat(getComputedStyle(el).fontSize);
      while((el.offsetHeight>height||el.scrollWidth>el.offsetWidth+1)&&size>w*.011)el.style.fontSize=(--size)+'px';
      if(el.offsetHeight>height||el.scrollWidth>el.offsetWidth+1)throw Error('Shorten '+sel+' text: '+el.innerText.slice(0,48));
    }
  },{box,wide,tall,h,w});
  if(overlay)await page.evaluate(()=>document.querySelector('figure').style.visibility='hidden');
  return box;
}

export async function pdf(page,images,dest) {
  await page.setContent(`<!doctype html><title>Project slides</title><style>@page{size:810px 1012.5px;margin:0}body{margin:0}img{display:block;width:810px;height:1012px;break-after:page}img:last-child{break-after:auto}</style>`+
    images.map(img=>'<img src="'+data(img)+'">').join(''));
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await page.pdf({path:dest,preferCSSPageSize:true,printBackground:true});
}
