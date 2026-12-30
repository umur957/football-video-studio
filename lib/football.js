"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const label = (x, max) => typeof x === "string" && x.trim() && x.length <= max && !/[\x00-\x1f]/.test(x);
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
const pilot = {
  title: "MESSI VS MBAPPE",
  subtitle: "WORLD CUP 2022",
  openingSeconds: 3, closingSeconds: 3,
  players: { messi: "LIONEL MESSI", mbappe: "KYLIAN MBAPPE" },
  rounds: [{
    left: "messi", right: "mbappe",
    metrics: [
      { title: "GOALS", left: 7, right: 8, better: "higher" },
      { title: "ASSISTS", left: 3, right: 2, better: "higher" },
      { title: "GOALS / 90", left: 0.91, right: 1.21, better: "higher" }
    ]
  }]
};

function plan(project) {
  assert(project && label(project.title, 65) && label(project.subtitle || "FOOTBALL", 65), "Başlık en çok 65 karakter olmalı.");
  const players = project.players;
  assert(players && typeof players === "object" && !Array.isArray(players), "players nesnesi gerekli.");
  assert(Array.isArray(project.rounds) && project.rounds.length >= 1 && project.rounds.length <= 30, "1–30 karşılaşma gerekli.");
  for (const [id,name] of Object.entries(players)) assert(slug.test(id) && label(name,32), "Geçersiz futbolcu: " + id);
  const scenes = [], add = (s, duration) => scenes.push({...s, duration});
  const opening = project.openingSeconds ?? 3, closing = project.closingSeconds ?? 3;
  for (const n of [opening, closing]) assert(Number.isInteger(n) && n >= 0 && n <= 30, "Giriş/kapanış 0–30 tam saniye olmalı.");
  if (opening) add({kind:"opening", title:project.title, subtitle:project.subtitle || "FOOTBALL"},opening);
  for (const [i,r] of project.rounds.entries()) {
    assert(r && r.left !== r.right && Object.hasOwn(players,r.left) && Object.hasOwn(players,r.right), "Geçersiz karşılaşma " + (i+1));
    assert(Array.isArray(r.metrics) && r.metrics.length >= 1 && r.metrics.length <= 12, "Her karşılaşmaya 1–12 kategori ekle.");
    const pair = {left:r.left,right:r.right,round:i+1};
    add({...pair,kind:"match"},3);
    let leftScore=0,rightScore=0;
    for (const m of r.metrics) {
      assert(m && label(m.title,40) && Number.isFinite(m.left) && Number.isFinite(m.right) && Math.abs(m.left)<=1e9 && Math.abs(m.right)<=1e9 && ["higher","lower"].includes(m.better), "Geçersiz kategori: " + JSON.stringify(m));
      for (const x of [m.leftText,m.rightText]) if (x !== undefined) assert(label(x,24),"Kategori metni en çok 24 karakter.");
      const winner = m.left === m.right ? null : (m.better === "higher" ? m.left>m.right : m.left<m.right) ? r.left : r.right;
      if(winner === r.left) leftScore++; else if(winner === r.right) rightScore++;
      add({...pair,kind:"compare",metric:m,winner},2.5);
      add({...pair,kind:"winner",metric:m,winner},3.5);
    }
    add({...pair,kind:"result",leftScore,rightScore,winner:leftScore===rightScore?null:leftScore>rightScore?r.left:r.right},3);
  }
  if(closing) add({kind:"closing",title:"WHO WOULD YOU PICK?",subtitle:"MAKE YOUR CHOICE"},closing);
  return scenes;
}
function init(root) {
  const production=path.join(root,"uretim");
  for(const id of Object.keys(pilot.players)) fs.mkdirSync(path.join(production,"football-assets","players",id),{recursive:true});
  const job=path.join(production,"football-pilot");
  fs.mkdirSync(job,{recursive:true});
  const file=path.join(job,"football.json");
  if(!fs.existsSync(file)) fs.writeFileSync(file,JSON.stringify(pilot,null,2)+"\n",{flag:"wx"});
  return file;
}
function photos(root, ids) {
  const lib=path.join(root,"uretim","football-assets","players");
  const out={};
  for(const id of ids) {
    const folder=path.join(lib,id);
    const find=(stem)=>["jpg","jpeg","png","webp"].map(e=>path.join(folder,stem+"."+e)).find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
    const portrait=find("portrait");
    assert(portrait,"Fotoğraf eksik: "+path.join(folder,"portrait.jpg")+" (jpg/png/webp).");
    out[id]={portrait,winner:find("winner")||portrait};
  }
  return out;
}
function fontPath() {
  const dir=process.env.WINDIR || "C:\\Windows";
  const choices=[process.env.FOOTBALL_FONT,path.join(dir,"Fonts","arialbd.ttf"),"/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf","/System/Library/Fonts/Supplemental/Arial Bold.ttf"];
  return choices.find(f=>f&&fs.existsSync(f));
}
function run(ffmpeg,args,cwd) {
  const r=spawnSync(ffmpeg,["-hide_banner","-loglevel","error","-nostdin","-y",...args],{cwd,encoding:"utf8",windowsHide:true,maxBuffer:2*1024*1024});
  if(r.error) throw r.error;
  if(r.status!==0) throw new Error("FFmpeg hata: "+(r.stderr||"çıkış "+r.status).trim());
}
function musicFile(root,job) {
  const dirs=[path.join(root,"uretim",job),path.join(root,"uretim","football-assets")];
  for(const dir of dirs) for(const ext of ["wav","mp3","m4a","ogg","flac"]) {
    const file=path.join(dir,"music."+ext);
    if(fs.existsSync(file)&&fs.statSync(file).isFile()) return file;
  }
  return null;
}
function render({root,job,ffmpeg,preview=false,force=false}) {
  assert(slug.test(job),"İş adı sadece küçük harf, rakam ve tire içermeli.");
  const folder=path.join(root,"uretim",job);
  const project=JSON.parse(fs.readFileSync(path.join(folder,"football.json"),"utf8").replace(/^\uFEFF/,""));
  const scenes=plan(project), ids=new Set(project.rounds.flatMap(r=>[r.left,r.right]));
  const seconds=scenes.reduce((sum,scene)=>sum+scene.duration,0), music=musicFile(root,job);
  if(!music) console.log("UYARI: music.wav veya music.mp3 bulunamadı. Video sessiz olacak.");
  else console.log("Müzik: "+music);
  const images=photos(root,ids), font=fontPath();
  assert(font,"Yazı tipi bulunamadı. FOOTBALL_FONT ile bir TTF dosyası seç.");
  const targetDir=path.join(folder,"Videos");
  fs.mkdirSync(targetDir,{recursive:true});
  const outfile=path.join(targetDir,job+(preview?"-preview":"")+".mp4");
  assert(force||!fs.existsSync(outfile),"Çıktı zaten var. Yeniden yapmak için --yeniden ekle.");
  const space=fs.statfsSync(targetDir);
  assert(space.bavail*space.bsize>=5*1024**3,"Diskte en az 5 GB boş alan gerekli; kişisel dosyaları silme.");
  const tempRoot=os.tmpdir();
  const tempSpace=fs.statfsSync(tempRoot);
  assert(tempSpace.bavail*tempSpace.bsize>=Math.max(100*1024**2, scenes.reduce((s,x)=>s+x.duration,0)*2*1024**2),"Geçici dosya diski dolu; boş alanı kontrol et.");
  const tmp=fs.mkdtempSync(path.join(tempRoot,"football-render-"));
  const W=preview?1280:1920,H=preview?720:1080, S=W/1920, n=(x)=>Math.round(x*S/2)*2;
  try {
    fs.copyFileSync(font,path.join(tmp,"font.ttf"));
    const files=[];
    for (const [index,scene] of scenes.entries()) {
      const filters=[], inputs=[], d=scene.duration;
      let last="base", textIndex=0;
      const add=(f,source=last)=>{ const next="v"+filters.length; filters.push("["+source+"]"+f+"["+next+"]");last=next; };
      function box(x,y,w,h,color) {add("drawbox=x="+n(x)+":y="+n(y)+":w="+n(w)+":h="+n(h)+":color="+color+":t=fill");}
      function txt(str,x,y,sz,color="white",center=false,maxWidth=1720) {
        const filename="text-"+textIndex++ +".txt";
        fs.writeFileSync(path.join(tmp,filename),String(str),"utf8");
        const size=n(Math.min(sz,maxWidth/Math.max(1,String(str).length*0.73)));
        add("drawtext=fontfile=font.ttf:textfile="+filename+":expansion=none:fontsize="+size+":fontcolor="+color+":x="+(center?n(x)+"-tw/2":n(x))+":y="+n(y));
      }
      function image(id,kind,x,y,w,h,fit="cover") {
        const file=images[id][kind], idx=inputs.length+1;
        const local="input-"+idx+path.extname(file);
        fs.copyFileSync(file,path.join(tmp,local)); inputs.push(local);
        const v="img"+idx, next="overlay"+idx;
        const contain=fit==="contain", blur=fit==="blur";
        const sw=blur?Math.round(n(w)/8)*2:n(w), sh=blur?Math.round(n(h)/8)*2:n(h);
        const scale="scale="+sw+":"+sh+":force_original_aspect_ratio="+(contain?"decrease":"increase")+":force_divisible_by=2";
        const post=contain?"":",crop="+sw+":"+sh+(blur?",gblur=sigma=8,scale="+n(w)+":"+n(h):"");
        filters.push("["+idx+":v]"+scale+post+",setsar=1["+v+"]");
        const ox=contain?n(x)+"+("+n(w)+"-overlay_w)/2":n(x);
        const oy=contain?n(y)+"+("+n(h)+"-overlay_h)/2":n(y);
        filters.push("["+last+"]["+v+"]overlay="+ox+":"+oy+":shortest=1["+next+"]"); last=next;
      }
      if(["match","compare","result"].includes(scene.kind)||(scene.kind==="winner"&&!scene.winner)) {
        image(scene.left,"portrait",96,190,822,610); image(scene.right,"portrait",1002,190,822,610);
        box(96,190,822,10,"0xD7F53A");box(1002,190,822,10,"0x62C9E5");
        box(96,730,822,164,"0x101923");box(1002,730,822,164,"0x101923");
        txt(project.players[scene.left],507,750,48,"white",true,780);
        txt(project.players[scene.right],1413,750,48,"white",true,780);
        const m=scene.metric;
        const title=scene.kind==="match"?"HEAD TO HEAD":scene.kind==="result"?"CATEGORY SCORE":scene.kind==="winner"?"TIED • "+m.title:m.title;
        txt(title,960,70,76,"0xEAF2F4",true);
        if(m) {
          txt(m.leftText??m.left,507,832,64,scene.winner===scene.left?"0xD7F53A":"white",true,780);
          txt(m.rightText??m.right,1413,832,64,scene.winner===scene.right?"0x62C9E5":"white",true,780);
        } else if(scene.kind==="result") {
          txt(scene.leftScore,507,832,64,"0xD7F53A",true);
          txt(scene.rightScore,1413,832,64,"0x62C9E5",true);
        }
        txt("ROUND "+scene.round+" / "+project.rounds.length,96,985,28,"0x8D9CA5");
        if(scene.kind==="result") txt(scene.winner?project.players[scene.winner]+" LEADS":"DRAW",1824-400,975,36,"0xEAF2F4",true,760);
      } else if(scene.kind==="winner") {
        image(scene.winner,"winner",0,0,1920,1080,"blur");
        box(0,0,1920,1080,"black@0.55");
        // Keep the entire selected photograph above the separate caption area.
        image(scene.winner,"winner",32,24,1856,820,"contain");
        box(0,868,1920,212,"0x101923");
        box(96,868,1728,6,"0xD7F53A");
        txt(scene.metric.title+" WINNER",96,895,42,"0xD7F53A");
        txt(project.players[scene.winner],96,955,72,"white",false,1300);
        const v=scene.winner===scene.left?(scene.metric.leftText??scene.metric.left):(scene.metric.rightText??scene.metric.right);
        txt(v,1670,938,88,"0xD7F53A",true,340);
      } else {
        box(96,200,16,600,"0xD7F53A");
        txt(scene.title,960,390,105,"white",true);
        txt(scene.subtitle,960,560,44,"0x62C9E5",true);
      }
      add("fps=30,tpad=stop_mode=clone:stop_duration=0.3,trim=duration="+d+",setpts=PTS-STARTPTS,format=yuv420p,fade=t=in:st=0:d=0.25,fade=t=out:st="+(d-.25)+":d=0.25");
      const output="scene-"+String(index).padStart(4,"0")+".mp4";
      const args=["-f","lavfi","-i","color=c=0x08121B:s="+W+"x"+H+":r=30:d="+d];
      for(const f of inputs) args.push("-loop","1","-framerate","30","-i",f);
      args.push("-filter_complex_threads","1","-filter_complex",filters.join(";"),"-map","["+last+"]","-an","-frames:v",String(Math.round(d*30)),"-c:v","libx264","-preset","veryfast","-crf",preview?"24":"19","-threads","2","-movflags","+faststart",output);
      // base stream label is literal [0:v], not a named filter output.
      args[args.indexOf("-filter_complex")+1]=args[args.indexOf("-filter_complex")+1].replace("[base]","[0:v]");
      run(ffmpeg,args,tmp);files.push(output);
      console.log((index+1)+"/"+scenes.length+" "+scene.kind);
    }
    fs.writeFileSync(path.join(tmp,"concat.txt"),files.map((f,i)=>"file '"+f+"'\nduration "+scenes[i].duration).join("\n")+"\n");
    const staged=path.join(targetDir,"."+path.basename(outfile)+"-"+process.pid+".partial.mp4");
    try {
      const args=["-f","concat","-safe","1","-i","concat.txt"];
      if(music) {
        // Read the user's audio file locally, loop if short, trim/fade to the video.
        // Copy video without re-encoding. No music is downloaded or embedded in the repo.
        args.push("-stream_loop","-1","-i",music,"-map","0:v:0","-map","1:a:0",
          "-c:v","copy","-af","volume=0.65,afade=t=in:st=0:d=0.25,afade=t=out:st="+Math.max(0,seconds-0.75)+":d=0.75",
          "-c:a","aac","-b:a","192k","-ar","48000","-ac","2","-t",String(seconds));
      } else args.push("-c","copy");
      args.push("-movflags","+faststart",staged);
      run(ffmpeg,args,tmp);
      if(force) fs.renameSync(staged,outfile); else { fs.copyFileSync(staged,outfile,fs.constants.COPYFILE_EXCL); fs.unlinkSync(staged); }
    } finally { if(fs.existsSync(staged)) fs.unlinkSync(staged); }
    return {outfile,seconds,music:!!music};
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}
module.exports={init,plan,photos,musicFile,render,pilot};
