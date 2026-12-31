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
  const scenes = [], winnerCounts = new Map(), add = (s, duration) => scenes.push({...s, duration});
  const opening = project.openingSeconds ?? 3, closing = project.closingSeconds ?? 3;
  for (const n of [opening, closing]) assert(Number.isInteger(n) && n >= 0 && n <= 30, "Giriş/kapanış 0–30 tam saniye olmalı.");
  if (opening) add({kind:"opening", title:project.title, subtitle:project.subtitle || "FOOTBALL", ...(project.rounds.length===1?{left:project.rounds[0].left,right:project.rounds[0].right}:{})},opening);
  for (const [i,r] of project.rounds.entries()) {
    assert(r && r.left !== r.right && Object.hasOwn(players,r.left) && Object.hasOwn(players,r.right), "Geçersiz karşılaşma " + (i+1));
    assert(Array.isArray(r.metrics) && r.metrics.length >= 1 && r.metrics.length <= 12, "Her karşılaşmaya 1–12 kategori ekle.");
    const pair = {left:r.left,right:r.right,round:i+1};
    add({...pair,kind:"match",leftScore:0,rightScore:0,metricCount:r.metrics.length},3);
    let leftScore=0,rightScore=0;
    for (const [metricIndex,m] of r.metrics.entries()) {
      assert(m && label(m.title,40) && Number.isFinite(m.left) && Number.isFinite(m.right) && Math.abs(m.left)<=1e9 && Math.abs(m.right)<=1e9 && ["higher","lower"].includes(m.better), "Geçersiz kategori: " + JSON.stringify(m));
      for (const x of [m.leftText,m.rightText]) if (x !== undefined) assert(label(x,24),"Kategori metni en çok 24 karakter.");
      const winner = m.left === m.right ? null : (m.better === "higher" ? m.left>m.right : m.left<m.right) ? r.left : r.right;
      const metricInfo={...pair,metric:m,winner,metricIndex:metricIndex+1,metricCount:r.metrics.length};
      add({...metricInfo,kind:"compare",leftScore,rightScore},2.5);
      if(winner === r.left) leftScore++; else if(winner === r.right) rightScore++;
      const winnerIndex=winner?(winnerCounts.get(winner)||0):0;
      if(winner) winnerCounts.set(winner,winnerIndex+1);
      add({...metricInfo,kind:"winner",leftScore,rightScore,winnerIndex},3.5);
    }
    add({...pair,kind:"result",leftScore,rightScore,metricCount:r.metrics.length,winner:leftScore===rightScore?null:leftScore>rightScore?r.left:r.right},3);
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
function photos(root, ids, job) {
  if(job !== undefined) assert(slug.test(job),"Geçersiz iş adı.");
  const lib=path.join(root,"uretim","football-assets","players");
  const out={};
  for(const id of ids) {
    const local=job ? path.join(root,"uretim",job,"players",id) : null;
    const folder=local && fs.existsSync(local) ? local : path.join(lib,id);
    const find=(stem,exts=["jpg","jpeg","png","webp"])=>exts.map(e=>path.join(folder,stem+"."+e)).find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
    const portrait=find("portrait");
    assert(portrait,"Fotoğraf eksik: "+path.join(folder,"portrait.jpg")+" (jpg/png/webp).");
    const winners=[find("winner"),...Array.from({length:12},(_,i)=>find("winner-"+(i+1)))].filter(Boolean);
    if(!winners.length) winners.push(portrait);
    const clips=[find("winner",["mp4","mov","webm","mkv"]),...Array.from({length:12},(_,i)=>find("winner-"+(i+1),["mp4","mov","webm","mkv"]))].filter(Boolean);
    out[id]={portrait,winner:winners[0],winners,clips};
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
// Original abstract broadcast backdrop. Low-res RGB image, rendered once, then scaled.
function backdrop(file) {
  const w=640,h=360,b=Buffer.alloc(w*h*3);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const u=x/w,v=y/h;
    const left=Math.exp(-((u-.08)**2*18+(v-.1)**2*14));
    const right=Math.exp(-((u-.92)**2*18+(v-.1)**2*14));
    const horizon=Math.exp(-((v-.78)**2*80));
    const stripe=((x+y*2)%84<2)?2:0;
    const i=(y*w+x)*3;
    b[i]=Math.min(255,7+left*18+right*5+horizon*3+stripe);
    b[i+1]=Math.min(255,13+left*28+right*25+horizon*10+stripe);
    b[i+2]=Math.min(255,24+left*12+right*48+horizon*28+stripe);
  }
  fs.writeFileSync(file,Buffer.concat([Buffer.from("P6\n640 360\n255\n"),b]));
}
function videoCodecArgs(preview) {
  return ["-c:v","libx264","-pix_fmt","yuv420p","-color_range","tv","-profile:v","high","-level:v","4.1","-preset","veryfast","-crf",preview?"24":"19","-threads","2","-movflags","+faststart"];
}
function render({root,job,ffmpeg,preview=false,force=false}) {
  assert(slug.test(job),"İş adı sadece küçük harf, rakam ve tire içermeli.");
  const folder=path.join(root,"uretim",job);
  const project=JSON.parse(fs.readFileSync(path.join(folder,"football.json"),"utf8").replace(/^\uFEFF/,""));
  const scenes=plan(project), ids=new Set(project.rounds.flatMap(r=>[r.left,r.right]));
  const seconds=scenes.reduce((sum,scene)=>sum+scene.duration,0), music=musicFile(root,job);
  if(!music) console.log("UYARI: music.wav veya music.mp3 bulunamadı. Video sessiz olacak.");
  else console.log("Müzik: "+music);
  const images=photos(root,ids,job), font=fontPath();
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
    backdrop(path.join(tmp,"backdrop.ppm"));
    const files=[];
    for (const [index,scene] of scenes.entries()) {
      const filters=[], inputs=[], d=scene.duration;
      let last="base", textIndex=0;
      const add=(f,source=last)=>{ const next="v"+filters.length; filters.push("["+source+"]"+f+"["+next+"]");last=next; };
      function box(x,y,w,h,color,enable="") {
        if(n(w)<=0||n(h)<=0)return;
        add("drawbox=x="+n(x)+":y="+n(y)+":w="+n(w)+":h="+n(h)+":color="+color+":t=fill"+(enable?":enable='"+enable+"'":""));
      }
      function txt(str,x,y,sz,color="white",center=false,maxWidth=1720,delay=0,enable="") {
        const filename="text-"+textIndex++ +".txt";
        fs.writeFileSync(path.join(tmp,filename),String(str),"utf8");
        const size=n(Math.min(sz,maxWidth/Math.max(1,String(str).length*0.73)));
        const reveal=delay?"':alpha='min(1,max(0,(t-"+delay+")/0.25))'":"'";
        const yy=delay?n(y)+"+"+n(24)+"*max(0,1-(t-"+delay+")/0.25)":n(y);
        add("drawtext=fontfile=font.ttf:textfile="+filename+":expansion=none:fontsize="+size+":fontcolor="+color+":x="+(center?n(x)+"-tw/2":n(x))+":y='"+yy+reveal+(enable?":enable='"+enable+"'":""));
      }
      // Timed text steps are deterministic and work with decimals/percent without
      // FFmpeg expression escaping or substituting a different statistic.
      function counter(value,display,x,y,size,color,maxWidth,delay=.3) {
        const shown=String(display??value),match=/^(-?\d+)(?:\.(\d+))?(%)?$/.exec(shown);
        if(!match||Number(shown.replace(/%$/,""))!==value){
          txt(shown,x,y,size,color,true,maxWidth,delay);return;
        }
        const decimals=match[2]?.length||0,suffix=match[3]||"",steps=8,duration=.65;
        for(let i=0;i<steps;i++){
          const a=delay+i*duration/steps,b=delay+(i+1)*duration/steps;
          const v=(value*i/steps).toFixed(decimals)+suffix;
          txt(v,x,y,size,color,true,maxWidth,0,"gte(t,"+a.toFixed(3)+")*lt(t,"+b.toFixed(3)+")");
        }
        txt(shown,x,y,size,color,true,maxWidth,0,"gte(t,"+(delay+duration).toFixed(3)+")");
      }
      function statBar(x,y,w,value,max,color,delay=.3){
        box(x,y,w,16,"0x293B50");
        const full=max>0?Math.max(0,Math.min(w,w*value/max)):0;
        if(full<=0)return;
        // Draw adjacent growing segments, avoiding a full-frame animated filter.
        for(let i=0;i<12;i++){
          const a=full*i/12,b=full*(i+1)/12;
          box(x+a,y,(n(x+b)-n(x+a))/S,16,color,"gte(t,"+(delay+.65*i/12).toFixed(3)+")");
        }
      }
      function image(id,kind,x,y,w,h,fit="cover") {
        const group=images[id];
        const clips=group.clips||[], isClip=kind==="winner"&&fit==="contain"&&clips.length>0;
        const file=isClip?clips[(scene.winnerIndex||0)%clips.length]:kind==="winner"?group.winners[(scene.winnerIndex||0)%group.winners.length]:group[kind], idx=inputs.length+1;
        const local="input-"+idx+path.extname(file);
        fs.copyFileSync(file,path.join(tmp,local)); inputs.push({file:local,isClip});
        const v="img"+idx, next="overlay"+idx;
        const contain=fit==="contain", blur=fit==="blur";
        const sw=blur?Math.round(n(w)/8)*2:n(w), sh=blur?Math.round(n(h)/8)*2:n(h);
        const scale="scale="+sw+":"+sh+":force_original_aspect_ratio="+(contain?"decrease":"increase")+":force_divisible_by=2";
        const portrait=kind==="portrait"&&!blur&&!contain;
        const post=contain?"":",crop="+sw+":"+sh+(portrait?":x=(iw-ow)/2:y=(ih-oh)*0.28":"")+(blur?",gblur=sigma=8,scale="+n(w)+":"+n(h):"");
        // Very subtle camera movement. Never zoom a winner photo, so no clipping.
        const zoom=portrait?",zoompan=z='1+0.025*min(1,on/"+Math.round(d*30)+")':x='(iw-iw/zoom)/2':y=0:d=1:s="+n(w)+"x"+n(h)+":fps=30":"";
        filters.push("["+idx+":v]"+(isClip?"setpts=PTS-STARTPTS,fps=30,":"")+scale+post+zoom+",setsar=1["+v+"]");
        const ox=contain?n(x)+"+("+n(w)+"-overlay_w)/2":n(x);
        const oy=contain?n(y)+"+("+n(h)+"-overlay_h)/2":n(y);
        filters.push("["+last+"]["+v+"]overlay=x='"+ox+"':y='"+oy+"':shortest=1["+next+"]"); last=next;
      }
      add("scale="+W+":"+H+",setsar=1");
      const L="0xD7F53A", R="0x62C9E5", muted="0xA3B3C5", panel="0x102034";
      function scorebar(y) {
        box(56,y,1808,92,"0x0C1727");
        box(56,y,10,92,L);box(1854,y,10,92,R);
        txt("CATEGORY SCORE",960,y+7,23,muted,true,400);
        txt(scene.leftScore+"  :  "+scene.rightScore,960,y+32,48,"white",true,380,0.12);
        txt(project.players[scene.left],90,y+31,32,L,false,630);
        txt(project.players[scene.right],1520,y+31,32,R,true,630);
      }
      function playerCard(id,x,accent,y=150,h=750){
        box(x,y,610,h,panel);box(x,y,610,8,accent);
        // Tall photo window: preserve faces by favouring upper image crop.
        image(id,"portrait",x+4,y+8,602,h-88,"cover");
        box(x,y+h-80,610,80,"0x0C1727");box(x,y+h-80,610,4,accent);
        txt(project.players[id],x+305,y+h-56,42,"white",true,570,.08);
      }
      function duelLayout(){
        playerCard(scene.left,56,L);playerCard(scene.right,1254,R);
        box(690,150,540,750,"0x0B1726");
      }
      if(scene.kind==="opening"&&scene.left&&scene.right){
        duelLayout();
        txt(scene.subtitle,960,38,38,R,true,1770,.05);
        txt("HEAD TO HEAD",960,190,40,muted,true,480,.15);
        txt("VS",960,350,200,"white",true,460,.35);
        box(775,592,370,6,L);
        txt(String(project.rounds[0].metrics.length)+(project.rounds[0].metrics.length===1?" CATEGORY":" CATEGORIES"),960,640,32,"white",true,490,.55);
        txt("WHO COMES OUT ON TOP?",960,765,26,muted,true,490,.7);
        txt(scene.title,960,961,43,"white",true,1720,.2);
      } else if(["match","compare"].includes(scene.kind)||(["winner","result"].includes(scene.kind)&&!scene.winner)){
        const m=scene.metric,final=scene.kind==="result";
        const title=scene.kind==="match"?"HEAD TO HEAD":final?(scene.winner?"WINNER: "+project.players[scene.winner]:"FINAL SCORE • DRAW"):scene.kind==="winner"?"TIED • "+m.title:m.title;
        txt("ROUND "+scene.round+" / "+project.rounds.length,56,24,25,muted,false,420);
        if(m) txt("CATEGORY "+scene.metricIndex+" / "+scene.metricCount,1680,24,25,muted,true,360);
        txt(title,960,56,73,"white",true,1500,.04);
        duelLayout();
        if(m){
          const max=Math.max(0,m.left,m.right),tie=scene.kind==="winner";
          txt(project.players[scene.left],960,194,26,L,true,482,.04);
          if(tie)txt(m.leftText??m.left,960,237,120,L,true,460,.08);
          else counter(m.left,m.leftText,960,237,120,L,460,.28);
          statBar(738,387,444,m.left,max,L,.28);
          box(738,475,444,2,"0x34455B");
          txt(project.players[scene.right],960,530,26,R,true,482,.08);
          if(tie)txt(m.rightText??m.right,960,573,120,R,true,460,.08);
          else counter(m.right,m.rightText,960,573,120,R,460,.40);
          statBar(738,727,444,m.right,max,R,.40);
          if(tie)txt("NO POINT AWARDED",960,820,29,muted,true,480,.15);
          else txt("CATEGORY "+scene.metricIndex+" OF "+scene.metricCount,960,820,25,muted,true,480,.15);
        }else if(final){
          txt("FINAL SCORE",960,260,43,muted,true,500,.12);
          txt(String(scene.leftScore),960,350,145,L,true,460,.22);
          txt("—",960,508,72,muted,true,460,.30);
          txt(String(scene.rightScore),960,594,145,R,true,460,.42);
          txt("POINTS FROM "+scene.metricCount+(scene.metricCount===1?" CATEGORY":" CATEGORIES"),960,820,23,muted,true,480,.55);
        }else{
          txt("VS",960,346,200,"white",true,490,.25);
          txt(scene.metricCount+(scene.metricCount===1?" CATEGORY":" CATEGORIES"),960,655,34,muted,true,480,.4);
        }
        scorebar(944);
      }else if(scene.kind==="winner"||scene.kind==="result"){
        const final=scene.kind==="result",winnerLabel=final?"OVERALL WINNER":"WINNER",score=scene.leftScore+" : "+scene.rightScore;
        const accent=scene.winner===scene.left?L:R,group=images[scene.winner],hasClip=group.clips.length>0;
        // Source clips keep their original aspect ratio; no clips use a large still.
        if(hasClip){
          image(scene.winner,"winner",0,0,1920,1080,"blur");
          box(0,0,1920,1080,"black@0.55");
          image(scene.winner,"winner",56,30,1808,787,"contain");
          box(0,838,1920,242,"0x0C1727");box(56,838,1808,7,accent);
          txt(final?"FINAL RESULT / OVERALL WINNER":scene.metric.title+" / WINNER",56,864,38,accent,false,1250,.06);
          txt(project.players[scene.winner],56,925,70,"white",false,1280,.14);
          const value=final?score:scene.winner===scene.left?(scene.metric.leftText??scene.metric.left):(scene.metric.rightText??scene.metric.right);
          txt(value,1670,874,108,accent,true,350,.25);
          txt(final?"POINTS FROM "+scene.metricCount+(scene.metricCount===1?" CATEGORY":" CATEGORIES"):"CATEGORY SCORE  "+score,960,1031,30,muted,true,900,.35);
        }else{
          // Portrait-style reveal: the whole photo (not a crop) stays visible.
          box(56,56,960,968,"0x102034");
          image(scene.winner,"winner",64,64,944,952,"contain");
          box(1040,56,824,968,"0x0C1727");box(1040,56,824,9,accent);
          txt(final?"FINAL RESULT":"CATEGORY "+scene.metricIndex+" / "+scene.metricCount,1452,115,32,muted,true,740,.05);
          txt(final?"HEAD TO HEAD":scene.metric.title,1452,196,56,"white",true,750,.12);
          txt(winnerLabel,1452,302,78,accent,true,750,.20);
          txt(project.players[scene.winner],1452,410,55,"white",true,740,.26);
          const value=final?score:scene.winner===scene.left?(scene.metric.leftText??scene.metric.left):(scene.metric.rightText??scene.metric.right);
          txt(value,1452,530,190,accent,true,750,.34);
          box(1100,778,704,3,"0x34455B");
          txt(final?"CATEGORIES":"CATEGORY SCORE",1452,815,32,muted,true,740,.35);
          txt(final?String(scene.metricCount):score,1452,874,88,"white",true,740,.42);
        }
      }else{
        box(56,72,1808,4,"0x34455B");
        box(56,996,1808,4,"0x34455B");
        box(140,330,12,363,L);
        txt(scene.title,960,390,116,"white",true,1600,.1);
        txt(scene.subtitle,960,560,48,R,true,1600,.35);
        box(740,655,440,5,L);
      }
      add("fps=30,tpad=stop_mode=clone:stop_duration=0.3,trim=duration="+d+",setpts=PTS-STARTPTS,format=yuv420p,fade=t=in:st=0:d=0.12:color=0x0C1727,fade=t=out:st="+(d-.12)+":d=0.12:color=0x0C1727");
      // A short directional wipe on new comparisons/results, rather than a long blackout.
      if(["compare","winner","result"].includes(scene.kind)) {
        const next="wipeout", accent=scene.kind==="winner"&&scene.winner===scene.right?"0x62C9E5":"0xD7F53A";
        filters.push("color=c=0x16283D:s="+W+"x"+H+":r=30:d="+d+"[wipefill]");
        filters.push("["+last+"][wipefill]overlay=x='"+W+"*min(1,t/0.24)':y=0:enable='lt(t,0.24)':shortest=1[wipebase]");
        const strip=n(16);
        filters.push("color=c="+accent+":s="+strip+"x"+H+":r=30:d="+d+"[wipestrip]");
        filters.push("[wipebase][wipestrip]overlay=x='"+W+"*min(1,t/0.24)-"+strip+"':y=0:enable='lt(t,0.24)':shortest=1["+next+"]");
        last=next;
      }
      // All scene outputs must share Windows-compatible 8-bit 4:2:0 AVC, including wipes.
      add("scale=iw:ih:out_range=tv,format=yuv420p,setsar=1");
      const output="scene-"+String(index).padStart(4,"0")+".mp4";
      const args=["-loop","1","-framerate","30","-i","backdrop.ppm"];
      for(const {file,isClip} of inputs) {
        if(isClip) args.push("-stream_loop","-1","-i",file);
        else args.push("-loop","1","-framerate","30","-i",file);
      }
      args.push("-filter_complex_threads","1","-filter_complex",filters.join(";"),"-map","["+last+"]","-an","-frames:v",String(Math.round(d*30)),...videoCodecArgs(preview),output);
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
          "-c:v","copy","-af","atrim=duration="+seconds+",loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.25,afade=t=out:st="+Math.max(0,seconds-0.75)+":d=0.75",
          "-c:a","aac","-profile:a","aac_low","-b:a","192k","-ar","48000","-ac","2","-t",String(seconds));
      } else args.push("-c","copy");
      args.push("-movflags","+faststart",staged);
      run(ffmpeg,args,tmp);
      if(force) fs.renameSync(staged,outfile); else { fs.copyFileSync(staged,outfile,fs.constants.COPYFILE_EXCL); fs.unlinkSync(staged); }
    } finally { if(fs.existsSync(staged)) fs.unlinkSync(staged); }
    return {outfile,seconds,music:!!music};
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}
module.exports={init,plan,photos,musicFile,render,pilot,videoCodecArgs};


