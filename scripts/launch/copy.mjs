export function splitThread(parts,max=260){
  const result=[];
  for (let part of parts) {
    part=part.trim();
    while(Array.from(part).length>max){
      const chars=Array.from(part);
      const end=chars.slice(0,max+1).lastIndexOf(' ');
      if(end<1)throw Error('Shorten the unbroken text in copy.x');
      result.push(chars.slice(0,end).join(''));part=chars.slice(end).join('').trim();
    }
    if(part)result.push(part);
  }
  return result;
}

export function drafts(s) {
  const {text:t,title,summary,scenes,url,credits,tagline,tech}=s;
  const lines=(...xs)=>xs.filter(Boolean).join('\n\n');
  const withURL=body=>body.includes(url)?body:lines(body,url);
  const chapters=scenes.map(x=>lines('## '+x.title,x.body));
  const thread=splitThread(t.x||[summary,...scenes.filter(x=>x.body).map(x=>x.body)]);
  if(!thread.length)throw Error('Need at least one post for X');
  if(!thread.join(' ').includes(url)) {
    if(Array.from(thread.at(-1)+url).length<259)thread[thread.length-1]+='\n'+url;
    else thread.push(url);
  }
  const tags=tech.map(x=>'#'+x.replace(/[^\p{L}0-9_]/gu,'')).filter(x=>x!=='#');
  const details=scenes.map(x=>x.body).filter(Boolean);
  const article=lines('# '+(t.articleTitle||title),t.article||lines(...s.intro,...chapters),
    '[Explore '+s.name+']('+url+')',credits);
  const result={
    'dribbble/shot.txt':lines(title,withURL(t.dribbble||lines(summary,details[0])),credits,tech.join(', ')),
    'instagram/caption.txt':t.instagram||lines(title,summary,details.slice(0,2).join(' '),credits,url,tags.join(' ')),
    'linkedin/post.txt':withURL(t.linkedin||lines(summary,...details.slice(0,3),credits)),
    'product-hunt/name.txt':s.name,'product-hunt/tagline.txt':tagline,
    'product-hunt/description.txt':summary,'product-hunt/first-comment.txt':withURL(t.producthunt||lines(...s.intro,details[0],credits)||summary),
    'article/story.md':article,
    'github/README.md':lines('# '+s.name,summary,'!['+scenes[0].alt+'](preview.jpg)',t.github||details[0],
      tech.length?'**Stack** — '+tech.join(', '):'','[Open project]('+url+')',credits),
    'youtube/description.txt':lines(title,summary,scenes.map((x,i)=>'0:'+String(i*3).padStart(2,'0')+' '+x.title).join('\n'),url,credits),
    'x/thread.txt':thread.map((x,i)=>'['+(i+1)+'/'+thread.length+']\n'+x).join('\n\n')
  };
  thread.forEach((x,i)=>result['x/'+String(i+1).padStart(2,'0')+'.txt']=x);
  for(const [name,max] of [['name',40],['tagline',60],['description',260]]){
    if(result['product-hunt/'+name+'.txt'].length>max)s.warnings.push('Shorten Product Hunt '+name+' (editorial target '+max+' characters).');
  }
  return result;
}
