"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {pilot,plan,init,photos}=require("../lib/football");
test("pilot 30 saniye ve her kategoride ayrı kazanan",()=>{
  const scenes=plan(pilot);
  assert.equal(scenes.reduce((s,x)=>s+x.duration,0),30);
  assert.deepEqual(scenes.filter(x=>x.kind==="winner").map(x=>x.winner),["mbappe","messi","mbappe"]);
});
test("düşük değer ve beraberlik",()=>{
  const p=structuredClone(pilot);
  p.rounds[0].metrics=[{title:"Errors",left:1,right:2,better:"lower"},{title:"Draw",left:1,right:1,better:"higher"}];
  assert.deepEqual(plan(p).filter(x=>x.kind==="winner").map(x=>x.winner),["messi",null]);
});
test("12 karşılaşma ve 7 kategori 10 dakikaya sığar",()=>{
  const p=structuredClone(pilot);p.openingSeconds=10;p.closingSeconds=14;
  p.rounds=Array.from({length:12},()=>({...p.rounds[0],metrics:Array.from({length:7},()=>p.rounds[0].metrics[0])}));
  assert.equal(plan(p).reduce((s,x)=>s+x.duration,0),600);
});
test("init mevcut işi ezmez, eksik görseli reddeder",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-test-"));
  try {const f=init(root);fs.writeFileSync(f,"original");init(root);assert.equal(fs.readFileSync(f,"utf8"),"original");assert.throws(()=>photos(root,["messi"]),/Fotoğraf eksik/);}
  finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("geçersiz oyuncu ve ölçü reddedilir",()=>{
  const p=structuredClone(pilot);p.rounds[0].left="../escape";assert.throws(()=>plan(p),/Geçersiz/);
  p.rounds[0].left="messi";p.rounds[0].metrics[0].left=NaN;assert.throws(()=>plan(p),/Geçersiz/);
});
test("işe özel müzik ortak müziğe öncelik verir",()=>{
  const {musicFile}=require("../lib/football");
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-music-"));
  try {init(root);assert.equal(musicFile(root,"football-pilot"),null);
    const common=path.join(root,"uretim","football-assets","music.mp3"); fs.writeFileSync(common,"test");
    assert.equal(musicFile(root,"football-pilot"),common);
    const local=path.join(root,"uretim","football-pilot","music.wav"); fs.writeFileSync(local,"test");
    assert.equal(musicFile(root,"football-pilot"),local);
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test("skor karşılaştırmadan önce ve kazanan sahnesinde sonra gösterilir",()=>{
  const scenes=plan(pilot);
  assert.deepEqual(scenes.filter(s=>s.kind==="compare").map(s=>[s.leftScore,s.rightScore]),[[0,0],[0,1],[1,1]]);
  assert.deepEqual(scenes.filter(s=>s.kind==="winner").map(s=>[s.leftScore,s.rightScore,s.winnerIndex]),[[0,1,0],[1,1,0],[1,2,1]]);
});
test("winner dosyası ve numaralı alternatifler sırayla alınır",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-winners-"));
  try {init(root);const p=path.join(root,"uretim","football-assets","players","messi");
    fs.writeFileSync(path.join(p,"portrait.jpg"),"test");
    for(const name of ["winner.jpg","winner-1.png","winner-3.webp"])fs.writeFileSync(path.join(p,name),"test");
    assert.deepEqual(photos(root,["messi"]).messi.winners.map(x=>path.basename(x)),["winner.jpg","winner-1.png","winner-3.webp"]);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("her sahnede Windows uyumlu H.264 8 bit 4:2:0 profil zorlanır",()=>{
  const {videoCodecArgs}=require("../lib/football");
  for(const preview of [true,false]) {
    const args=videoCodecArgs(preview);
    assert.equal(args[args.indexOf("-c:v")+1],"libx264");
    assert.equal(args[args.indexOf("-pix_fmt")+1],"yuv420p");
    assert.equal(args[args.indexOf("-profile:v")+1],"high");
    assert.equal(args[args.indexOf("-level:v")+1],"4.1");
  }
});
test("winner clips discovered separately from photos, in numbered order",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-clips-"));
  try {init(root);const p=path.join(root,"uretim","football-assets","players","messi");
    for(const name of ["portrait.jpg","winner.png","winner.mp4","winner-2.webm","winner-4.mov","unrelated.mp4"])fs.writeFileSync(path.join(p,name),"fixture");
    const group=photos(root,["messi"]).messi;
    assert.deepEqual(group.clips.map(x=>path.basename(x)),["winner.mp4","winner-2.webm","winner-4.mov"]);
    assert.deepEqual(group.winners.map(x=>path.basename(x)),["winner.png"]);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test("only a single-round opening carries the two player identifiers",()=>{
 const p=structuredClone(pilot),first=plan(p)[0];
 assert.equal(first.kind,"opening");assert.equal(first.left,"messi");assert.equal(first.right,"mbappe");
 p.rounds.push(structuredClone(p.rounds[0]));const multi=plan(p)[0];
 assert.equal(multi.kind,"opening");assert.equal(multi.left,undefined);assert.equal(multi.right,undefined);
});

test("compact pilot removes repeated intro, leaves multi-round duration alone",()=>{
 const p=structuredClone(pilot);p.source={selection:"Pilot subset of existing comparison"};
 const scenes=plan(p);
 assert.equal(scenes.reduce((a,s)=>a+s.duration,0),26);
 assert.equal(scenes[0].duration,3);assert.equal(scenes.at(-1).duration,2);assert.equal(scenes.some(s=>s.kind==="match"),false);
 const cues=require("../lib/football").cueSchedule(scenes);
 assert.equal(cues[0].at,5.7);assert.ok(cues.every((c,i)=>c.kind==="tick"&&(!i||c.at-cues[i-1].at>=10)));
});
test("cutout is used only for exact current portrait and verified derived bytes",()=>{
 const {cutoutFile}=require("../lib/football"),crypto=require("node:crypto");
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-alpha-"));
 try{const src=path.join(root,"portrait.jpg"),out=path.join(root,"portrait-cutout.png");
  fs.writeFileSync(src,"source");fs.writeFileSync(out,"derived");const sha=p=>crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
  fs.writeFileSync(path.join(root,"portrait-cutout.json"),JSON.stringify({source:"portrait.jpg",sha256:sha(src),cutoutSha256:sha(out)}));
  assert.equal(cutoutFile(root,src),out);fs.writeFileSync(src,"other");assert.equal(cutoutFile(root,src),null);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("sound effects timeline is a valid PCM WAV with nonzero timed cues",()=>{
 const {writeEffects}=require("../lib/football"),dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-effects-"));
 try{const f=path.join(dir,"effects.wav");writeEffects(f,plan(pilot));const b=fs.readFileSync(f);
  assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.readUInt32LE(24),16000);assert.equal(b.readUInt32LE(40),30*16000*2);
  assert.ok(b.subarray(44).some(x=>x!==0));assert.ok(b.subarray(44,44+16000*2*3).every(x=>x===0));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test("reused clips seek to different safe positions without shortening the scene",()=>{
 const {clipStart}=require("../lib/football");
 assert.equal(clipStart(6.5,3.5,0),0);
 assert.ok(clipStart(6.5,3.5,1)>0);
 assert.notEqual(clipStart(6.5,3.5,1),clipStart(6.5,3.5,2));
 assert.equal(clipStart(6.5,3.5,1,2),0);
 assert.ok(clipStart(6.5,3.5,2,2)>0);
 assert.ok(clipStart(6.5,3.5,3)<=6.5-3.5);
 assert.equal(clipStart(2,3.5,4),0);
 assert.equal(clipStart(null,3.5,4),0);
});

test("comparison layouts alternate and percentage bars represent absolute 0–100%",()=>{
 const {comparisonPresentation}=require("../lib/football");
 assert.deepEqual(comparisonPresentation({left:8,right:6},1),{layout:"center",barMax:8,percentage:false});
 assert.deepEqual(comparisonPresentation({left:87.3,right:80,leftText:"87.3%",rightText:"80%"},2),{layout:"split",barMax:100,percentage:true});
 assert.equal(comparisonPresentation({left:-4,right:3},3).barMax,null);
 assert.equal(comparisonPresentation({left:0,right:0},3).barMax,0);
});

test("long series keeps runtime, summarizes oriented results and tied categories",()=>{
 const p=structuredClone(pilot);p.openingSeconds=10;p.closingSeconds=14;
 p.players.third="THIRD PLAYER";p.rounds.push({left:"third",right:"messi",metrics:[{title:"Tie",left:1,right:1,better:"higher"},{title:"Goals",left:0,right:2,better:"higher"}]});
 const scenes=plan(p),summary=scenes.find(s=>s.kind==="summary");
 assert.equal(scenes[0].duration,5);assert.equal(summary.duration,16);assert.equal(scenes.at(-1).duration,3);
 assert.equal(summary.focus,"messi");assert.equal(summary.wins,1);assert.equal(summary.losses,1);
 assert.equal(summary.draws,0);assert.equal(summary.points,2);assert.equal(summary.against,2);assert.equal(summary.tied,1);
 assert.equal(scenes.reduce((a,s)=>a+s.duration,0),66);
});
test("winner clips reserved for results and only used once throughout series",()=>{
 const {assignWinnerClips}=require("../lib/football");
 const p=structuredClone(pilot);p.rounds.push(structuredClone(p.rounds[0]));
 const scenes=plan(p),files=assignWinnerClips(scenes,{mbappe:{clips:["a.webm"]},messi:{clips:["b.mp4","c.mp4"]}});
 assert.equal([...files.values()].filter(x=>x==="a.webm").length,1);
 assert.equal(scenes[[...files.entries()].find(([i,f])=>f==="a.webm")[0]].kind,"result");
 assert.equal(new Set(files.values()).size,files.size);
});

test("NVENC is explicitly requested and preserves Windows-compatible format",()=>{
 const {videoCodecArgs}=require("../lib/football");
 const args=videoCodecArgs(false,"h264_nvenc");
 assert.equal(args[args.indexOf("-c:v")+1],"h264_nvenc");
 assert.equal(args[args.indexOf("-pix_fmt")+1],"yuv420p");
 assert.equal(args.includes("-crf"),false);
});

test("V7 compact pilot lasts 45 seconds for seven metrics, counts ties honestly",()=>{
 const {pilotSeconds,isCinematic}=require("../lib/football");
 const p=structuredClone(pilot);p.style="cinematic-v7";
 p.rounds[0].metrics=Array.from({length:7},(_,i)=>({...p.rounds[0].metrics[0],left:i===2?8:7}));
 const scenes=plan(p);assert.equal(isCinematic(p),true);
 assert.equal(pilotSeconds(7),45);assert.equal(scenes.reduce((a,s)=>a+s.duration,0),45);
 assert.equal(scenes.filter(s=>s.kind==="match").length,0);
 assert.equal(scenes.filter(s=>s.kind==="winner"&&s.winner===null).length,1);
 const result=scenes.find(s=>s.kind==="result");assert.equal(result.rightScore,6);assert.equal(result.leftScore,0);
 assert.equal(result.duration,5);
});
test("V7 clip priority shows category winner first, reserves another clip for final",()=>{
 const {assignWinnerClips}=require("../lib/football");
 const p=structuredClone(pilot);p.style="cinematic-v7";
 const scenes=plan(p),clips={mbappe:{clips:["a.webm","b.mp4","c.mov"]},messi:{clips:["d.mp4"]}};
 const assignments=assignWinnerClips(scenes,clips,true);
 assert.equal(new Set(assignments.values()).size,assignments.size);
 const a=[...assignments].find(([,f])=>f==="a.webm");
 const b=[...assignments].find(([,f])=>f==="b.mp4");
 assert.equal(scenes[a[0]].kind,"winner");assert.equal(scenes[b[0]].kind,"result");
 assert.equal(scenes[[...assignments].find(([,f])=>f==="c.mov")[0]].kind,"winner");
});

test("V8 pilot timing, score and ties preserve V7 data semantics",()=>{
 const {isCinematic}=require("../lib/football");
 const p=structuredClone(pilot);p.style="cinematic-v8";
 p.rounds[0].metrics=Array.from({length:7},(_,i)=>({...p.rounds[0].metrics[0],left:i===2?8:7}));
 const v8=plan(p);p.style="cinematic-v7";
 assert.deepEqual(v8,plan(p));assert.equal(isCinematic({style:"cinematic-v8"}),true);
 assert.equal(v8.reduce((a,s)=>a+s.duration,0),45);
 assert.equal(v8.find(s=>s.kind==="result").rightScore,6);
});

test("locked output is preserved and completed render is published under a unique name",()=>{
 const {publishOutput,isOutputName}=require("../lib/football");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-publish-"));
 try{
  const dest=path.join(dir,"sample-preview.mp4"),stage=path.join(dir,".stage.partial.mp4");
  fs.writeFileSync(dest,"previous");fs.writeFileSync(stage,"finished");
  const io={...fs,renameSync(a,b){if(b===dest)throw Object.assign(new Error("locked"),{code:"EPERM"});fs.renameSync(a,b);}};
  const actual=publishOutput(stage,dest,true,{io,warn:()=>{}});
  assert.notEqual(actual,dest);assert.equal(isOutputName("sample",path.basename(actual)),true);
  assert.equal(fs.readFileSync(dest,"utf8"),"previous");
  assert.equal(fs.readFileSync(actual,"utf8"),"finished");assert.equal(fs.existsSync(stage),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("if both publication attempts fail, finished temporary video survives",()=>{
 const {publishOutput}=require("../lib/football");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-publish-"));
 try{
  const dest=path.join(dir,"sample.mp4"),stage=path.join(dir,".stage.partial.mp4");
  fs.writeFileSync(dest,"old");fs.writeFileSync(stage,"finished");
  const io={...fs,renameSync(){throw Object.assign(new Error("locked"),{code:"EPERM"});}};
  assert.throws(()=>publishOutput(stage,dest,true,{io,warn:()=>{}}),/Tamamlanmış video korunuyor/);
  assert.equal(fs.readFileSync(stage,"utf8"),"finished");assert.equal(fs.readFileSync(dest,"utf8"),"old");
  assert.equal(publishOutput(stage,dest,true,{warn:()=>{}}),dest);assert.equal(fs.readFileSync(dest,"utf8"),"finished");
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("output name validation accepts only own project and render variants",()=>{
 const {isOutputName}=require("../lib/football");
 for(const n of ["sample.mp4","sample-preview.mp4","sample-preview-render-1234567890123-aabbccddeeff.mp4","sample-render-1234567890123-abcdefabcdef.mp4"])assert.ok(isOutputName("sample",n));
 for(const n of ["../sample.mp4",".sample-preview.mp4-123.partial.mp4","other-render-1234567890123-aabbccddeeff.mp4","sample-render-1234567890123-abc.mp4"])assert.equal(isOutputName("sample",n),false);
});

test("V9 short category reveal uses 2+3 seconds, preserves total and score",()=>{
 const {isCinematic}=require("../lib/football");
 const p=structuredClone(pilot);p.style="cinematic-v9";
 p.rounds[0].metrics=Array.from({length:7},(_,i)=>({...p.rounds[0].metrics[0],left:i===2?8:7}));
 const v9=plan(p);
 assert.equal(isCinematic(p),true);
 assert.equal(v9.reduce((a,s)=>a+s.duration,0),45);
 assert.ok(v9.filter(s=>s.kind==="compare").every(s=>s.duration===2));
 assert.ok(v9.filter(s=>s.kind==="winner").every(s=>s.duration===3));
 assert.equal(v9.find(s=>s.kind==="result").rightScore,6);
 assert.equal(v9.filter(s=>s.kind==="winner"&&!s.winner).length,1);
 p.style="cinematic-v8";assert.ok(plan(p).filter(s=>s.kind==="compare").every(s=>s.duration===2.5));
});

test("V10 reserves final footage and varies limited clips, keeping 45 seconds",()=>{
 const {assignV10Clips,alignReveals}=require("../lib/football");
 const p=structuredClone(pilot);p.style="cinematic-v10";
 p.rounds[0].metrics=Array.from({length:7},()=>({...p.rounds[0].metrics[0],left:8,right:6}));
 const scenes=plan(p),assign=assignV10Clips(scenes,{messi:{clips:["a.webm"]}});
 assert.equal(assign.size,3);
 assert.equal(assign.get(scenes.findIndex(s=>s.kind==="result")),"a.webm");
 assert.equal(scenes.reduce((a,s)=>a+s.duration,0),45);
 const synced=alignReveals(scenes,[5.13,10.17,14.9]);
 assert.equal(synced.adjusted,3);
 assert.equal(Math.round(synced.scenes.reduce((a,s)=>a+s.duration,0)*30),1350);
 assert.deepEqual(synced.scenes.map(s=>s.winner),scenes.map(s=>s.winner));
 assert.ok(synced.scenes.filter(s=>s.kind==="compare").every(s=>s.duration>=1.8&&s.duration<=2.2));
 assert.equal(scenes[1].duration,2);
});

test("V11 reserves unique archive clips for finals and preserves score/duration",()=>{
 const {assignV11Clips,mediaLayout,alignReveals}=require("../lib/football");
 const p=structuredClone(pilot);p.style="cinematic-v11";
 p.rounds[0].metrics=Array.from({length:7},(_,i)=>({title:"Metric "+i,left:2,right:1,better:"higher"}));
 const scenes=plan(p),chosen=assignV11Clips(scenes,{messi:{clips:["one.webm"]}});
 assert.equal(scenes.reduce((n,s)=>n+s.duration,0),45);
 assert.equal(chosen.size,1);assert.equal(scenes[[...chosen.keys()][0]].kind,"result");
 assert.equal(scenes.find(s=>s.kind==="result").leftScore,7);
 const many=assignV11Clips(scenes,{messi:{clips:["one.webm","two.mp4"]}});
 assert.equal(new Set(many.values()).size,2);
 assert.ok(mediaLayout(9/16).mediaW<mediaLayout(16/9).mediaW);
 const aligned=alignReveals(scenes,[5.3],9);
 assert.equal(aligned.scenes.reduce((n,s)=>n+s.duration,0),45);
 assert.equal(aligned.adjusted,1);
});
test("V11 beat grid estimates regular pulses and rejects sparse observations",()=>{
 const {beatGrid}=require("../lib/football");
 const onsets=Array.from({length:40},(_,i)=>.1+i*.5);
 const beat=beatGrid(onsets,20);
 assert.ok(beat);assert.equal(beat.bpm,120);assert.ok(beat.coverage>.9);
 assert.equal(beatGrid([.1,2,3],20),null);
});

test("V12 50 second pilot preserves ties and reserves nonoverlapping footage",()=>{
 const {assignV12Clips,v12PilotSeconds,alignReveals}=require("../lib/football");
 const p=structuredClone(pilot);p.style="cinematic-v12";
 p.rounds[0].metrics=Array.from({length:7},(_,i)=>({title:"Metric "+i,left:i===1?1:2,right:1,better:"higher"}));
 const scenes=plan(p);
 assert.equal(v12PilotSeconds(7),50);assert.equal(scenes.reduce((n,s)=>n+s.duration,0),50);
 assert.equal(scenes.find(s=>s.kind==="result").leftScore,6);
 assert.equal(scenes.filter(s=>s.kind==="winner"&&!s.winner).length,1);
 const clips=assignV12Clips(scenes,{messi:{clips:["one.webm"]}},()=>6.6);
 assert.equal(clips.size,2);
 const final=scenes.findIndex(s=>s.kind==="result"), category=scenes.findIndex(s=>s.kind==="winner");
 assert.ok(clips.has(final)&&clips.has(category));
 assert.ok(clips.get(category).start+scenes[category].duration<=clips.get(final).start+1e-6);
 assert.equal(assignV12Clips(scenes,{messi:{clips:["short.webm"]}},()=>2).size,0);
 assert.equal(assignV12Clips(scenes,{messi:{clips:["bad.webm"]}},()=>null).size,0);
 const shifted=alignReveals(scenes,[5.7],9).scenes;
 assert.equal(Math.round(shifted.reduce((n,s)=>n+s.duration,0)*30),1500);
 p.style="cinematic-v11";assert.equal(plan(p).reduce((n,s)=>n+s.duration,0),45);
});

test("V13 keeps V12 timing and tie semantics without changing earlier styles",()=>{
 const p=structuredClone(pilot);p.style="cinematic-v13";
 p.rounds[0].metrics=Array.from({length:7},(_,i)=>({title:"METRIC "+i,left:i===1?1:2,right:1,better:"higher"}));
 const scenes=plan(p);
 assert.equal(scenes.reduce((n,s)=>n+s.duration,0),50);
 assert.equal(scenes.find(s=>s.kind==="result").leftScore,6);
 assert.equal(scenes.filter(s=>s.kind==="winner"&&!s.winner).length,1);
 assert.equal(scenes.length,17);
 p.style="cinematic-v12";assert.deepEqual(plan(p),scenes);
});

test("V14 preserves 50 seconds, prefers wide footage and cycles remaining photos without skipping",()=>{
 const {assignV12Clips,assignHighlightPhotos,isCinematic}=require("../lib/football");
 const p=structuredClone(pilot);p.style="highlight-v14";
 p.rounds[0].metrics=Array.from({length:7},()=>({title:"GOALS",left:8,right:6,better:"higher"}));
 const scenes=plan(p);
 assert.equal(isCinematic(p),true);
 assert.equal(scenes.reduce((n,s)=>n+s.duration,0),50);
 assert.equal(scenes.find(s=>s.kind==="result").leftScore,7);
 const images={messi:{clips:["vertical","wide"],winners:["photo-a","photo-b"],portrait:"portrait"}};
 const clips=assignV12Clips(scenes,images,()=>4,f=>f==="wide"?16/9:9/16);
 assert.equal(clips.get(scenes.findIndex(s=>s.kind==="result")).file,"wide");
 assert.equal(clips.get(scenes.findIndex(s=>s.kind==="winner")).file,"vertical");
 const photos=assignHighlightPhotos(scenes,images,clips);
 assert.deepEqual([...photos.values()],["photo-a","photo-b","portrait","photo-a","photo-b","portrait"]);
 assert.ok([...photos.keys()].every(i=>!clips.has(i)));
});

test("V15 reserves explicit category media and uses alternate portraits without changing timing",()=>{
 const {assignV12Clips,assignHighlightPhotos,plan}=require("../lib/football");
 const p={title:"A VS B",players:{a:"A",b:"B"},style:"highlight-v15",rounds:[{left:"a",right:"b",metrics:[{title:"GOALS",left:3,right:1,better:"higher"},{title:"ASSISTS",left:2,right:1,better:"higher"},{title:"PASS ACCURACY",left:80,right:70,better:"higher"}]}]};
 const scenes=plan(p),idx=title=>scenes.findIndex(s=>s.kind==="winner"&&s.metric.title===title),end=scenes.findIndex(s=>s.kind==="result");
 assert.equal(scenes.reduce((n,s)=>n+s.duration,0),26);
 const images={a:{portrait:"p",winners:["w"],alternatePortraits:["p2"],clips:["general","goal"],reservedClips:["goal"],categoryClips:{goals:"goal"},categoryPhotos:{assists:"assist-photo"}}};
 const clips=assignV12Clips(scenes,images,()=>7,null,true);
 assert.equal(clips.get(idx("GOALS")).file,"goal");
 assert.equal(clips.has(idx("ASSISTS")),false);
 assert.equal(clips.get(end).file,"general");
 const selected=assignHighlightPhotos(scenes,images,clips,true);
 assert.equal(selected.get(idx("ASSISTS")),"assist-photo");
});

test("V16 fixes one primary video and never chooses alternate/category media",()=>{
 const {plan,assignV16Clips,isCinematic}=require("../lib/football");
 const p=structuredClone(pilot);p.style="highlight-v16";
 p.rounds[0].metrics=Array.from({length:7},(_,i)=>({title:"METRIC "+i,left:i===1?1:3,right:1,better:"higher"}));
 const scenes=plan(p);
 assert.equal(isCinematic(p),true);
 assert.equal(scenes.reduce((n,s)=>n+s.duration,0),50);
 const group={primaryClip:"main.mp4",clips:["main.mp4","alternate.mp4"],categoryClips:{goals:"category.mp4"}};
 const clips=assignV16Clips(scenes,{messi:group},()=>10);
 assert.ok(clips.size>3);
 assert.ok([...clips.values()].every(c=>c.file==="main.mp4"));
 assert.deepEqual([...clips.values()].slice(0,3).map(c=>c.start),[0,3.5,0]);
 assert.equal(assignV16Clips(scenes,{messi:{clips:["alternate.mp4"]}},()=>10).size,0);
 assert.equal(assignV16Clips(scenes,{messi:group},()=>1).size,0);
 assert.ok([...clips.keys()].every(i=>scenes[i].winner==="messi"));
});

test("V17 locked winner interval always starts at selected frame and rejects too-short ranges",()=>{
 const {assignV16Clips}=require("../lib/football");
 const scenes=[{kind:"winner",winner:"a",duration:3.5},{kind:"result",winner:"a",duration:4}];const images={a:{primaryClip:"one.mp4",clipRange:{start:5,end:10}}};const result=assignV16Clips(scenes,images,()=>20);assert.deepEqual([...result.values()].map(x=>x.start),[5,5]);assert.throws(()=>assignV16Clips(scenes,{a:{primaryClip:"one.mp4",clipRange:{start:5,end:8}}},()=>20),/kısa/);
});
