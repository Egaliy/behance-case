// Convert the existing case contract to a small, reviewable set of scenes.
// Only author-facing fields make it past this boundary. Never export raw case.json.
import fs from 'node:fs';
import path from 'node:path';

export const escape = v => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
export function media(root, file) {
  if (typeof file !== 'string' || !/\.(jpe?g|png|webp|gif|mp4)$/i.test(file))
    throw Error('Expected a relative JPG, PNG, WebP, GIF or MP4 path');
  const base=fs.realpathSync(root), source=fs.realpathSync(path.resolve(base,file));
  if (path.isAbsolute(file) || !source.startsWith(base+path.sep) || !fs.statSync(source).isFile())
    throw Error('Media must stay inside the case directory');
  return source;
}
function infer(root,c) {
  const files=dir=>fs.existsSync(path.join(root,dir)) ? fs.readdirSync(path.join(root,dir)).sort() : [];
  const motion=files('out/motion'), png=files('out/png');
  const scenes=[];
  for(const [i,m] of (c.modules||[]).entries()){
    if(!m.title || ['statement','credits','text','type','colors','band'].includes(m.type)) continue;
    const prefix='M'+String(i+1).padStart(2,'0')+'-';
    const vid=motion.find(f=>f.startsWith(prefix)&&f.endsWith('-web.mp4'));
    const pic=png.find(f=>f.startsWith(prefix)&&f.endsWith('.png'));
    const cap=m.name && files('cap').includes('d-'+m.name+'.png');
    const src=vid ? 'out/motion/'+vid : pic ? 'out/png/'+pic : cap ? 'cap/d-'+m.name+'.png' : null;
    if(src) scenes.push({src,title:m.title,body:m.body||m.caption||'',alt:m.caption||m.title});
  }
  if(!scenes.length) for(const file of files('cap').filter(f=>/^d-(?!full).+\.png$/.test(f))){
    const title=file.slice(2,-4).replaceAll('-',' ');
    scenes.push({src:'cap/'+file,title,alt:title,body:''});
  }
  return scenes.slice(0,6);
}

export function story(root,c,o={}){
  const b=c.brief||{}, post=c.post||{}, theme=c.theme||{};
  const name=o.name||b.name||c.slug, url=o.url||b.url||c.site?.url;
  if(!name || !url) throw Error('Add brief.name and site.url or specify name and url in launch.json');
  const parsed=new URL(url);
  if(!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password||parsed.search||parsed.hash)
    throw Error('Use a clean public http(s) URL without credentials, query or hash in launch.json');
  const scenes=o.scenes??infer(root,c);
  if(!Array.isArray(scenes)||!scenes.length||scenes.length>8) throw Error('Provide 1–8 scenes in launch.json or render the case first');
  const credits=o.credits??(b.credits||[]).map(pair=>Array.isArray(pair)?pair.join(' — '):pair).join('\n');
  const author=o.author||(Array.isArray(b.credits?.[0])?b.credits[0][1]:'');
  const summary=o.summary||b.what||post.description||b.text?.[0];
  if(!summary)throw Error('Describe the project in brief.what or launch.json summary');
  const warnings=[];
  const cleanScenes=scenes.map((s,i)=>{
    if(!s.title || typeof s.title!=='string')throw Error('Missing scene title '+(i+1));
    if(!s.body||!s.alt)warnings.push('Review copy and alt text for scene '+(i+1));
    const start=s.start??0;
    if(!Number.isFinite(start)||start<0)throw Error('Invalid scene start');
    return {src:media(root,s.src),title:s.title,body:s.body||'',alt:s.alt||s.title,start};
  });
  const color=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f;
  const text=o.copy||{};
  if(!o.scenes)warnings.push('Auto-selected media. Check the order, permissions and any repeated text before sharing.');
  if(!author)warnings.push('No named author supplied. Confirm credits.');
  if(!text.article)warnings.push('Article assembled from the brief. Add a real decision, constraint or result before publishing.');
  return {name,url,author,credits,summary,scenes:cleanScenes,warnings,text,
    title:o.title||post.title||name,tagline:o.tagline||b.what||name,tech:o.tech||b.tech||[],
    paper:color(theme.paper,'#101010'),accent:color(o.accent||theme.accent,'#ff7028'),
    font:/^[\p{L}\d _-]{1,60}$/u.test(theme.font)?theme.font:'Arial',
    link:parsed.host+parsed.pathname.replace(/\/$/,''),
    intro:o.intro||b.text||[],separate:!!o.separate};
}
