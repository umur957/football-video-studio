"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const {categoryFor}=require("./football-media-names");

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

function isCinematic(project) { return ["cinematic-v7","cinematic-v8","cinematic-v9","cinematic-v10","cinematic-v11","cinematic-v12","cinematic-v13","highlight-v14","highlight-v15","highlight-v16"].includes(project.style); }
function pilotSeconds(metricCount){ return 10+5*metricCount; }
function v12PilotSeconds(metricCount){ return 8+6*metricCount; }
function plan(project) {
  assert(project && label(project.title, 65) && label(project.subtitle || "FOOTBALL", 65), "Başlık en çok 65 karakter olmalı.");
  const players = project.players;
  assert(players && typeof players === "object" && !Array.isArray(players), "players nesnesi gerekli.");
  assert(Array.isArray(project.rounds) && project.rounds.length >= 1 && project.rounds.length <= 30, "1–30 karşılaşma gerekli.");
  for (const [id,name] of Object.entries(players)) assert(slug.test(id) && label(name,32), "Geçersiz futbolcu: " + id);
  const scenes = [], winnerCounts = new Map(), add = (s, duration) => scenes.push({...s, duration});
  const v12=["cinematic-v12","cinematic-v13","highlight-v14","highlight-v15","highlight-v16"].includes(project.style);
  const cinematic=isCinematic(project), v9=["cinematic-v9","cinematic-v10","cinematic-v11","cinematic-v12","cinematic-v13","highlight-v14","highlight-v15","highlight-v16"].includes(project.style);
  const compact=project.rounds.length===1&&(cinematic||project.source?.selection==="Pilot subset of existing comparison");
  const careerEdit=compact&&project.editVersion===17&&project.style==="highlight-v16";
  const originalOpening = careerEdit?5:compact?3:(project.openingSeconds ?? 3), originalClosing = careerEdit?3:compact?2:(project.closingSeconds ?? 3);
  const multi=project.rounds.length>1;
  const opening=multi?Math.min(5,originalOpening):originalOpening, closing=originalClosing+(originalOpening-opening);
  for (const n of [originalOpening, originalClosing]) assert(Number.isInteger(n) && n >= 0 && n <= 30, "Giriş/kapanış 0–30 tam saniye olmalı.");
  if (opening) add({kind:"opening", title:project.title, subtitle:project.subtitle || "FOOTBALL", ...(project.rounds.length===1?{left:project.rounds[0].left,right:project.rounds[0].right}:{})},opening);
  for (const [i,r] of project.rounds.entries()) {
    assert(r && r.left !== r.right && Object.hasOwn(players,r.left) && Object.hasOwn(players,r.right), "Geçersiz karşılaşma " + (i+1));
    assert(Array.isArray(r.metrics) && r.metrics.length >= 1 && r.metrics.length <= (careerEdit?30:12), "Kategori sınırı: standart 12, kariyer 30.");
    const pair = {left:r.left,right:r.right,round:i+1};
    if(!compact) add({...pair,kind:"match",leftScore:0,rightScore:0,metricCount:r.metrics.length},3);
    let leftScore=0,rightScore=0;
    for (const [metricIndex,m] of r.metrics.entries()) {
      assert(m && label(m.title,40) && Number.isFinite(m.left) && Number.isFinite(m.right) && Math.abs(m.left)<=1e9 && Math.abs(m.right)<=1e9 && ["higher","lower"].includes(m.better), "Geçersiz kategori: " + JSON.stringify(m));
      for (const x of [m.leftText,m.rightText]) if (x !== undefined) assert(label(x,24),"Kategori metni en çok 24 karakter.");
      const winner = m.left === m.right ? null : (m.better === "higher" ? m.left>m.right : m.left<m.right) ? r.left : r.right;
      const metricInfo={...pair,metric:m,winner,metricIndex:metricIndex+1,metricCount:r.metrics.length};
      add({...metricInfo,kind:"compare",leftScore,rightScore},v12?2.5:v9?2:2.5);
      if(winner === r.left) leftScore++; else if(winner === r.right) rightScore++;
      const winnerIndex=winner?(winnerCounts.get(winner)||0):0;
      if(winner) winnerCounts.set(winner,winnerIndex+1);
      add({...metricInfo,kind:"winner",leftScore,rightScore,winnerIndex},v12?3.5:v9?3:cinematic?2.5:3.5);
    }
    add({...pair,kind:"result",leftScore,rightScore,metricCount:r.metrics.length,winner:leftScore===rightScore?null:leftScore>rightScore?r.left:r.right, winnerIndex:Math.max(0,(winnerCounts.get(leftScore>rightScore?r.left:r.right)||0))},careerEdit?4:v12?3:cinematic?5:3);
  }
  if(closing){
    const finalResults=scenes.filter(s=>s.kind==="result");
    const focus=Object.keys(players).find(id=>finalResults.every(s=>s.left===id||s.right===id));
    if(multi&&focus&&closing>=4){
      const summary=seriesSummary(finalResults,focus);
      const cta=closing>=8?3:0;
      add({kind:"summary",...summary},closing-cta);
      if(cta)add({kind:"closing",title:"WHO SHOULD CHALLENGE NEXT?",subtitle:"MAKE YOUR CHOICE"},cta);
    }else add({kind:"closing",title:"WHO WOULD YOU PICK?",subtitle:careerEdit?"COMMENT YOUR PICK • SUBSCRIBE":"MAKE YOUR CHOICE"},closing);
  }
  return scenes;
}
// Only use a series-wide score when a single player is in every pairing.
function seriesSummary(results,focus){
  const rows=results.map(s=>{
    const left=s.left===focus;
    return {opponent:left?s.right:s.left,for:left?s.leftScore:s.rightScore,
      against:left?s.rightScore:s.leftScore, tied:s.metricCount-s.leftScore-s.rightScore};
  });
  return {focus,rows, wins:rows.filter(r=>r.for>r.against).length,
    draws:rows.filter(r=>r.for===r.against).length, losses:rows.filter(r=>r.for<r.against).length,
    points:rows.reduce((a,r)=>a+r.for,0),against:rows.reduce((a,r)=>a+r.against,0),
    tied:rows.reduce((a,r)=>a+r.tied,0)};
}
// Each distinct clip may be shown only once per render; reserve clips for round
// results first. Remaining wins fall back to approved photos, never stock guesses.
function assignWinnerClips(scenes,images,cinematic=false){
  if(cinematic){
    // Distinct clips only: first reserve a category reveal, then the round
    // result, then further winning categories. One clip is never re-used.
    const assignments=new Map(),used=new Set(),first=new Set();
    for(const pass of [0,1,2])for(const [i,s] of scenes.entries()){
      if(!s.winner||s.kind!==(pass===1?"result":"winner"))continue;
      const key=s.winner+":"+s.round;
      if(pass===0&&first.has(key)||assignments.has(i))continue;
      const file=(images[s.winner]?.clips||[]).find(f=>!used.has(f));
      if(!file)continue;
      assignments.set(i,file);used.add(file);first.add(key);
    }
    return assignments;
  }
  const assignments=new Map(),used=new Set(),rounds=new Set();
  for(const kind of ["result","winner"])for(const [i,s] of scenes.entries()){
    if(s.kind!==kind||!s.winner)continue;
    const key=s.winner+":"+s.round;
    if(rounds.has(key))continue;
    const files=images[s.winner]?.clips||[];
    const file=files.find(f=>!used.has(f));
    if(!file)continue;
    assignments.set(i,file);used.add(file);rounds.add(key);
  }
  return assignments;
}
// V10 pilot: alternate approved footage, always reserve the final, at most
// three uses per file. Spread limited footage across the category wins.
function assignV10Clips(scenes,images){
  const result=new Map();
  for(const [id,group] of Object.entries(images)){
    const clips=group.clips||[];
    if(!clips.length)continue;
    const wins=scenes.map((s,i)=>({s,i})).filter(({s})=>s.winner===id&&s.kind==="winner");
    const finals=scenes.map((s,i)=>({s,i})).filter(({s})=>s.winner===id&&s.kind==="result");
    const count=Math.min(wins.length,Math.max(0,clips.length*3-finals.length));
    const chosen=Array.from({length:count},(_,i)=>wins[count===1?0:Math.round(i*(wins.length-1)/(count-1))]);
    const ordered=[...chosen,...finals].sort((a,b)=>a.i-b.i);
    for(const [i,x] of ordered.entries())result.set(x.i,clips[i%clips.length]);
  }
  return result;
}
// Align each reveal to a nearby prominent audio onset, never changing a pair's
// total duration. Frame-quantized offsets avoid cumulative timing drift.
function alignReveals(scenes,onsets,maxShiftFrames=6){
  const next=scenes.map(s=>({...s}));let frame=0,adjusted=0;
  for(let i=0;i<next.length;i++){
    const a=next[i],b=next[i+1],duration=Math.round(a.duration*30);
    if(a.kind==="compare"&&b?.kind==="winner"){
      const boundary=frame+duration;
      const candidates=onsets.map(t=>Math.round(t*30)).filter(t=>Math.abs(t-boundary)<=maxShiftFrames);
      if(candidates.length){
        const best=candidates.sort((x,y)=>Math.abs(x-boundary)-Math.abs(y-boundary))[0],delta=best-boundary;
        const pair=duration+Math.round(b.duration*30);
        a.duration=(duration+delta)/30;b.duration=(pair-duration-delta)/30;
        if(delta)adjusted++;
      }
    }
    frame+=Math.round(a.duration*30);
  }
  return {scenes:next,adjusted};
}
// Estimate a periodic beat grid from observed onsets; reject weak fits.
// This is a timing estimate, not a guarantee of musical downbeats.
function beatGrid(onsets,seconds){
  const observed=[...new Set(onsets.filter(t=>Number.isFinite(t)&&t>=0&&t<seconds))].sort((a,b)=>a-b);
  if(observed.length<8||seconds<6)return null;
  let best=null;
  for(let bpm=75;bpm<=180;bpm++){
    const period=60/bpm;
    for(let phase=0;phase<period;phase+=.025){
      const grid=[];for(let t=phase;t<seconds;t+=period)grid.push(t);
      let evidence=0, hits=0, cursor=0;
      for(const t of grid){
        while(cursor+1<observed.length&&Math.abs(observed[cursor+1]-t)<=Math.abs(observed[cursor]-t))cursor++;
        const delta=Math.abs(observed[cursor]-t);
        if(delta<=.075){hits++;evidence+=1-delta/.075;}
      }
      const coverage=hits/grid.length, score=evidence/grid.length;
      if(coverage>=.66&&(!best||score>best.score))best={bpm,grid,coverage,score};
    }
  }
  return best&&best.score>=.48?best:null;
}
// Reserve distinct footage for the final first. Do not repeat a clip within a pilot.
function assignV11Clips(scenes,images){
  const result=new Map(),used=new Set();
  for(const kind of ["result","winner"])for(const [i,s] of scenes.entries()){
    if(s.kind!==kind||!s.winner)continue;
    const f=(images[s.winner]?.clips||[]).find(x=>!used.has(x));
    if(f){used.add(f);result.set(i,f);}
  }
  return result;
}
// V12 uses disjoint portions of approved media, reserving the ending first.
function assignV12Clips(scenes,images,durationOf,aspectOf=null,categoryAware=false){
  const assignments=new Map(), available=new Map();
  for(const [id,group] of Object.entries(images)){
    const pool=[...new Set(group.clips||[])].map(file=>({file,end:Math.floor((durationOf(file)||0)*30)/30,start:0,wide:aspectOf?(aspectOf(file)||0)>=1.45:false}));
    if(aspectOf)pool.sort((a,b)=>Number(b.wide)-Number(a.wide));
    available.set(id,pool);
  }
  const costs=s=>Math.ceil(s.duration*30-1e-6)/30;
  const choose=(s,i,final)=>{
    const d=costs(s),pool=available.get(s.winner)||[];
    const eligible=pool.filter(p=>p.end-p.start>=d-1e-6);
    const specific=categoryAware?images[s.winner]?.categoryClips?.[categoryFor(s)]:null;
    if(categoryAware){
      const group=images[s.winner];
      const explicitPhoto=group?.categoryPhotos?.[categoryFor(s)];
      eligible.splice(0,eligible.length,...eligible.filter(p=>p.file===specific||(!explicitPhoto&&!group?.reservedClips?.includes(p.file))));
    }
    // Prefer untouched files to a second excerpt from the same resource.
    const p=eligible.find(x=>x.file===specific)||eligible.find(x=>!x.used)||eligible[0];
    if(!p)return;
    const start=final?Math.max(p.start,p.end-d):p.start;
    if(final)p.end=start;else p.start+=d;
    p.used=true;assignments.set(i,{file:p.file,start});
  };
  for(const [i,s] of scenes.entries())if(s.kind==="result"&&s.winner)choose(s,i,true);
  for(const [i,s] of scenes.entries())if(s.kind==="winner"&&s.winner)choose(s,i,false);
  return assignments;
}
// Cycle photos only on photo reveals, independently of video assignments.
function assignHighlightPhotos(scenes,images,clips,categoryAware=false){
  const result=new Map(),counts=new Map();
  for(const [i,s] of scenes.entries()){
    if(!s.winner||!["winner","result"].includes(s.kind)||clips.has(i))continue;
    const group=images[s.winner], specific=categoryAware?group.categoryPhotos?.[categoryFor(s)]:null;
    if(specific){result.set(i,specific);continue;}
    const pool=[...new Set([...(group.winners||[]),...(categoryAware?group.alternatePortraits||[]:[]),group.portrait].filter(Boolean))];
    if(!pool.length)continue;
    const count=counts.get(s.winner)||0;
    result.set(i,pool[count%pool.length]);counts.set(s.winner,count+1);
  }
  return result;
}
// V16 deliberately ignores alternate and category media. Each player has one
// stable source; allocate successive non-overlapping excerpts, then reuse only
// when the source has insufficient unique footage. Never switch to another file.
function assignV16Clips(scenes,images,durationOf){
  const out=new Map(), states=new Map();
  for(const [id,g] of Object.entries(images)){
    if(!g.primaryClip)continue;
    const frames=Math.floor((durationOf(g.primaryClip)||0)*30);
    if(frames>0){
      const range=g.clipRange, start=range?Math.ceil(range.start*30):0, end=range?Math.floor(range.end*30):frames;
      assert(!range||(Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end<=frames+1&&end>start),"Kazanan kesiti kaynak süresini aşıyor: "+id);
      states.set(id,{file:g.primaryClip,frames:Math.min(end,frames),cursor:start,start,fixed:!!range});
    }
  }
  for(const [i,s] of scenes.entries()){
    if(!s.winner||!["winner","result"].includes(s.kind))continue;
    const p=states.get(s.winner), needed=Math.round(s.duration*30);
    if(!p)continue;
    if(p.fixed)assert(p.frames-p.start>=needed,"Seçilen kazanan kesiti sahneden kısa: "+s.winner);
    if(p.frames-p.start<needed)continue;
    if(p.fixed||p.cursor+needed>p.frames)p.cursor=p.start;
    out.set(i,{file:p.file,start:p.cursor/30});p.cursor+=needed;
  }
  return out;
}
function standardizePortrait(ffmpeg,source,target){
  run(ffmpeg,["-i",source,"-vf","format=rgba,scale=1080:1440:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1080:1440:(ow-iw)/2:(oh-ih)/2:color=black@0,setsar=1","-frames:v","1","-threads","1","-y",target]);
}
function mediaLayout(aspect){
  // Vertical footage gets tall media plus a deliberately wider statistics region.
  return Number.isFinite(aspect)&&aspect<1.15?{mediaW:700,mediaX:70}:{mediaW:1080,mediaX:48};
}
function probeClipAspect(ffprobe,file){
  try{
    const r=spawnSync(ffprobe,["-v","error","-select_streams","v:0","-show_entries","stream=width,height:stream_side_data=rotation","-of","json",file],{encoding:"utf8",windowsHide:true,timeout:10000,maxBuffer:128*1024});
    const v=JSON.parse(r.stdout).streams?.[0];
    if(!v||!v.width||!v.height)return null;
    const rot=v.side_data_list?.find(x=>Number.isFinite(x.rotation))?.rotation||0;
    return Math.abs(rot)%180===90?v.height/v.width:v.width/v.height;
  }catch{return null;}
}
function musicOnsets(ffmpeg,file,seconds){
  try{
    const r=spawnSync(ffmpeg,["-hide_banner","-loglevel","error","-nostdin","-stream_loop","-1","-i",file,"-t",String(seconds),"-vn","-ac","1","-ar","8000","-f","s16le","pipe:1"],{windowsHide:true,timeout:20000,maxBuffer:4*1024*1024});
    if(r.status!==0||!r.stdout?.length)return [];
    const energies=[],flux=[];
    for(let j=0;j+160<=r.stdout.length;j+=160){
      let e=0;for(let k=j;k<j+160;k+=2){const v=r.stdout.readInt16LE(k)/32768;e+=v*v;}
      energies.push(Math.log1p(e));flux.push(Math.max(0,energies.at(-1)-(energies.at(-2)||0)));
    }
    const sorted=[...flux].sort((a,b)=>a-b),threshold=Math.max(.06,sorted[Math.floor(sorted.length*.90)]||0);
    return flux.flatMap((v,i)=>v>=threshold&&v>=(flux[i-1]||0)&&v>(flux[i+1]||0)?[i*.01]:[]);
  }catch{return [];}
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
function cutoutFile(folder,portrait){
  const png=path.join(folder,"portrait-cutout.png"),meta=path.join(folder,"portrait-cutout.json");
  try{
    if(!fs.lstatSync(png).isFile()||!fs.lstatSync(meta).isFile())return null;
    const m=JSON.parse(fs.readFileSync(meta,"utf8"));
    if(m.source!==path.basename(portrait)||m.sha256!==crypto.createHash("sha256").update(fs.readFileSync(portrait)).digest("hex"))return null;
    if(m.cutoutSha256!==crypto.createHash("sha256").update(fs.readFileSync(png)).digest("hex"))return null;
    return png;
  }catch{return null;}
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
    const categoryPhotos={},categoryClips={};
    for(const f of fs.readdirSync(folder).sort()){
      const m=/^winner-cat-([a-z0-9]+(?:-[a-z0-9]+)*)\.(jpg|jpeg|png|webp|mp4|mov|webm|mkv)$/i.exec(f);
      if(!m||!fs.lstatSync(path.join(folder,f)).isFile())continue;
      const dest=/^(jpg|jpeg|png|webp)$/i.test(m[2])?categoryPhotos:categoryClips;
      dest[m[1]]??=path.join(folder,f);
    }
    const alternatePortraits=Array.from({length:12},(_,i)=>find("portrait-"+(i+1))).filter(Boolean);
    const primaryClip=find("winner",["mp4","mov","webm","mkv"]);
    let clipRange=null;
    const rangePath=path.join(folder,"winner-range.json");
    if(primaryClip&&fs.existsSync(rangePath)){
      assert(fs.lstatSync(rangePath).isFile(),"Geçersiz kesit ayarı.");
      const range=JSON.parse(fs.readFileSync(rangePath,"utf8"));
      if(range.file===path.basename(primaryClip)&&range.sha256===crypto.createHash("sha256").update(fs.readFileSync(primaryClip)).digest("hex"))clipRange=range;
      else throw Error("Kazanan ana videosu değişmiş; kesiti panelden yeniden seç: "+id);
    }
    out[id]={portrait,primaryClip,clipRange,cutout:cutoutFile(folder,portrait),winner:winners[0],winners,clips,alternatePortraits,categoryPhotos,categoryClips,reservedClips:Object.values(categoryClips)};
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
function glowFor(u,v,x){return Math.exp(-((u-x)**2*9+(v-.26)**2*7));}
function backdrop(file,cinematic=false,v9=false,v10=false,v11=false,v12=false,v13=false) {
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
    if(cinematic){
      // Original night-arena illustration: two warm/cool pools, floodlights,
      // distant stand tiers, and perspective pitch markings.
      const floor=v>.73, distance=Math.max(0,(v-.73)/.27);
      const beam=(cx)=>Math.exp(-((u-cx-(v-.12)*(cx<.5?.25:-.25))**2)/(0.002+v*.016))*Math.exp(-v*3);
      const lights=beam(.09)+beam(.91);
      const tier=!floor&&v>.25&&v<.71&&Math.abs((v*42)%1-.5)<.055?8:0;
      const crowd=!floor&&v>.28&&v<.7&&((x*73+y*31)%149<5)?13:0;
      const pitch=floor&&(Math.abs(u-.5)<.0015+distance*.002||Math.abs(v-.9)<.0015||Math.abs(Math.abs(u-.5)-(.10+.32*distance))<.0015)?28:0;
      const grass=floor?9+15*distance+((Math.floor(distance*7)%2)*4):0;
      b[i]=Math.min(255,7+left*44+right*3+lights*65+tier+crowd+pitch);
      b[i+1]=Math.min(255,14+left*20+right*31+lights*72+tier+crowd+grass+pitch);
      b[i+2]=Math.min(255,22+left*5+right*60+lights*90+tier+crowd+pitch);
    }
    if(v9){
      // Original gold/teal night stadium, tiered stands and floodlight banks.
      const floor=v>.72, depth=Math.max(0,(v-.72)/.28);
      const stands=!floor&&v>.32&&v<.70;
      const tier=stands&&((y+Math.floor(18*(u-.5)**2))%11<2)?12:0;
      const speck=stands&&(x*31+y*71)%101<7?25:0;
      const bank=(Math.abs(v-(.12+.10*Math.abs(u-.5)))<.012&&
        (u<.24||u>.76)&&x%9<5)?155:0;
      const pitch=floor&&(Math.abs(u-.5)<.0018+depth*.002||Math.abs(v-.86)<.002||
        Math.abs(Math.abs(u-.5)-(.12+.33*depth))<.002)?27:0;
      const turf=floor?12+18*depth+(Math.floor(depth*7)%2)*6:0;
      const glowL=Math.exp(-((u-.10)**2*13+(v-.20)**2*12));
      const glowR=Math.exp(-((u-.90)**2*13+(v-.20)**2*12));
      b[i]=Math.min(255,6+glowL*65+glowR*3+tier+speck+bank+pitch);
      b[i+1]=Math.min(255,13+glowL*39+glowR*49+tier+speck+bank+turf+pitch);
      b[i+2]=Math.min(255,18+glowL*7+glowR*46+tier+speck+bank+pitch);
    }
    if(v10){
      const horizon=.76, floor=v>horizon, depth=Math.max(0,(v-horizon)/(1-horizon));
      const curve=v-.18-.16*(u-.5)**2, tier=curve>.08&&v<horizon;
      const row=Math.floor(curve*44), hash=((x*137+y*73+row*19)%251)/251;
      const crowd=tier?(hash>.88?38:hash>.57?11:2):0;
      const rail=tier&&((curve*44)%1<.13)?10:0;
      const lamps=[.08,.2,.8,.92].reduce((a,c)=>a+Math.exp(-((u-c)**2/.0013+(v-.13)**2/.00016)),0);
      const beams=[.08,.2,.8,.92].reduce((a,c)=>a+Math.exp(-((u-c-(v-.13)*(.5-c)*.75)**2)/(.0006+v*.032))*Math.exp(-v*2.7),0);
      const haze=Math.exp(-((v-.65)**2)/.08)*8;
      const grass=floor?12+depth*18+(Math.floor(depth*8)%2)*4:0;
      const vignette=1-.55*Math.min(1,((u-.5)**2+(v-.5)**2)*1.8);
      const shade=floor?0:crowd+rail;
      const light=Math.min(200,lamps*200+beams*20);
      b[i]=Math.min(255,(5+glowFor(u,v,.12)*54+shade+light+haze)*vignette);
      b[i+1]=Math.min(255,(12+glowFor(u,v,.88)*35+shade+light+grass+haze)*vignette);
      b[i+2]=Math.min(255,(22+glowFor(u,v,.88)*56+shade+light+haze)*vignette);
    }
    if(v11){
      // Original wide stadium illustration: tiered stands, roof truss silhouette,
      // floodlight halos and dim perspective grass, with room for typography.
      const floor=v>.72, d=Math.max(0,(v-.72)/.28);
      const tierLine=v-.16-.17*(u-.5)**2;
      const stands=!floor&&tierLine>.12;
      const row=Math.floor(tierLine*42),hash=((x*137+y*73+row*23)%251)/251;
      const crowd=stands?(hash>.94?30:hash>.76?10:0):0;
      const rail=stands&&(tierLine*42)%1<.11?17:0;
      const roof=Math.abs(v-(.17+.12*(u-.5)**2))<.009?19:0;
      const lamps=[.06,.15,.85,.94].reduce((a,c)=>a+Math.exp(-((u-c)**2/.0012+(v-.15)**2/.00013)),0);
      const glow=[.10,.90].reduce((a,c)=>a+Math.exp(-((u-c)**2/.026+(v-.18)**2/.045)),0);
      const grass=floor?9+d*17+(Math.floor(d*8)%2)*5:0;
      const lines=floor&&(Math.abs(Math.abs(u-.5)-(.10+.30*d))<.0016||Math.abs(v-.88)<.0015)?17:0;
      const edge=1-.5*Math.min(1,((u-.5)**2+(v-.5)**2)*2);
      const illumination=Math.min(200,lamps*190+glow*29);
      const base=roof+crowd+rail+lines+illumination;
      b[i]=Math.min(255,(5+base+left*22)*edge);
      b[i+1]=Math.min(255,(13+base+grass+right*11)*edge);
      b[i+2]=Math.min(255,(24+base+right*24)*edge);
    }
    if(v12){
      // Original floodlit arena: warm amber and cool cyan, deeper center for text.
      const floor=v>.76,depth=Math.max(0,(v-.76)/.24), tier=v-.19-.15*(u-.5)**2;
      const stands=!floor&&tier>.08, row=Math.floor(tier*38);
      const dots=stands?(((x*103+y*61+row*17)%193)<12?34:0):0;
      const rail=stands&&tier*38%1<.12?16:0;
      const warm=Math.exp(-((u-.12)**2/.085+(v-.32)**2/.18));
      const cool=Math.exp(-((u-.88)**2/.085+(v-.32)**2/.18));
      const lamps=[.07,.18,.82,.93].reduce((a,c)=>a+Math.exp(-((u-c)**2/.0014+(v-.11)**2/.00022)),0);
      const beams=[.07,.18,.82,.93].reduce((a,c)=>a+Math.exp(-((u-c-(v-.11)*(.5-c)*.9)**2)/(.001+v*.023))*Math.exp(-v*2.3),0);
      const light=Math.min(200,lamps*190+beams*27), grass=floor?16+depth*35:0;
      const lines=floor&&(Math.abs(u-.5)<.002||Math.abs(v-.87)<.002||Math.abs(Math.abs(u-.5)-(.08+.35*depth))<.002)?35:0;
      const base=dots+rail+light+lines;
      b[i]=Math.min(255,5+warm*92+cool*5+base);
      b[i+1]=Math.min(255,10+warm*39+cool*58+base+grass);
      b[i+2]=Math.min(255,18+warm*8+cool*85+base);
      if(v13){
        // Brighter floodlight banks and deeper contrasting arena tiers.
        const curve=v-.19-.14*(u-.5)**2;
        const rows=stands&&Math.abs(curve*30%1-.5)<.07?18:0;
        const led=stands&&((x*31+y*79)%347)<3?50:0;
        const rim=Math.exp(-((v-.13)**2)/.004)*(warm+cool)*22;
        const center=1-.32*Math.exp(-((u-.5)**2)/.026);
        b[i]=Math.min(255,(b[i]+warm*34+rows+led+rim)*center);
        b[i+1]=Math.min(255,(b[i+1]+warm*8+cool*14+rows+led+rim)*center);
        b[i+2]=Math.min(255,(b[i+2]+cool*40+rows+led+rim)*center);
      }
    }
  }
  fs.writeFileSync(file,Buffer.concat([Buffer.from("P6\n640 360\n255\n"),b]));
}
// Short, non-musical noise/impact cues at exact scene times, independent of the music.
function cueSchedule(scenes,strong=false){
  let t=0;const cues=[];
  for(const s of scenes){
    if(strong&&s.kind==="compare")cues.push({at:t+.05,kind:"sweep"});
    if(strong&&["winner","result","summary"].includes(s.kind))cues.push({at:t+.02,kind:s.kind==="winner"?"impact":"final"});
    if(!strong&&(s.kind==="result"||s.kind==="summary"||s.kind==="winner"&&s.winner)&&
       (!cues.length||t+.20-cues.at(-1).at>=10))cues.push({at:t+.20,kind:"tick"});
    t+=s.duration;
  }
  return cues;
}
function writeEffects(file,scenes,strong=false){
  const rate=16000,seconds=scenes.reduce((sum,s)=>sum+s.duration,0),frames=Math.round(seconds*rate);
  const wave=Buffer.alloc(44+frames*2);
  wave.write("RIFF",0);wave.writeUInt32LE(wave.length-8,4);wave.write("WAVEfmt ",8);wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);wave.writeUInt32LE(rate,24);wave.writeUInt32LE(rate*2,28);wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34);wave.write("data",36);wave.writeUInt32LE(frames*2,40);
  let seed=0x12ae34bc;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;}
  for(const cue of cueSchedule(scenes,strong)){
    const start=Math.round(cue.at*rate),len=Math.min(frames-start,Math.round(rate*(strong?(cue.kind==="sweep"?.22:.34):.10)));
    let low=0;
    for(let i=0;i<len;i++){
      const t=i/rate,progress=i/Math.max(1,len-1),raw=noise();
      low=.85*low+.15*raw;
      const envelope=Math.min(1,t/.012)*(1-progress)**2;
      const value=strong?(cue.kind==="sweep"?.34*(raw-low)*Math.sin(Math.PI*progress):.65*(.62*low+.38*raw)*Math.exp(-5*t)):.10*(raw-low)*Math.exp(-22*t);
      const x=Math.max(-32767,Math.min(32767,Math.round(value*envelope*32767)));
      const at=44+(start+i)*2;wave.writeInt16LE(Math.max(-32767,Math.min(32767,wave.readInt16LE(at)+x)),at);
    }
  }
  fs.writeFileSync(file,wave);
}
function videoCodecArgs(preview,encoder="libx264") {
  if(encoder==="h264_nvenc")return ["-c:v","h264_nvenc","-pix_fmt","yuv420p","-color_range","tv","-profile:v","high","-level:v","4.1","-preset","p4","-rc","vbr","-cq",preview?"24":"19","-b:v","0","-movflags","+faststart"];
  return ["-c:v","libx264","-pix_fmt","yuv420p","-color_range","tv","-profile:v","high","-level:v","4.1","-preset","veryfast","-crf",preview?"24":"19","-threads","2","-movflags","+faststart"];
}
// Choose a different section each time a clip is reused, without cutting past its end.
function clipStart(seconds,sceneSeconds,occurrence,clipCount=1) {
  if(!Number.isFinite(seconds)||seconds<=sceneSeconds+.15||clipCount<1)return 0;
  const fractions=[0,.68,.33,1,.5,.85,.16];
  const cycle=Math.floor(Math.max(0,occurrence)/clipCount);
  return Math.round((seconds-sceneSeconds-.15)*fractions[cycle%fractions.length]*1000)/1000;
}
function probeClipSeconds(ffprobe,file) {
  try {
    const r=spawnSync(ffprobe,["-v","error","-select_streams","v:0","-show_entries","stream=duration:format=duration","-of","json",file],{encoding:"utf8",windowsHide:true,timeout:15000,maxBuffer:128*1024});
    if(r.error||r.status!==0)return null;
    const info=JSON.parse(r.stdout),stream=info.streams?.[0];
    const seconds=Number(stream?.duration);
    if(Number.isFinite(seconds)&&seconds>0)return seconds;
    const fallback=Number(info.format?.duration);
    return stream&&Number.isFinite(fallback)&&fallback>0?fallback:null;
  }catch{return null;}
}
function comparisonPresentation(metric,index){
  const percentage=[metric.leftText,metric.rightText].every(x=>typeof x==="string"&&/%$/.test(x.trim()))
    &&[metric.left,metric.right].every(x=>Number.isFinite(x)&&x>=0&&x<=100);
  return {layout:index%2===0?"split":"center",barMax:percentage?100:Math.min(metric.left,metric.right)<0?null:Math.max(0,metric.left,metric.right),percentage};
}
// A finished render must survive a locked destination (e.g. browser playback
// on Windows). Preserve the old output and publish a uniquely named copy.
function publishOutput(staged,outfile,force,{io=fs,warn=console.warn}={}){
  try{
    if(force) io.renameSync(staged,outfile);
    else{
      io.copyFileSync(staged,outfile,fs.constants.COPYFILE_EXCL);
      try{io.unlinkSync(staged);}catch(e){warn("Çıktı hazır, geçici kopya temizlenemedi: "+staged);}
    }
    return outfile;
  }catch(e){
    // Never remove the finished file merely because publication failed.
    if(["EPERM","EACCES","EBUSY","EEXIST","ENOTEMPTY"].includes(e.code)){
      const base=outfile.slice(0,-4);
      const alternate=base+"-render-"+Date.now()+"-"+crypto.randomBytes(6).toString("hex")+".mp4";
      try{
        if(io.existsSync(alternate))throw new Error("Alternatif ad zaten var.");
        io.renameSync(staged,alternate);
        warn("Mevcut çıktı değiştirilemedi; yeni video ayrı dosyaya kaydedildi: "+alternate);
        return alternate;
      }catch(failure){
        throw new Error("Video üretildi ancak son dosya taşınamadı. Tamamlanmış video korunuyor: "+staged+" · "+failure.message);
      }
    }
    throw new Error("Video üretildi ancak son dosya kaydedilemedi. Tamamlanmış video korunuyor: "+staged+" · "+e.message);
  }
}
function isOutputName(job,name){
  if(typeof job!=="string"||!slug.test(job)||typeof name!=="string")return false;
  if(name===job+".mp4"||name===job+"-preview.mp4")return true;
  return new RegExp("^"+job+"(?:-preview)?-render-\\d{13}-[a-f0-9]{12}\\.mp4$").test(name);
}
function render({root,job,ffmpeg,ffprobe="ffprobe",preview=false,force=false}) {
  assert(slug.test(job),"İş adı sadece küçük harf, rakam ve tire içermeli.");
  const folder=path.join(root,"uretim",job);
  const project=JSON.parse(fs.readFileSync(path.join(folder,"football.json"),"utf8").replace(/^\uFEFF/,""));
  let scenes=plan(project);const ids=new Set(project.rounds.flatMap(r=>[r.left,r.right]));
  const seconds=scenes.reduce((sum,scene)=>sum+scene.duration,0), music=musicFile(root,job);
  if(!music) console.log("Müzik yok; yalnızca otomatik karşılaştırma ses efektleri kullanılacak.");
  else console.log("Müzik: "+music);
  const v17=project.editVersion===17&&project.style==="highlight-v16", v16=project.style==="highlight-v16", v15=project.style==="highlight-v15", v14=v16||v15||project.style==="highlight-v14", v13=v14||project.style==="cinematic-v13", v12=v13||project.style==="cinematic-v12", v11=project.style==="cinematic-v11", v10=project.style==="cinematic-v10";
  if((v11||v12)&&music){const onsets=musicOnsets(ffmpeg,music,seconds), beat=beatGrid(onsets,seconds);const synced=alignReveals(scenes,beat?.grid||onsets,9);scenes=synced.scenes;console.log("Ritim: "+(beat?"tahmini "+beat.bpm+" BPM":"enerji vurgusu")+" · "+synced.adjusted+" geçiş hizalandı.");}
  if(v10&&music){const synced=alignReveals(scenes,musicOnsets(ffmpeg,music,seconds));scenes=synced.scenes;console.log("Ritim: "+synced.adjusted+" kategori yakındaki ses vurgusuna hizalandı.");}
  const images=photos(root,ids,job), font=fontPath(), cinematic=isCinematic(project), v8=project.style==="cinematic-v8", v9=v12||v11||v10||project.style==="cinematic-v9", clipAssignments=v12?new Map():v11?assignV11Clips(scenes,images):v10?assignV10Clips(scenes,images):assignWinnerClips(scenes,images,cinematic);
  const clipImages=v15?Object.fromEntries(Object.entries(images).map(([id,g])=>[id,{...g,clips:[...g.clips,...g.reservedClips]}])):images;
  const v12Clips=v16?assignV16Clips(scenes,images,f=>probeClipSeconds(ffprobe,f)):v12?assignV12Clips(scenes,clipImages,f=>probeClipSeconds(ffprobe,f),v14?f=>probeClipAspect(ffprobe,f):null,v15):new Map();
  const photoAssignments=v14&&!v16?assignHighlightPhotos(scenes,images,v12Clips,v15):new Map();
  for(const [i,x] of v12Clips)clipAssignments.set(i,x.file);
  if(v12)console.log((v16?"V16: ":v15?"V15: ":v14?"V14: ":v13?"V13: ":"V12: ")+v12Clips.size+" kazanan sahnesinde onaylı video; diğerlerinde fotoğraf.");
  const clipUses=new Map();for(const [i,file] of clipAssignments){const occurrence=[...clipUses.values()].filter(x=>x.file===file).length;clipUses.set(i,{file,occurrence});}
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
    if(v16)for(const [id,g] of Object.entries(images)){
      g.normalized=path.join(tmp,"standard-"+id+".png");
      standardizePortrait(ffmpeg,g.cutout||g.portrait,g.normalized);
      if(!g.cutout)console.warn("V16: "+id+" · arka planı kaldırılmış portre yok; orijinal fotoğraf oranı korunur.");
      if(!g.primaryClip)console.warn("V16: "+id+" · winner ana videosu yok; kazanan sahnesinde sabit portre.");
    }
    backdrop(path.join(tmp,"backdrop.ppm"),cinematic,v9,v10,v11,v12,v13);
    writeEffects(path.join(tmp,"effects.wav"),scenes,v17);
    const files=[], clipDurations=new Map(),clipAspects=new Map();
    let encoder="libx264";
    if(process.env.FOOTBALL_ENCODER==="nvenc"){
      const check=spawnSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=s=128x128:r=30:d=0.1","-c:v","h264_nvenc","-f","null","-"],{encoding:"utf8",windowsHide:true,timeout:15000});
      if(check.status===0)encoder="h264_nvenc";
      else console.warn("NVENC kullanılamıyor; CPU kodlayıcıya dönüldü.");
    }
    console.log("Kodlayıcı: "+encoder);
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
        add("drawtext=fontfile=font.ttf:textfile="+filename+":expansion=none:fontsize="+size+":fontcolor="+color+(v9?":borderw="+n(v11?2:4)+":bordercolor=0x07121D:shadowx=2:shadowy=3:shadowcolor=black@0.65":"")+":x="+(center?n(x)+"-tw/2":n(x))+":y='"+yy+reveal+(enable?":enable='"+enable+"'":""));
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
        const chosenClip=clipAssignments.get(index), isClip=kind==="winner"&&(fit==="contain"||cinematic&&fit==="blur")&&!!chosenClip;
        const winnerPhoto=kind==="winner"?(v16?group.portrait:photoAssignments.get(index)||group.winners[(scene.winnerIndex||0)%group.winners.length]):null;
        const alternate=v15&&kind==="portrait"&&scene.kind==="compare"&&group.alternatePortraits?.length&&scene.metricIndex>1?group.alternatePortraits[(scene.metricIndex-2)%group.alternatePortraits.length]:null;
        if(alternate)fit="contain";
        const stable=v16&&!isClip&&fit!=="blur";
        if(stable)fit="contain";
        const useCutout=!alternate&&!!group.cutout&&!isClip&&fit!=="blur"&&(kind==="portrait"||winnerPhoto===group.portrait);
        const file=stable?group.normalized:useCutout?group.cutout:isClip?chosenClip:kind==="winner"?winnerPhoto:alternate||group[kind],idx=inputs.length+1;
        const local="input-"+idx+path.extname(file);
        fs.copyFileSync(file,path.join(tmp,local));
        let start=0;
        if(isClip){
          if(!clipDurations.has(file))clipDurations.set(file,probeClipSeconds(ffprobe,file));
          start=v12?v12Clips.get(index).start:clipStart(clipDurations.get(file),d,v10?clipUses.get(index).occurrence:scene.winnerIndex||0,1);
        }
        inputs.push({file:local,isClip,start});
        const v="img"+idx, next="overlay"+idx;
        const torso=v13&&kind==="portrait"&&fit==="torso", close=v10&&useCutout&&fit==="close", contain=!close&&(fit==="contain"||fit==="close"||useCutout), blur=fit==="blur";
        const sw=blur?Math.round(n(w)/8)*2:n(w), sh=blur?Math.round(n(h)/8)*2:n(h);
        const scale="scale="+sw+":"+(torso&&useCutout?Math.round(sh*1.48/2)*2:close?Math.round(sh*1.18/2)*2:sh)+":force_original_aspect_ratio="+(contain?"decrease":"increase")+":force_divisible_by=2";
        const portrait=kind==="portrait"&&!blur&&!contain&&!close;
        const post=torso&&useCutout?",crop=w=iw:h=min(ih\\,"+sh+"):x=0:y=0":contain?"":",crop="+sw+":"+sh+(close?":x=(iw-ow)/2:y=0":portrait?":x=(iw-ow)/2:y=(ih-oh)*0.28":"")+(blur?",gblur=sigma=8,scale="+n(w)+":"+n(h):"");
        // Very subtle camera movement. Never zoom a winner photo, so no clipping.
        const zoom=portrait?",zoompan=z='1+0.025*min(1,on/"+Math.round(d*30)+")':x='(iw-iw/zoom)/2':y=0:d=1:s="+n(w)+"x"+n(h)+":fps=30":"";
        filters.push("["+idx+":v]"+(isClip?"setpts=PTS-STARTPTS,fps=30,"+(v12?"tpad=stop_mode=clone:stop_duration="+d+",":""):"")+(useCutout||stable?"format=rgba,":"")+scale+post+zoom+",setsar=1["+v+"]");
        let ox=contain?n(x)+"+("+n(w)+"-overlay_w)/2":n(x);
        let oy=contain?n(y)+"+("+n(h)+"-overlay_h)/2":n(y);
        // Same portrait and same resting position; ease from each outer edge
        // into the comparison, then remain still while the numbers are shown.
        if(v16&&kind==="portrait"&&["opening","match","compare"].includes(scene.kind)){
          const direction=id===scene.right?1:-1;
          ox+="+"+direction+"*"+n(150)+"*pow(max(0,1-t/0.38),3)";
          oy+="+"+n(24)+"*pow(max(0,1-t/0.38),2)";
        }
        if(!v16&&kind==="portrait"&&useCutout&&(fit==="cover"||close||v11||v12)){
          const direction=id===scene.right?1:-1;
          ox+="+"+direction+"*"+n(v11?32:v9?100:v8?65:12)+"*max(0,1-t/0.48)";
          oy+="-"+n(v15?45:v9?30:v8?14:6)+"*sin(PI*min(1,t/"+d+"))";
        }
        if(!v16&&kind==="winner"&&!isClip&&(contain||close)){
          const dir=(scene.winnerIndex||0)%2===0?1:-1;
          ox+="+"+dir+"*"+n(v15?45:v9?30:v8?14:6)+"*sin(PI*min(1,t/"+d+"))";
        }
        filters.push("["+last+"]["+v+"]overlay=x='"+ox+"':y='"+oy+"':shortest=1["+next+"]"); last=next;
      }
      add("scale="+W+":"+H+",setsar=1");
      const L=cinematic?"0xFFB547":"0xD7F53A", R=cinematic?"0x67D9FF":"0x62C9E5", muted="0xA3B3C5", panel="0x102034";
      // Keep player identities and category score in the same location throughout a round.
      function scorebar(){
        box(40,28,1840,96,"0x0C1727");
        box(40,28,10,96,L);box(1870,28,10,96,R);
        txt(project.players[scene.left],368,58,37,L,true,600);
        txt("CATEGORY SCORE",960,38,22,muted,true,340);
        txt(scene.leftScore+"  :  "+scene.rightScore,960,65,49,"white",true,350);
        txt(project.players[scene.right],1552,58,37,R,true,600);
      }
      function playerCard(id,x,accent,y=150,h=750,w=610){
        box(x,y,w,h,panel);box(x,y,w,8,accent);
        const pad=images[id].cutout?18:4;
        image(id,"portrait",x+pad,y+14,w-2*pad,h-100,"cover");
        box(x,y+h-80,w,80,"0x0C1727");box(x,y+h-80,w,4,accent);
        txt(project.players[id],x+w/2,y+h-56,42,"white",true,w-40,.08);
      }
      function duelLayout(y=150,h=750){
        playerCard(scene.left,56,L,y,h);playerCard(scene.right,1254,R,y,h);
        box(690,y,540,h,"0x0B1726");
      }
      if(v13&&scene.left&&scene.right&&["opening","match","compare","winner","result"].includes(scene.kind)){
        const m=scene.metric,win=scene.winner,final=scene.kind==="result",intro=["opening","match"].includes(scene.kind);
        const reveal=win&&(scene.kind==="winner"||final), accent=win===scene.right?R:L;
        const score=()=>{box(765,18,390,80,"0x07121D@0.96");box(765,94,195,4,L);box(960,94,195,4,R);txt((scene.leftScore||0)+"  :  "+(scene.rightScore||0),960,24,61,"white",true,370);};
        if(reveal){
          const clip=clipAssignments.has(index);
          if(clip&&!clipAspects.has(clipAssignments.get(index)))clipAspects.set(clipAssignments.get(index),probeClipAspect(ffprobe,clipAssignments.get(index)));
          const wide=clip&&(clipAspects.get(clipAssignments.get(index))||0)>=1.45;
          const left=win===scene.left;
          const value=final?scene.leftScore+" : "+scene.rightScore:String(left?(m.leftText??m.left):(m.rightText??m.right));
          const other=final?"":String(left?(m.rightText??m.right):(m.leftText??m.left));
          if(v16){
            // Full-screen highlight: keep the source aspect ratio and use a
            // blurred extension for vertical/square media, not a side panel.
            image(win,"winner",0,0,1920,1080,"blur");
            box(0,0,1920,1080,"0x07121D@0.48");
            image(win,"winner",0,0,1920,1080,"contain");
            // Only a compact lower third; the action/face remains visible.
            box(0,930,1920,150,"0x07121D@0.78");
            box(0,930,1920,4,accent);
            txt(final?(v17?"CATEGORY TALLY":"FINAL RESULT"):m.title,40,944,36,accent,false,900);
            txt(project.players[win],40,990,60,"white",false,1000);
            txt(final?value:value+"  vs  "+other,1510,965,76,accent,true,730);
            txt(final?"CATEGORY SCORE":"CATEGORY WINNER",1510,1043,23,"white",true,680);
          }else if(v14){
            // Keep the actual moving source intact, with a minimal overlay instead
            // of the old opaque stats panel. Vertical/portrait media gets a soft
            // full-canvas background and a centered, uncropped foreground.
            image(win,"winner",0,0,1920,1080,"blur");
            box(0,0,1920,1080,"0x07121D@0.62");
            if(wide){
              image(win,"winner",0,0,1920,1080,"contain");
              box(0,0,1920,105,"0x07121D@0.70");
              box(0,838,1920,242,"0x07121D@0.87");
              box(0,838,1920,5,accent);
              txt(final?"FINAL RESULT":m.title,64,864,49,accent,false,850,.02);
              txt(project.players[win],64,940,72,"white",false,1050,.08);
              txt(final?value:value+"  vs  "+other,1540,912,112,accent,true,680,.1);
              txt(final?"CATEGORY SCORE":"CATEGORY WINNER",1540,1030,27,"white",true,660,.1);
            }else{
              // Preserve nearly the entire frame height for vertical video.
              // Side captions sit outside the foreground, never over the face.
              image(win,"winner",540,105,840,975,"contain");
              box(38,430,460,5,accent);box(1422,430,460,5,accent);
              const words=String(project.players[win]).split(/\s+/),lines=[];
              for(const word of words){if(!lines.length||(lines.at(-1)+" "+word).length>14)lines.push(word);else lines[lines.length-1]+=" "+word;}
              const title=final?"FINAL RESULT":m.title, titleWords=title.split(/\s+/),titleLines=[];
              for(const word of titleWords){if(!titleLines.length||(titleLines.at(-1)+" "+word).length>15)titleLines.push(word);else titleLines[titleLines.length-1]+=" "+word;}
              titleLines.forEach((line,i)=>txt(line,268,250+i*50,46,accent,true,460,.02));
              lines.forEach((line,i)=>txt(line,268,480+i*61,58,"white",true,460,.06));
              txt(final?"CATEGORY SCORE":"WINNER",1652,300,34,"white",true,460,.06);
              txt(value,1652,480,130,accent,true,460,.1);
              if(!final)txt("vs  "+other,1652,655,54,"white",true,460,.15);
            }
          }else if(wide){
            image(win,"winner",0,0,1920,1080,"blur");
            image(win,"winner",0,0,1920,1080,"contain");
            box(0,865,1920,215,"0x07121D@0.94");box(0,865,1920,6,accent);
            txt(project.players[win]+" WINS",960,884,76,"white",true,1800,.05);
            txt(final?"FINAL CATEGORY SCORE   "+value:m.title+"   "+value+" vs "+other,960,983,48,accent,true,1800,.12);
          }else{
            // Tall source uses the full canvas height without stretching or cropping.
            if(clip)image(win,"winner",0,0,790,1080,"contain");
            else image(win,"winner",35,100,720,980,"contain");
            box(790,110,1130,970,"0x08131F@0.84");
            box(790,110,6,970,accent);
            txt(final?"FINAL RESULT":m.title,1350,172,72,accent,true,1010,.05);
            txt("WINNER",1350,330,49,"white",true,1010,.1);
            txt(project.players[win],1350,415,89,"white",true,1050,.15);
            txt(value,1350,578,final?170:200,accent,true,1000,.2);
            txt(final?"CATEGORY SCORE":"vs  "+other,1350,835,64,"white",true,1000,.25);
            box(1060,955,580,5,accent);
          }
          if(clip){box(24,24,330,42,"0x07121D@0.92");txt("ARCHIVE FOOTAGE",189,33,27,"white",true,310);}
          score();
        }else{
          image(scene.left,"portrait",0,v17?60:110,690,v17?880:830,"torso");
          image(scene.right,"portrait",1230,v17?60:110,690,v17?880:830,"torso");
          box(0,940,1920,140,"0x07121D@0.95");
          box(0,940,690,5,L);box(1230,940,690,5,R);
          txt(project.players[scene.left],345,971,61,L,true,670);
          txt(project.players[scene.right],1575,971,61,R,true,670);
          score();
          box(690,220,540,4,"0xDCEAF4@0.85");
          box(690,860,540,4,"0xDCEAF4@0.85");
          if(intro){
            txt("HEAD TO HEAD",960,300,64,"white",true,530);
            txt("VS",960,410,200,"white",true,530,.08);
            txt(project.subtitle||"FOOTBALL",960,710,38,"white",true,540,.1);
            if(v17){txt(project.rounds[0].metrics.length+" CAREER CATEGORIES",960,790,32,"white",true,530,.1);txt("ONE POINT PER CATEGORY",960,835,25,muted,true,530,.1);}
          }else if(final)txt(v17?"CATEGORY TIE":"MATCH DRAW",960,440,82,"white",true,530);
          else{
            const words=m.title.split(/\s+/), lines=[];
            for(const word of words){if(!lines.length||(lines.at(-1)+" "+word).length>15)lines.push(word);else lines[lines.length-1]+=" "+word;}
            const labelSize=Math.min(64,Math.floor(144/lines.length));
            lines.forEach((line,i)=>txt(line,960,238+i*labelSize,labelSize,"white",true,520,.03));
            if(v17)txt(m.leftText??m.left,960,400,170,L,true,530,.08);else counter(m.left,m.leftText,960,400,170,L,530,.08);
            txt("VS",960,585,54,"white",true,530);
            if(v17)txt(m.rightText??m.right,960,657,170,R,true,530,.08);else counter(m.right,m.rightText,960,657,170,R,530,.08);
            if(v17){const max=comparisonPresentation(m,scene.metricIndex).barMax;if(max>0){statBar(725,555,470,m.left,max,L,.08);statBar(725,821,470,m.right,max,R,.08);}txt(scene.metricIndex+" / "+scene.metricCount,960,890,25,muted,true,500);}
            if(v14&&!v16){
              const max=comparisonPresentation(m,scene.metricIndex).barMax;
              if(max>0){statBar(725,555,470,m.left,max,L,.08);statBar(725,821,470,m.right,max,R,.08);}
            }
            if(scene.kind==="winner")txt("TIED · NO POINT",960,875,35,muted,true,530);
          }
        }
      }else if(v12&&scene.left&&scene.right&&["opening","match","compare","winner","result"].includes(scene.kind)){
        const m=scene.metric,win=scene.winner,final=scene.kind==="result";
        const intro=scene.kind==="opening"||scene.kind==="match",winner=win&&(scene.kind==="winner"||final);
        const accent=win===scene.right?R:L;
        const score=()=>{box(762,20,396,68,"0x08131F@0.86");txt((scene.leftScore||0)+"  :  "+(scene.rightScore||0),960,28,55,"white",true,360);};
        if(winner){
          const clip=clipAssignments.has(index);
          if(clip){
            // Full-frame color/motion background plus uncropped original foreground.
            image(win,"winner",0,0,1920,1080,"blur");
            box(0,0,1920,1080,"black@0.42");
            const file=clipAssignments.get(index);
            if(!clipAspects.has(file))clipAspects.set(file,probeClipAspect(ffprobe,file));
            const narrow=(clipAspects.get(file)||0)<1.45;
            image(win,"winner",0,0,1920,narrow?835:1080,"contain");
            box(24,24,330,42,"0x08131F@0.85");
            txt("ARCHIVE FOOTAGE",189,33,27,"white",true,310);
          }else{
            // Alternate portrait positions, with a large photo and uncluttered caption.
            const x=(scene.winnerIndex||0)%2===0?130:770;
            image(win,"winner",x,20,1020,980,"contain");
            box(0,0,1920,118,"0x08131F@0.72");
            txt(final?"FINAL RESULT":m.title,960,40,60,"white",true,1500);
          }
          box(0,835,1920,245,"0x08131F@0.88");
          box(0,835,1920,5,accent);
          txt(project.players[win]+" WINS",960,860,75,"white",true,1700,.04);
          const left=win===scene.left;
          const data=final?scene.leftScore+"  :  "+scene.rightScore:(left?(m.leftText??m.left):(m.rightText??m.right))+"  vs  "+(left?(m.rightText??m.right):(m.leftText??m.left));
          txt(final?"FINAL CATEGORY SCORE  "+data:m.title+"   "+data,960,953,48,accent,true,1700,.1);
          score();
        }else{
          // Oversized, safe-contained portraits outside the central typography zone.
          image(scene.left,"portrait",0,105,740,862,"contain");
          image(scene.right,"portrait",1180,105,740,862,"contain");
          box(0,927,1920,153,"0x08131F@0.88");
          txt(project.players[scene.left],370,963,54,L,true,700);
          txt(project.players[scene.right],1550,963,54,R,true,700);
          score();
          box(758,250,404,4,"0xE1E8F0@0.8");
          box(758,794,404,4,"0xE1E8F0@0.8");
          if(intro){
            txt("HEAD TO HEAD",960,313,51,"white",true,405);
            txt("VS",960,410,168,"white",true,400,.08);
            txt(project.subtitle||"FOOTBALL",960,671,32,"white",true,400,.1);
          }else if(final){
            txt("MATCH DRAW",960,410,62,"white",true,410);
          }else{
            const title=scene.kind==="winner"?"TIED":m.title;
            const words=title.split(/\s+/), lines=[];
            for(const word of words){
              if(!lines.length||(lines.at(-1)+" "+word).length>14)lines.push(word);
              else lines[lines.length-1]+=" "+word;
            }
            const labelSize=lines.length>2?43:54;
            lines.forEach((line,i)=>txt(line,960,278+i*48,labelSize,"white",true,420,.03));
            // Separate value rows keep long category names out of the portraits.
            counter(m.left,m.leftText,960,403,144,L,410,.08);
            txt("VS",960,574,46,"white",true,400);
            counter(m.right,m.rightText,960,635,144,R,410,.08);
            if(scene.kind==="winner")txt("NO POINT",960,823,29,muted,true,410);
          }
        }
      }else if(v11&&scene.left&&scene.right&&["opening","match","compare","winner","result"].includes(scene.kind)){
        const m=scene.metric, final=scene.kind==="result", win=scene.winner;
        const intro=scene.kind==="opening"||scene.kind==="match", reveal=["winner","result"].includes(scene.kind)&&win;
        const accent=win===scene.right?R:L;
        // Continuous score strip and category tracker; no full-frame white flash.
        function ribbon(old=false){
          box(0,0,1920,94,"0x08131F@0.98");
          txt(project.players[scene.left],340,26,36,L,true,600);
          txt(project.players[scene.right],1580,26,36,R,true,600);
          txt("CATEGORY SCORE",960,4,20,muted,true,350);
          if(old&&win&&!final){
            txt((scene.leftScore-(win===scene.left?1:0))+" : "+(scene.rightScore-(win===scene.right?1:0)),960,28,48,"white",true,350,0,"lt(t,0.25)");
            txt(scene.leftScore+" : "+scene.rightScore,960,28,48,accent,true,350,0,"gte(t,0.25)");
          }else txt((scene.leftScore||0)+" : "+(scene.rightScore||0),960,28,48,"white",true,350);
          if(m)for(let i=0;i<scene.metricCount;i++){
            const width=Math.min(62,Math.floor(500/scene.metricCount)-5),start=960-(scene.metricCount*(width+5)-5)/2;
            box(start+i*(width+5),84,width,5,i<scene.metricIndex?"0xD1DFEA":"0x33475B");
          }
        }
        if(reveal){
          const file=clipAssignments.get(index);
          if(file&&!clipAspects.has(file))clipAspects.set(file,probeClipAspect(ffprobe,file));
          const {mediaW,mediaX}=file?mediaLayout(clipAspects.get(file)):{mediaW:820,mediaX:64};
          const rightX=mediaX+mediaW+44, rightW=1920-rightX-66, c=rightX+rightW/2;
          box(mediaX,152,mediaW,826,"0x0B1A28@0.72");box(mediaX,152,mediaW,5,accent);
          if(file){
            image(win,"winner",mediaX+8,165,mediaW-16,800,"contain");
            box(mediaX+12,174,Math.min(mediaW-24,370),40,"0x07121D@0.92");
            txt("ARCHIVE FOOTAGE",mediaX+24,182,24,"white",false,345);
          }else{
            image(win,"winner",mediaX+12,172,mediaW-24,780,"contain");
          }
          box(rightX,152,4,826,accent);
          txt(final?"FINAL RESULT":m.title,c,168,65,"white",true,rightW-60,.04);
          txt(final?"MATCH WINNER":"CATEGORY WINNER",c,260,35,accent,true,rightW-60,.08);
          txt(project.players[win],c,325,62,"white",true,rightW-60,.12);
          if(final){
            counter(scene.leftScore,String(scene.leftScore),c-rightW*.20,455,196,L,rightW*.35,.18);
            txt(":",c,493,116,"white",true,100,.18);
            counter(scene.rightScore,String(scene.rightScore),c+rightW*.20,455,196,R,rightW*.35,.18);
            txt(project.players[scene.left],c-rightW*.23,680,30,L,true,rightW*.44,.3);
            txt(project.players[scene.right],c+rightW*.23,680,30,R,true,rightW*.44,.3);
            txt("FINAL CATEGORY SCORE",c,790,35,muted,true,rightW-60,.35);
            const total=scene.metricCount, unit=(rightW-80)/total;
            for(let i=0;i<total;i++)box(rightX+40+i*unit,886,Math.max(2,unit-8),20,i<scene.leftScore?L:i<scene.leftScore+scene.rightScore?R:"0x33475B","gte(t,"+(.25+i*.08).toFixed(2)+")");
          }else{
            const left=win===scene.left, other=left?scene.right:scene.left;
            txt(left?(m.leftText??m.left):(m.rightText??m.right),c,420,176,accent,true,rightW-70,.12);
            txt("+1 CATEGORY POINT",c,635,42,accent,true,rightW-60,0,"gte(t,0.25)");
            box(rightX+36,719,rightW-72,3,"0x34455B");
            txt(project.players[other],c,750,35,muted,true,rightW-60,.12);
            txt(left?(m.rightText??m.right):(m.leftText??m.left),c,815,106,left?R:L,true,rightW-60,.16);
          }
          ribbon(true);
        }else{
          // Symmetric safe containment, larger value readouts and stable identity.
          for(const [id,x,color] of [[scene.left,90,L],[scene.right,1010,R]]){
            box(x,200,820,560,"0x102034@0.38");
            image(id,"portrait",x+70,210,680,550,"contain");
            box(x,762,820,238,"0x08131F@0.95");box(x,762,820,5,color);
            txt(project.players[id],x+410,785,45,"white",true,770,.04);
            if(m){
              const left=id===scene.left, value=left?m.left:m.right, label=left?m.leftText:m.rightText;
              if(scene.kind==="winner")txt(label??value,x+410,840,118,color,true,740);
              else counter(value,label,x+410,840,118,color,740,.08);
              const present=comparisonPresentation(m,scene.metricIndex);
              if(present.barMax!==null)statBar(x+80,975,660,value,present.barMax,color,.08);
            }
          }
          txt(intro?"HEAD TO HEAD":final?"MATCH DRAW":scene.kind==="winner"?"TIED: "+m.title:m.title,960,115,68,"white",true,1750,.03);
          if(intro){
            txt("VS",960,418,142,"white",true,240,.08);
            txt(project.subtitle||"FOOTBALL",960,898,32,"white",true,1500,.18);
          }else if(final)txt("FINAL CATEGORY SCORE",960,900,40,"white",true,1700,.08);
          else if(scene.kind==="winner")txt("NO POINT",960,202,30,muted,true,340,.08);
          ribbon();
        }
      }else if(v9&&scene.left&&scene.right&&["opening","match","compare","winner","result"].includes(scene.kind)){
        const m=scene.metric, final=scene.kind==="result", win=scene.winner;
        const intro=scene.kind==="opening"||scene.kind==="match";
        const reveal=(scene.kind==="winner"||final)&&win;
        const accent=win===scene.right?R:L;
        if(reveal){
          const clip=clipAssignments.has(index);
          if(clip){
            // Full canvas footage. Landscape fills the frame; narrow clips keep
            // their complete image with a soft background, never stretched.
            if(!v10){image(win,"winner",0,0,1920,1080,"blur");box(0,0,1920,1080,"black@0.28");}
            // Preserve the full narrow clip in the arena instead of blurry wings.
            if(v10){box(0,0,1920,1080,"black@0.18");image(win,"winner",0,0,1920,850,"contain");}
            else image(win,"winner",0,0,1920,1080,"contain");
            txt("ARCHIVE FOOTAGE",240,32,27,"white",true,420);
          }else{
            if(!images[win].cutout){
              image(win,"portrait",0,0,1920,1080,"blur");
              box(0,0,1920,1080,"black@0.52");
            }
            image(win,"winner",v10?515:300,v10?90:145,v10?890:1320,v10?760:700,v10?"close":"contain");
          }
          txt(final?"MATCH WINNER":m.title,960,58,72,"white",true,1720,.04);
          // A restrained lower-third leaves most footage uncovered.
          box(0,850,1920,230,"0x07121D@0.78");
          box(0,850,1920,5,accent);
          txt(project.players[win],960,869,70,"white",true,1570,.06);
          if(final){
            txt(scene.leftScore+"  :  "+scene.rightScore,960,960,86,accent,true,620,.15);
            txt("FINAL CATEGORY SCORE",260,993,26,"white",true,450,.12);
          }else{
            const left=win===scene.left;
            txt((m.leftText??m.left)+"  vs  "+(m.rightText??m.right),960,963,61,"white",true,800,.08);
            txt("+1",1640,912,100,accent,true,360,0,"gte(t,0.24)*lt(t,1.45)");
            txt("CATEGORY SCORE",270,900,26,"white",true,410,.04);
            txt((scene.leftScore-(left?1:0))+" : "+(scene.rightScore-(left?0:1)),270,944,70,"white",true,410,0,"lt(t,0.24)");
            txt(scene.leftScore+" : "+scene.rightScore,270,944,70,accent,true,410,0,"gte(t,0.24)");
          }
        }else{
          // Free-standing silhouettes fill the visual field, not stat cards.
          for(const [id,x,color] of [[scene.left,-16,L],[scene.right,1216,R]]){
            image(id,"portrait",x,102,720,848,images[id].cutout?(v10?"close":"cover"):"contain");
            txt(project.players[id],x+360,954,50,"white",true,680,.08);
            box(x+120,1023,480,5,color);
          }
          txt(intro?"HEAD TO HEAD":final?"MATCH DRAW":scene.kind==="winner"?"TIED":m.title,960,75,76,"white",true,1750,.03);
          if(intro){
            txt("VS",960,360,184,"white",true,540,.10);
            txt(project.subtitle||"FOOTBALL",960,650,37,"white",true,510,.25);
          }else if(m){
            const tie=scene.kind==="winner";
            txt(tie?"NO POINT":"CATEGORY "+scene.metricIndex+" / "+scene.metricCount,960,260,31,muted,true,510,.06);
            if(v10)counter(m.left,m.leftText,815,422,115,L,260,.12);else txt(m.leftText??m.left,815,422,115,L,true,260,.10);
            txt(":",960,448,76,"white",true,100,.10);
            if(v10)counter(m.right,m.rightText,1105,422,115,R,260,.12);else txt(m.rightText??m.right,1105,422,115,R,true,260,.10);
            txt(scene.leftScore+" : "+scene.rightScore,960,725,68,"white",true,480,.08);
            txt("CATEGORY SCORE",960,800,26,muted,true,480,.1);
          }else{
            txt(scene.leftScore+" : "+scene.rightScore,960,436,120,"white",true,520,.10);
            txt("FINAL CATEGORY SCORE",960,615,30,muted,true,530,.16);
          }
        }
      }else if(v8&&scene.left&&scene.right&&["opening","match","compare","winner","result"].includes(scene.kind)){
        const m=scene.metric, final=scene.kind==="result", win=scene.winner;
        const intro=scene.kind==="opening"||scene.kind==="match";
        const reveal=["winner","result"].includes(scene.kind)&&win;
        const accent=win===scene.right?R:L;
        if(reveal){
          const clip=clipAssignments.has(index);
          const mediaW=final?1080:1160;
          if(clip){
            image(win,"winner",24,120,mediaW,906,"blur");
            box(24,120,mediaW,906,"black@0.46");
            image(win,"winner",24,120,mediaW,906,"contain");
            box(42,140,360,46,"0x081522");
            txt("ARCHIVE FOOTAGE",222,149,25,"white",true,330);
          }else{
            if(!images[win].cutout){
              image(win,"portrait",24,120,mediaW,906,"blur");
              box(24,120,mediaW,906,"black@0.60");
            }
            image(win,"winner",36,122,mediaW-24,900,"contain");
          }
          const x=mediaW+48,w=1920-x-24,c=x+w/2;
          box(x,120,w,906,"0x081522@0.94");
          box(x,120,w,8,accent);
          box(0,0,1920,108,"0x07121D@0.94");
          txt(final?"FINAL RESULT":m.title,960,22,70,"white",true,1750,.04);
          txt(final?"MATCH WINNER":"CATEGORY WINNER",c,165,46,accent,true,w-40,.06);
          txt(project.players[win],c,244,58,"white",true,w-40,.12);
          box(x+34,330,w-68,3,accent);
          if(final){
            txt("CATEGORY SCORE",c,382,35,muted,true,w-40,.14);
            counter(scene.leftScore,String(scene.leftScore),c-w*.21,455,168,L,w*.36,.18);
            txt(":",c,478,110,"white",true,100,.18);
            counter(scene.rightScore,String(scene.rightScore),c+w*.21,455,168,R,w*.36,.18);
            txt(project.players[scene.left],c-w*.23,650,29,L,true,w*.43,.3);
            txt(project.players[scene.right],c+w*.23,650,29,R,true,w*.43,.3);
            const total=scene.leftScore+scene.rightScore;
            if(total){
              box(x+40,736,w-80,24,"0x293B50");
              const split=(w-80)*scene.leftScore/total;
              if(split)box(x+40,736,split,24,L,"gte(t,0.6)");
              if(split<w-80)box(x+40+split,736,w-80-split,24,R,"gte(t,0.7)");
            }
            txt(scene.metricCount+" CATEGORIES",c,825,40,muted,true,w-40,.4);
            txt("COMPARISON COMPLETE",c,921,33,accent,true,w-40,.5);
          }else{
            const left=win===scene.left;
            txt(left?(m.leftText??m.left):(m.rightText??m.right),c,378,170,accent,true,w-60,.14);
            const other=left?scene.right:scene.left;
            txt(project.players[other],c,601,34,muted,true,w-40,.15);
            txt(left?(m.rightText??m.right):(m.leftText??m.left),c,661,92,left?R:L,true,w-60,.2);
            box(x+34,795,w-68,3,"0x34455B");
            txt("CATEGORY SCORE",c,825,27,muted,true,w-40);
            txt(scene.leftScore-(left?1:0),c-w*.19,875,82,L,true,w*.3,0,"lt(t,0.35)");
            txt(scene.leftScore,c-w*.19,875,82,L,true,w*.3,0,"gte(t,0.35)");
            txt(":",c,887,62,"white",true,80);
            txt(scene.rightScore-(left?0:1),c+w*.19,875,82,R,true,w*.3,0,"lt(t,0.35)");
            txt(scene.rightScore,c+w*.19,875,82,R,true,w*.3,0,"gte(t,0.35)");
            txt("+1",c+(left?-1:1)*w*.34,885,43,accent,true,80,0,"gte(t,0.35)*lt(t,1.25)");
          }
          box(24,1026,mediaW,5,accent);
        }else{
          // Both sides use the same bounding box and preserve the original aspect
          // ratio. No forced face crop; movement stays within the safe area.
          for(const [id,x,color] of [[scene.left,18,L],[scene.right,1262,R]]){
            image(id,"portrait",x+20,122,600,796,images[id].cutout?"cover":"contain");
            box(x,924,640,104,"0x07121D@0.93");
            box(x,924,640,5,color);
            txt(project.players[id],x+320,952,44,"white",true,610,.10);
          }
          box(0,0,1920,108,"0x07121D@0.94");
          txt(intro?"HEAD TO HEAD":final?"MATCH DRAW":scene.kind==="winner"?"TIED • "+m.title:m.title,960,20,72,"white",true,1740,.04);
          box(674,146,572,750,"0x07121D@0.93");
          box(674,146,572,5,L);box(960,146,286,5,R);
          if(intro){
            txt("VS",960,325,170,"white",true,500,.15);
            box(762,540,396,6,L);
            txt(project.rounds[0].metrics.length+" CATEGORIES",960,604,40,muted,true,530,.2);
            txt(project.subtitle||"FOOTBALL",960,720,29,"white",true,530,.3);
          }else{
            txt("CATEGORY SCORE",960,172,26,muted,true,530);
            txt(scene.leftScore+" : "+scene.rightScore,960,210,66,"white",true,530,.06);
            box(710,304,500,2,"0x34455B");
            if(m){
              const tie=scene.kind==="winner",present=comparisonPresentation(m,scene.metricIndex);
              txt(project.players[scene.left],960,317,26,L,true,510,.05);
              if(tie)txt(m.leftText??m.left,960,348,120,L,true,520,.1);
              else counter(m.left,m.leftText,960,348,120,L,520,.18);
              if(present.barMax!==null)statBar(720,508,480,m.left,present.barMax,L,.18);
              txt(project.players[scene.right],960,544,26,R,true,510,.05);
              if(tie)txt(m.rightText??m.right,960,575,120,R,true,520,.1);
              else counter(m.right,m.rightText,960,575,120,R,520,.24);
              if(present.barMax!==null)statBar(720,735,480,m.right,present.barMax,R,.24);
              txt(tie?"NO POINT":"CATEGORY "+scene.metricIndex+" / "+scene.metricCount,960,820,29,muted,true,530,.08);
            }else{
              txt("DRAW",960,430,96,"white",true,530,.12);
              txt(scene.metricCount+" CATEGORIES",960,650,35,muted,true,530,.2);
            }
          }
        }
      }else if(cinematic&&scene.left&&scene.right&&["opening","match","compare","winner","result"].includes(scene.kind)){
        const m=scene.metric, final=scene.kind==="result", win=scene.winner;
        const reveal=["winner","result"].includes(scene.kind)&&win;
        // The arena fills the frame; use full cutouts where available and
        // aspect-preserving portraits otherwise. No rigid stat-card columns.
        if(reveal){
          const accent=win===scene.left?L:R, hasClip=clipAssignments.has(index);
          if(hasClip){
            image(win,"winner",0,0,1920,1080,"blur");
            box(0,0,1920,1080,"black@0.55");
            image(win,"winner",0,105,1920,795,"contain");
          }else{
            const group=images[win];
            if(!group.cutout){
              image(win,"portrait",0,0,1920,1080,"blur");
              box(0,0,1920,1080,"black@0.60");
            }
            image(win,"winner",300,96,1320,812,"contain");
          }
          box(0,0,1920,105,"0x07121D@0.92");
          txt(final?"MATCH WINNER":m.title+" • WINNER",960,24,59,accent,true,1680,.05);
          box(0,900,1920,180,"0x07121D@0.95");
          box(0,900,1920,6,accent);
          txt(project.players[win],960,924,55,"white",true,1450,.10);
          if(final){
            txt(scene.leftScore+" : "+scene.rightScore,960,992,65,accent,true,680,.12);
            txt("CATEGORY SCORE",240,1000,24,muted,true,400,.16);
          }else{
            const a=m.leftText??m.left,b=m.rightText??m.right;
            txt(project.players[scene.left]+"  "+a,380,996,39,L,true,730,.12);
            txt(project.players[scene.right]+"  "+b,1540,996,39,R,true,730,.12);
            txt(scene.leftScore+" : "+scene.rightScore,960,990,55,"white",true,300,.12);
          }
          if(hasClip)txt("ARCHIVE FOOTAGE",1750,122,23,"white",true,310);
        }else{
          const intro=scene.kind==="opening"||scene.kind==="match";
          for(const [id,x,accent] of [[scene.left,30,L],[scene.right,1110,R]]){
            const group=images[id];
            // Cutout art can enter with unobtrusive horizontal motion. A
            // non-cutout photo is never cropped to force a face into frame.
            image(id,"portrait",x,120,780,765,group.cutout?"cover":"contain");
            box(x,840,780,60,"0x07121D@0.90");
            box(x,840,780,4,accent);
            txt(project.players[id],x+390,854,38,"white",true,750,.12);
          }
          box(0,0,1920,104,"0x07121D@0.94");
          txt(intro?(scene.subtitle||project.subtitle||"FOOTBALL"):final?"MATCH DRAW":scene.kind==="winner"?"TIED • "+m.title:m.title,960,23,64,"white",true,1680,.05);
          if(intro){
            txt("VS",960,385,142,"white",true,275,.15);
            box(866,550,188,5,L);
            txt(project.title,960,968,48,"white",true,1700,.2);
          }else{
            box(835,340,250,230,"0x07121D@0.88");
            txt(scene.leftScore+" : "+scene.rightScore,960,400,62,"white",true,230,.10);
            txt("SCORE",960,504,23,muted,true,220,.16);
            box(0,908,1920,172,"0x07121D@0.94");
            if(m){
              if(scene.kind==="winner"){
                txt(m.leftText??m.left,420,927,92,L,true,780,.12);
                txt(m.rightText??m.right,1500,927,92,R,true,780,.12);
                txt("NO POINT",960,984,26,muted,true,300,.1);
              }else{
                counter(m.left,m.leftText,420,928,100,L,780,.20);
                counter(m.right,m.rightText,1500,928,100,R,780,.20);
                txt("CATEGORY "+scene.metricIndex+" / "+scene.metricCount,960,982,25,muted,true,320,.1);
              }
              const presentation=comparisonPresentation(m,scene.metricIndex);
              if(presentation.barMax!==null){
                statBar(55,1050,740,m.left,presentation.barMax,L,.2);
                statBar(1125,1050,740,m.right,presentation.barMax,R,.2);
              }
            }else txt("FINAL CATEGORY SCORE",960,974,40,muted,true,1100,.1);
          }
        }
      }else if(scene.kind==="opening"&&scene.left&&scene.right){
        duelLayout();
        txt(scene.subtitle,960,38,38,R,true,1770,.05);
        txt("HEAD TO HEAD",960,190,40,muted,true,480,.15);
        txt("VS",960,350,200,"white",true,460,.35);
        box(775,592,370,6,L);
        txt(String(project.rounds[0].metrics.length)+(project.rounds[0].metrics.length===1?" CATEGORY":" CATEGORIES"),960,640,32,"white",true,490,.55);
        txt("WHO COMES OUT ON TOP?",960,765,26,muted,true,490,.7);
        txt(scene.title,960,961,43,"white",true,1720,.2);
      } else if(scene.kind==="opening"){
        const roster=[...ids],focus=roster.find(id=>project.rounds.every(r=>r.left===id||r.right===id))||roster[0];
        const others=roster.filter(id=>id!==focus);
        const picks=Array.from({length:Math.min(4,others.length)},(_,i)=>others[Math.floor(i*others.length/Math.min(4,others.length))]);
        txt(scene.title,960,52,76,"white",true,1800,.05);
        txt(scene.subtitle,960,150,32,R,true,1770,.15);
        playerCard(focus,65,L,255,710,605);
        txt("VS",795,530,115,"white",true,220,.25);
        const cols=picks.length===1?1:2, rows=Math.ceil(picks.length/cols);
        const cw=cols===1?840:430,ch=rows===1?650:340;
        picks.forEach((id,i)=>playerCard(id,930+(i%cols)*(cw+18),R,255+Math.floor(i/cols)*(ch+16),ch,cw));
        txt(project.rounds.length+" MATCHUPS  /  "+roster.length+" PLAYERS",960,1000,33,muted,true,1750,.35);
      } else if(scene.kind==="summary"){
        txt("SERIES RESULTS",960,42,64,"white",true,1750,.05);
        playerCard(scene.focus,48,L,152,740,530);
        const x=608,w=1264;
        box(x,152,w,175,panel);
        txt(scene.wins+" W  /  "+scene.draws+" D  /  "+scene.losses+" L",x+w/2,175,76,L,true,w-50,.15);
        txt("CATEGORY POINTS: "+scene.points+" : "+scene.against+"   |   TIED: "+scene.tied,x+w/2,270,33,muted,true,w-40,.3);
        const cols=scene.rows.length>20?3:scene.rows.length>10?2:1;
        const rows=Math.ceil(scene.rows.length/cols),cw=Math.floor((w-12*(cols-1))/cols),rh=Math.min(83,Math.floor(570/rows));
        scene.rows.forEach((r,i)=>{
          const xx=x+Math.floor(i/rows)*(cw+12),yy=350+(i%rows)*rh;
          box(xx,yy,cw,rh-4,(i%2===0?"0x102034":"0x0C1727"));
          const name=project.players[r.opponent];
          txt(name,xx+12,yy+Math.max(5,(rh-28)/2),30,muted,false,cw-122,.2);
          txt(r.for+" : "+r.against,xx+cw-55,yy+Math.max(5,(rh-32)/2),34,r.for>r.against?L:r.for<r.against?R:"white",true,100,.2);
        });
        txt("BASED ON THE SELECTED MATCHUPS AND CATEGORIES",x+w/2,975,30,muted,true,w,.4);
      } else if(["match","compare"].includes(scene.kind)||(["winner","result"].includes(scene.kind)&&!scene.winner)){
        const m=scene.metric,final=scene.kind==="result";
        const title=scene.kind==="match"?"HEAD TO HEAD":final?(scene.winner?"WINNER: "+project.players[scene.winner]:"FINAL SCORE • DRAW"):scene.kind==="winner"?"TIED • "+m.title:m.title;
        scorebar();
        txt("ROUND "+scene.round+" / "+project.rounds.length,56,153,24,muted,false,320);
        if(m)txt("CATEGORY "+scene.metricIndex+" / "+scene.metricCount,1690,153,23,muted,true,310);
        txt(title,960,143,64,"white",true,1080,.04);
        const presentation=m?comparisonPresentation(m,scene.metricIndex):null;
        if(m&&scene.kind==="compare"&&presentation.layout==="split"){
          // Second layout: two full player cards with independent metric readouts.
          for(const [id,x,accent,value,shown] of [[scene.left,56,L,m.left,m.leftText],[scene.right,979,R,m.right,m.rightText]]){
            const w=885;
            box(x,225,w,795,panel);box(x,225,w,8,accent);
            const pad=images[id].cutout?18:4;
            image(id,"portrait",x+pad,244,w-2*pad,510,images[id].cutout?"cover":"contain");
            box(x,760,w,260,"0x0C1727");
            txt(project.players[id],x+w/2,770,33,accent,true,w-60,.05);
            counter(value,shown,x+w/2,821,126,accent,w-80,.22);
            if(presentation.barMax!==null)statBar(x+58,972,w-116,value,presentation.barMax,accent,.22);
          }
          box(930,540,60,4,"0x34455B");
        }else{
          duelLayout(225,795);
          if(m){
            const max=presentation.barMax,tie=scene.kind==="winner";
            txt(project.players[scene.left],960,259,26,L,true,482,.04);
            if(tie)txt(m.leftText??m.left,960,308,120,L,true,460,.08);
            else counter(m.left,m.leftText,960,308,120,L,460,.24);
            if(max!==null)statBar(738,469,444,m.left,max,L,.24);
            box(738,550,444,2,"0x34455B");
            txt(project.players[scene.right],960,593,26,R,true,482,.08);
            if(tie)txt(m.rightText??m.right,960,642,120,R,true,460,.08);
            else counter(m.right,m.rightText,960,642,120,R,460,.33);
            if(max!==null)statBar(738,805,444,m.right,max,R,.33);
            if(tie)txt("NO POINT AWARDED",960,918,29,muted,true,480,.15);
            else if(presentation.percentage)txt("0–100%",960,918,25,muted,true,480,.15);
          }else if(final){
            txt("FINAL SCORE",960,307,43,muted,true,500,.12);
            txt(String(scene.leftScore),960,392,145,L,true,460,.22);
            txt("—",960,548,72,muted,true,460,.30);
            txt(String(scene.rightScore),960,634,145,R,true,460,.42);
            txt("POINTS FROM "+scene.metricCount+(scene.metricCount===1?" CATEGORY":" CATEGORIES"),960,910,23,muted,true,480,.55);
          }else{
            txt("VS",960,400,200,"white",true,490,.25);
            txt(scene.metricCount+(scene.metricCount===1?" CATEGORY":" CATEGORIES"),960,725,34,muted,true,480,.4);
          }
        }
      }else if(scene.kind==="winner"||scene.kind==="result"){
        const final=scene.kind==="result",winnerLabel=final?"OVERALL WINNER":"WINNER";
        const accent=scene.winner===scene.left?L:R,group=images[scene.winner],hasClip=clipAssignments.has(index);
        // Full-height media on the left; score stays readable on the right.
        scorebar();
        box(40,140,1032,900,panel);
        if(hasClip){
          image(scene.winner,"winner",48,148,1016,884,"blur");
          box(48,148,1016,884,"black@0.65");
        }
        image(scene.winner,"winner",48,148,1016,884,"contain");
        box(40,140,1032,8,accent);
        if(hasClip){
          box(64,164,348,48,"0x0C1727");
          txt("ILLUSTRATIVE FOOTAGE",76,178,23,"white",false,324);
        }
        box(1092,140,788,900,"0x0C1727");
        box(1092,140,788,8,accent);
        txt(final?"FINAL RESULT":"CATEGORY "+scene.metricIndex+" / "+scene.metricCount,1486,165,30,muted,true,720,.05);
        if(final){
          txt(winnerLabel,1486,225,76,accent,true,740,.12);
          txt(project.players[scene.winner],1486,325,58,"white",true,740,.20);
          box(1152,374,668,3,"0x34455B");
          txt(project.players[scene.left],1316,412,27,L,true,318,.32);
          txt(project.players[scene.right],1656,412,27,R,true,318,.32);
          txt(":",1486,504,96,muted,true,100,.26);
          counter(scene.leftScore,String(scene.leftScore),1316,488,164,L,270,.25);
          counter(scene.rightScore,String(scene.rightScore),1656,488,164,R,270,.25);
          const total=scene.leftScore+scene.rightScore;
          if(total>0){
            const split=668*scene.leftScore/total;
            box(1152,702,668,20,"0x293B50");
            if(split>0)box(1152,702,split,20,L,"gte(t,0.65)");
            if(split<668)box(1152+split,702,668-split,20,R,"gte(t,0.75)");
          }
          txt("POINTS FROM "+scene.metricCount+(scene.metricCount===1?" CATEGORY":" CATEGORIES"),1486,782,32,muted,true,720,.42);
          txt("ROUND "+scene.round+" / "+project.rounds.length+" COMPLETE",1486,902,42,accent,true,720,.60);
        }else{
          txt(scene.metric.title,1486,230,58,"white",true,740,.10);
          txt(winnerLabel,1486,325,78,accent,true,740,.16);
          txt(project.players[scene.winner],1486,435,55,"white",true,740,.22);
          const value=scene.winner===scene.left?(scene.metric.leftText??scene.metric.left):(scene.metric.rightText??scene.metric.right);
          txt(value,1486,535,172,accent,true,720,.26);
          box(1152,750,668,3,"0x34455B");
          const opponent=scene.winner===scene.left?scene.right:scene.left;
          const opponentValue=scene.winner===scene.left?(scene.metric.rightText??scene.metric.right):(scene.metric.leftText??scene.metric.left);
          txt(project.players[opponent],1486,782,33,muted,true,720,.32);
          txt(opponentValue,1486,853,92,scene.winner===scene.left?R:L,true,740,.42);
        }
      }else{
        box(56,72,1808,4,"0x34455B");
        box(56,996,1808,4,"0x34455B");
        box(140,330,12,363,L);
        txt(scene.title,960,390,116,"white",true,1600,.1);
        txt(scene.subtitle,960,560,48,R,true,1600,.35);
        box(740,655,440,5,L);
      }
      add("fps=30,tpad=stop_mode=clone:stop_duration=0.3,trim=duration="+d+",setpts=PTS-STARTPTS,format=yuv420p");
      // No dark flash between comparison scenes; fade only the video's edges.
      if(index===0)add("fade=t=in:st=0:d=0.12:color=0x0C1727");
      if(index===scenes.length-1)add("fade=t=out:st="+(d-.12)+":d=0.12:color=0x0C1727");
      // A short directional wipe on new comparisons/results, rather than a long blackout.
      if(v14&&["compare","winner","result"].includes(scene.kind)){
        add("gblur=sigma="+(v17?7:3)+":enable='lt(t,0.10)'");
        const strip=n(112),accent=scene.winner===scene.right?R:L;
        const reverse=(scene.metricIndex||0)%2===0;
        filters.push("color=c="+accent+"@0.40:s="+strip+"x"+H+":r=30:d="+d+",format=rgba[v14strip]");
        filters.push("["+last+"][v14strip]overlay=x='"+(reverse?W+"-(("+W+"+"+strip+")*min(1,t/0.20))":"("+W+"+"+strip+")*min(1,t/0.20)-"+strip)+"':y=0:enable='lt(t,0.20)':shortest=1[v14wipe]");
        last="v14wipe";
      }else if(v13&&["match","compare","winner","result"].includes(scene.kind)){
        // Short directional accent sweep; no repeated full-screen flashing.
        const strip=n(100),accent=scene.winner===scene.right?R:L;
        filters.push("color=c="+accent+"@0.45:s="+strip+"x"+H+":r=30:d="+d+",format=rgba[v13strip]");
        filters.push("["+last+"][v13strip]overlay=x='"+W+"*min(1,t/0.18)-"+strip+"':y=0:enable='lt(t,0.18)':shortest=1[v13wipe]");
        last="v13wipe";
      }else if(v12&&["match","compare","winner","result"].includes(scene.kind)){
        add("gblur=sigma=5:enable='lt(t,0.10)'");
      }else if(v11&&["match","compare","winner","result"].includes(scene.kind)){
        const strip=n(48), accent=scene.winner===scene.right?R:L;
        filters.push("color=c="+accent+"@0.45:s="+strip+"x"+H+":r=30:d="+d+",format=rgba[v11strip]");
        filters.push("["+last+"][v11strip]overlay=x='"+W+"*min(1,t/0.13)-"+strip+"':y=0:enable='lt(t,0.13)':shortest=1[v11wipe]");
        last="v11wipe";
      }else if(v10&&["match","compare","winner","result","summary"].includes(scene.kind)){
        if(scene.kind==="winner"||scene.kind==="result"){
          box(0,0,1920,1080,"white@0.22","lt(t,0.067)");
          box(0,0,1920,1080,"white@0.09","gte(t,0.067)*lt(t,0.13)");
        }else if(scene.metricIndex%2===0){
          add("gblur=sigma=5:enable='lt(t,0.10)'");
        }else{
          const strip=n(90);
          filters.push("color=c="+L+"@0.32:s="+strip+"x"+H+":r=30:d="+d+",format=rgba[v10strip]");
          filters.push("["+last+"][v10strip]overlay=x='"+W+"*min(1,t/0.16)-"+strip+"':y=0:enable='lt(t,0.16)':shortest=1[v10wipe]");
          last="v10wipe";
        }
      }else if(v9&&["match","compare","winner","result","summary"].includes(scene.kind)){
        // Brief motion blur on the incoming scene, preserving its content.
        add("gblur=sigma=9:enable='lt(t,0.10)'");
        add("gblur=sigma=3:enable='gte(t,0.10)*lt(t,0.20)'");
      }else if(v8&&["match","compare","winner","result","summary"].includes(scene.kind)){
        const strip=n(60),accent=scene.winner===scene.right?R:L;
        filters.push("color=c="+accent+"@0.65:s="+strip+"x"+H+":r=30:d="+d+",format=rgba[v8strip]");
        filters.push("["+last+"][v8strip]overlay=x='"+W+"*min(1,t/0.22)-"+strip+"':y=0:enable='lt(t,0.22)':shortest=1[v8wipe]");
        last="v8wipe";
      }else if(["match","compare","winner","result","summary"].includes(scene.kind)) {
        const next="wipeout", accent=scene.winner===scene.right?R:L;
        filters.push("color=c=0x16283D:s="+W+"x"+H+":r=30:d="+d+"[wipefill]");
        filters.push("["+last+"][wipefill]overlay=x='"+W+"*min(1,t/0.18)':y=0:enable='lt(t,0.18)':shortest=1[wipebase]");
        const strip=n(cinematic?36:16);
        filters.push("color=c="+accent+":s="+strip+"x"+H+":r=30:d="+d+"[wipestrip]");
        filters.push("[wipebase][wipestrip]overlay=x='"+W+"*min(1,t/0.18)-"+strip+"':y=0:enable='lt(t,0.18)':shortest=1["+next+"]");
        last=next;
      }
      // All scene outputs must share Windows-compatible 8-bit 4:2:0 AVC, including wipes.
      add("scale=iw:ih:out_range=tv,format=yuv420p,setsar=1");
      const output="scene-"+String(index).padStart(4,"0")+".mp4";
      const args=["-loop","1","-framerate","30","-i","backdrop.ppm"];
      for(const {file,isClip,start} of inputs) {
        if(isClip) {if(!v12)args.push("-stream_loop","-1");if(start>0)args.push("-ss",String(start));args.push("-i",file);}
        else args.push("-loop","1","-framerate","30","-i",file);
      }
      args.push("-filter_complex_threads","1","-filter_complex",filters.join(";"),"-map","["+last+"]","-an","-frames:v",String(Math.round(d*30)),...videoCodecArgs(preview,encoder),output);
      // base stream label is literal [0:v], not a named filter output.
      args[args.indexOf("-filter_complex")+1]=args[args.indexOf("-filter_complex")+1].replace("[base]","[0:v]");
      try{run(ffmpeg,args,tmp);}
      catch(error){
        if(encoder!=="h264_nvenc")throw error;
        throw new Error("NVENC render başarısız. FOOTBALL_ENCODER ayarını kaldırıp CPU ile tekrar dene. "+error.message);
      }
      files.push(output);
      console.log((index+1)+"/"+scenes.length+" "+scene.kind);
    }
    fs.writeFileSync(path.join(tmp,"concat.txt"),files.map((f,i)=>"file '"+f+"'\nduration "+scenes[i].duration).join("\n")+"\n");
    const staged=path.join(targetDir,"."+path.basename(outfile)+"-"+process.pid+".partial.mp4");
    let completed=false, published=outfile;
    try {
      const args=["-f","concat","-safe","1","-i","concat.txt"];
      // Keep the original background track local. Cue audio is original non-musical
      // sound design generated from scene boundaries, not external music or samples.
      if(music){
        args.push("-stream_loop","-1","-i",music,"-i","effects.wav",
          "-filter_complex","[1:a]atrim=duration="+seconds+",loudnorm=I=-18:TP=-2:LRA=11,aresample=48000,afade=t=in:st=0:d=0.25,afade=t=out:st="+Math.max(0,seconds-.7)+":d=0.7[m];[2:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume="+(v17?.8:.35)+"[e];[m][e]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.80:level=disabled[a]","-map","0:v:0","-map","[a]");
      }else {args.push("-i","effects.wav","-map","0:v:0","-map","1:a:0");if(v17)args.push("-af","volume=2.5,alimiter=limit=0.8:level=disabled");}
      args.push("-c:v","copy","-c:a","aac","-profile:a","aac_low","-b:a","192k","-ar","48000","-ac","2","-t",String(seconds));
      args.push("-movflags","+faststart",staged);
      run(ffmpeg,args,tmp);
      if(music){
        // Shared two-pass publication loudness standard; reserve headroom for AAC.
        const {HEDEF,loudnormJson,loudnormFiltre}=require("./ses-denge");
        const mp=spawnSync(ffmpeg,["-hide_banner","-nostats","-i",staged,"-vn","-af",
          "loudnorm=I="+HEDEF.I+":TP=-2:LRA="+HEDEF.LRA+":print_format=json","-f","null","-"],
          {encoding:"utf8",windowsHide:true,maxBuffer:2*1024*1024});
        const measurement=mp.status===0?loudnormJson(mp.stderr):null;
        if(measurement&&Number.isFinite(Number(measurement.input_i))){
          const normalized=path.join(tmp,"normalized.mp4");
          run(ffmpeg,["-i",staged,"-map","0:v:0","-map","0:a:0","-c:v","copy","-af",
            loudnormFiltre(measurement,{TP:-2}),"-c:a","aac","-b:a","192k","-ar","48000","-ac","2","-t",String(seconds),"-movflags","+faststart",normalized],tmp);
          fs.copyFileSync(normalized,staged);
        }else console.warn("Ses normalizasyonu ölçülemedi; sınırlanmış karışım korunuyor.");
      }
      completed=true;
      published=publishOutput(staged,outfile,force);
    } finally { if(!completed&&fs.existsSync(staged)) fs.unlinkSync(staged); }
    return {outfile:published,seconds,music:!!music};
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
}
module.exports={init,plan,photos,musicFile,render,pilot,videoCodecArgs,cutoutFile,cueSchedule,writeEffects,clipStart,probeClipSeconds,comparisonPresentation,seriesSummary,assignWinnerClips,assignV10Clips,assignV11Clips,assignV12Clips,assignV16Clips,standardizePortrait,assignHighlightPhotos,v12PilotSeconds,beatGrid,mediaLayout,probeClipAspect,alignReveals,musicOnsets,isCinematic,pilotSeconds,publishOutput,isOutputName};
