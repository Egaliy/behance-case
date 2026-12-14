'use strict';
(() => {
 const $=id=>document.getElementById(id), canvas=$('canvas'), g=canvas.getContext('2d');
 const formats=[['X',1600,900],['Instagram',1080,1350],['Stories',1080,1920],['Dribbble',1600,1200],['Product Hunt',1270,760],['Behance',1616,1264],['OG',1200,630]];
 const samples=[
  ['portrait','One website. A whole launch kit.','An open-source skill by Egor Galiy.'],
  ['gallery','Record the interaction.','A curved gallery, captured frame by frame.'],
  ['objects','Focus on the details.','A chrome sculpture from the after-hours section.'],
  ['globe','Show the gesture.','Drag the globe to see where people visit from.']
 ];
 let active=0,idx=0,media,clip,raf,serial=0;
 function fit(str,x,y,width,height,size,bold=false){
   let rows;
   do{
     g.font=(bold?'bold ':'')+size+'px Arial, sans-serif';
     g.letterSpacing=-(bold ? .045 : .012)*size+'px';rows=[''];
     for(const word of str.trim().split(/\s+/)){
       const line=(rows.at(-1)+' '+word).trim();
       if(g.measureText(line).width>width&&rows.at(-1))rows.push(word);else rows[rows.length-1]=line;
     }
     if(rows.length*size*1.06<=height && rows.every(t=>g.measureText(t).width<=width))break;
     size-=2;
   }while(size>10);
   rows.forEach((t,i)=>g.fillText(t,x,y+i*size*1.05,width));
 }
 function draw(){
   const [,w,h]=formats[active],wide=w/h>1.5,tall=h/w>1.5;
   const base=$('color').value;
   const [r,b,c]=base.slice(1).match(/../g).map(v=>parseInt(v,16));
   g.fillStyle=base;g.fillRect(0,0,w,h);g.fillStyle=r*.299+b*.587+c*.114>145?'#0d0d0d':'#ffffff';
   const x=.055*w,tw=(wide?.365:.89)*w,top=h*(tall?.10:.05);
   g.textBaseline='top';
   for(let i=0;i<4;i++)g.fillRect(x+i*w*.009,top,w*.006,w*.019);
   fit($('name').value,x+.05*w,top,tw*.72,w*.04,w*(wide?.017:.023),true);
   g.fillRect(x,top+w*.038,tw,Math.max(2,w*.0012));
   const headY=top+w*.065;
   const bx=w*(wide?.465:.05),by=h*(wide?.105:tall?.34:.335),bw=w*(wide?.49:.90),bh=h*(wide?.79:tall?.365:.47);
   fit($('headline').value,x,headY,tw,(wide?h*.68:by-h*.017)-headY,w*(wide?.061:.107),true);
   fit($('caption').value,x,h*(wide?.75:tall?.746:.845),tw,h*(wide?.176:tall?.123:.12),w*(wide?.021:.03));
   g.fillStyle='#0c0b0b';g.fillRect(bx,by,bw,bh);
   if(media){
     const mw=media.videoWidth||media.naturalWidth,mh=media.videoHeight||media.naturalHeight;
     if(mw&&mh){const ratio=Math.min(bw/mw,bh/mh);g.drawImage(media,bx+(bw-mw*ratio)/2,by+(bh-mh*ratio)/2,mw*ratio,mh*ratio)}
   }
 }
 function choose(i){
   active=i;const [,w,h]=formats[i];canvas.width=w;canvas.height=h;
   $('size').textContent=w+' × '+h;
   [...$('formats').children].forEach((el,j)=>el.setAttribute('aria-pressed',i===j));draw();
 }
 formats.forEach(([label],i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>choose(i);$('formats').append(b)});
 for(const hex of ['#ff7a1a','#f4f0e8','#131313','#96baff','#dbef6c']){
   const b=document.createElement('button');b.className='swatch';b.style.background=hex;b.setAttribute('aria-label','Use '+hex);b.onclick=()=>{$('color').value=hex;draw()};$('colors').append(b);
 }
 function stop(){cancelAnimationFrame(raf);if(clip)clip.pause();$('play').textContent='Play'}
 function reset(){stop();clip=null;media=null;$('download').disabled=true;$('play').disabled=true;$('error').textContent='';return ++serial}
 function ready(item){media=item;draw();$('download').disabled=false}
 function sample(i){
   const token=reset();idx=(i+samples.length)%samples.length;const [file,title,cap]=samples[idx];
   $('headline').value=title;$('caption').value=cap;$('counter').textContent='0'+(idx+1)+' / 04';
   const img=new Image();img.onload=()=>{if(token===serial&&!media)ready(img)};
   img.onerror=()=>{if(token===serial&&!media)$('error').textContent='Choose a screenshot to start.'};
   img.src='media/'+file+'.jpg';
   const v=document.createElement('video');clip=v;v.muted=true;v.loop=true;v.playsInline=true;v.preload='metadata';
   v.onloadeddata=()=>{if(token===serial){$('play').disabled=false;if(!media)ready(v)}};
   v.onloadedmetadata=()=>{if(token===serial)$('play').disabled=false};
   v.src='media/'+file+'.mp4';draw();
 }
 $('play').onclick=async()=>{
   if(!clip)return;
   if(!clip.paused)return stop();
   const v=clip;
   try{await v.play();if(v!==clip){v.pause();return}media=v;$('play').textContent='Pause';
     const tick=()=>{if(v===clip&&!v.paused){draw();raf=requestAnimationFrame(tick)}};tick();
   }catch{if(v===clip)$('error').textContent='Video unavailable. The still frame is ready.'}
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 $('next').onclick=()=>sample(idx+1);$('prev').onclick=()=>sample(idx-1);
 for(const id of ['color','name','headline','caption'])$(id).oninput=draw;
 $('pick').onclick=()=>$('file').click();
 $('file').onchange=async()=>{
   const file=$('file').files[0];if(!file)return;
   $('file').value='';
   if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>25e6){$('error').textContent='Choose a JPG, PNG or WebP under 25 MB.';return}
   const url=URL.createObjectURL(file),token=reset(),img=new Image();
   try{img.src=url;await img.decode();if(token!==serial)return;
     $('counter').textContent='Your image';$('name').value=file.name.replace(/\.[^.]+$/,'').slice(0,34);
     $('headline').value='';$('caption').value='';ready(img);$('headline').focus()
   }catch{if(token===serial)$('error').textContent='Cannot read this image. Try a different file.'}
   finally{URL.revokeObjectURL(url)}
 };
 $('download').onclick=()=>{draw();canvas.toBlob(blob=>{
   if(!blob){$('error').textContent='Could not export this image.';return}
   const a=document.createElement('a');a.download='launch-'+formats[active][0].replace(' ','-')+'.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 })};
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('install').textContent);$('copy').textContent='Copied'}catch{const range=document.createRange();range.selectNodeContents($('install'));getSelection().removeAllRanges();getSelection().addRange(range);$('copy').textContent='Select and copy'}};
 choose(0);sample(0);
})();
