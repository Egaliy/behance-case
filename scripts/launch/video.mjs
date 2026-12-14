import {execFileSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {frame} from './art.mjs';
const run=(...args)=>execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y',...args],{stdio:['ignore','ignore','inherit']});
const input=s=>['-protocol_whitelist','file,pipe',...(s.start?['-ss',String(s.start)]:[]),'-i',s.src];

export function posters(story,tmp){
  return story.scenes.map((s,i)=>{
    const out=path.join(tmp,'frame'+i+'.jpg');
    run(...input(s),'-frames:v','1','-vf',"scale='min(2200,iw)':-2",'-q:v','2',out);
    if(!fs.existsSync(out))throw Error('No frame at selected start for scene '+(i+1));
    return out;
  });
}

export async function cut(page,story,tmp,pics,dest,w,h,limit=6){
  const parts=[];
  for(const [i,s] of story.scenes.slice(0,limit).entries()){
    const id='part'+i+'.mp4', overlay=path.join(tmp,'layer.png');
    const box=await frame(page,story,s,i,w,h,pics[i],true);
    await page.screenshot({path:overlay});
    const fit=`scale=${box.w}:${box.h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${box.w}:${box.h}:(ow-iw)/2:(oh-ih)/2:color=0x${story.paper.slice(1)},setsar=1`;
    // The background clock fixes duration. Short clips hold their final frame.
    run('-loop','1','-framerate','30','-i',overlay,...input(s),'-filter_complex',
      `[1:v]${fit},setpts=PTS-STARTPTS[v];[0:v][v]overlay=${box.x}:${box.y}:eof_action=repeat,format=yuv420p`,
      '-an','-frames:v','90','-c:v','libx264','-threads','4','-preset','veryfast','-crf','18',path.join(tmp,id));
    parts.push("file '"+id+"'");
  }
  const list=path.join(tmp,'list.txt');
  fs.writeFileSync(list,parts.join('\n'));
  run('-f','concat','-safe','1','-i',list,'-c','copy','-movflags','+faststart',dest);
}
