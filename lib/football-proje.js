"use strict";
const fs=require("node:fs"),path=require("node:path"),{plan}=require("./football");
const METRICS=[
 ["goals","GOALS",0],["assists","ASSISTS",0],["goals_per90","GOALS PER 90",2],
 ["chances_created","CHANCES CREATED",0],["touches_opp_box","OPPOSITION BOX TOUCHES",0],["pass_accuracy","PASS ACCURACY",1,"%"],
 ["duel_won","DUELS WON",0],["assists_per90","ASSISTS PER 90",2],["chances_created_per90","CHANCES CREATED / 90",2],
 ["touches_opp_box_per90","BOX TOUCHES / 90",2],["duel_won_per90","DUELS WON / 90",2],["touches","TOUCHES",0],["accurate_passes","ACCURATE PASSES",0]
];
const validId=x=>typeof x==="string"&&/^p_[A-Za-z0-9]{6}$/.test(x);
const validJob=x=>typeof x==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x)&&x.length<=64;
const ok=(v,m)=>{if(!v)throw new Error(m);};
const finite=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const slug=s=>s.normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,40).replace(/-+$/,"");
function makeProject(report,{main,count=12,metricCount=7,minimum=270,opponents}={}){
 ok(report?.source==="PitchAPI"&&Array.isArray(report.players)&&Array.isArray(report.matchIssues)&&Array.isArray(report.playerIssues),"Geçerli season.json gerekli.");
 ok(report.matchesFetched>0&&report.matchesListed===report.matchesFetched&&!report.matchIssues.length,"Maç kapsamı/period uyarısı var. Veriyi incelemeden video oluşturma.");
 ok(!report.playerIssues.some(x=>["empty_players","invalid_player","duplicate_player"].includes(x.reason)),"Oyuncu kayıtlarında kapsam uyarısı var. Önce doğrula.");
 ok(validId(main),"Ana oyuncu ID gerekli (p_...).");
 ok(Number.isInteger(count)&&count>=1&&count<=12&&Number.isInteger(metricCount)&&metricCount>=1&&metricCount<=7,"1–12 rakip ve 1–7 kategori seç.");
 ok(Number.isInteger(minimum)&&minimum>=1,"Minimum dakika geçersiz.");
 const eligible=report.players.filter(p=>validId(p.id)&&typeof p.name==="string"&&p.name.trim()&&finite(p.values?.goals)&&finite(p.values?.minutes_played)&&p.values.minutes_played>=minimum);
 const ids=new Set();for(const p of eligible){ok(!ids.has(p.id),"Tekrarlı oyuncu ID: "+p.id);ids.add(p.id);}
 const hero=eligible.find(p=>p.id===main);ok(hero,"Ana oyuncu bulunamadı veya dakika/gol kapsamı yetersiz.");
 let rivals;
 if(opponents){
  ok(opponents.length===count&&new Set(opponents).size===count&&!opponents.includes(main),"Rakip ID listesi benzersiz olmalı ve sayıyla eşleşmeli.");
  rivals=opponents.map(id=>eligible.find(p=>p.id===id));ok(rivals.every(Boolean),"Rakiplerden biri bulunamadı veya veri kapsamı/dakika yetersiz.");
 }else rivals=eligible.filter(p=>p.id!==main).sort((a,b)=>b.values.goals-a.values.goals||a.name.localeCompare(b.name)||a.id.localeCompare(b.id)).slice(0,count);
 ok(rivals.length===count,"Yeterli rakip yok.");
 const all=[hero,...rivals];
 const available=METRICS.filter(([key])=>all.every(p=>finite(p.values[key])));
 ok(available.length>=metricCount,"Tüm oyuncularda eksiksiz ortak kategori sayısı "+available.length+": "+available.map(m=>m[0]).join(", ")+". --kategori ile daha az kategori seç veya farklı rakipler belirle.");
 const metrics=available.slice(0,metricCount);
 const people=all.map((p,i)=>({id:p.id,name:p.name,folder:String(i+1).padStart(2,"0")+"-"+(slug(p.name)||"player"),minutes:p.values.minutes_played,goals:p.values.goals,teamIds:p.teamIds||[]}));
 const players=Object.fromEntries(people.map(p=>[p.folder,p.name.toUpperCase()]));
 const renderMetric=(p,q,[key,title,dec,suffix=""])=>{
  const a=Number(p.values[key].toFixed(dec)),b=Number(q.values[key].toFixed(dec));
  return {title,left:a,right:b,better:"higher",leftText:a.toFixed(dec)+suffix,rightText:b.toFixed(dec)+suffix,sourceKey:key};
 };
 const date=String(report.retrievedAt||"").slice(0,10);ok(/^\d{4}-\d{2}-\d{2}$/.test(date),"Veri çekim tarihi eksik.");
 const shortName=hero.name.trim().split(/\s+/).at(-1).toUpperCase();
 const leagueLabel=report.league==="l_0bfbkO"?"UCL":report.league;
 const project={title:shortName+" VS "+count+" "+(leagueLabel==="UCL"?"UCL ":"")+"SCORERS",subtitle:leagueLabel+" "+report.season+" | PITCHAPI | "+date,openingSeconds:10,closingSeconds:14,
  players,rounds:rivals.map((p,i)=>({left:people[0].folder,right:people[i+1].folder,metrics:metrics.map(m=>renderMetric(hero,p,m))})),
  source:{provider:"PitchAPI",league:report.league,season:report.season,retrievedAt:report.retrievedAt,matches:report.matchesFetched,minimumMinutes:minimum,
  selection:opponents?"Explicit opponent IDs":"Most goals among eligible opponents; name tiebreak",metrics:metrics.map(x=>x[0]),verifiedNonAppearances:(report.verifiedNonAppearances||[]).filter(x=>all.some(p=>p.id===x.playerId)),players:people}};
 const seconds=plan(project).reduce((n,x)=>n+x.duration,0);
 return {project,people,seconds};
}
function saveProject(root,job,result){
 ok(validJob(job),"Geçersiz iş adı.");
 const dest=path.join(root,"uretim",job);
 fs.mkdirSync(path.join(root,"uretim"),{recursive:true});
 try{fs.mkdirSync(dest);}catch(e){if(e.code==="EEXIST")throw new Error("İş zaten var; yeni iş adı seç.");throw e;}
 for(const p of result.people)fs.mkdirSync(path.join(dest,"players",p.folder),{recursive:true});
 fs.writeFileSync(path.join(dest,"football.json"),JSON.stringify(result.project,null,2)+"\n",{flag:"wx"});
 fs.writeFileSync(path.join(dest,"OYUNCULAR.txt"),result.people.map(p=>p.name+" | "+p.id+" | players/"+p.folder+"/portrait.jpg").join("\n")+"\n",{flag:"wx"});
 return dest;
}
function copyProjectMedia(root,fromJob,toJob){
 ok(validJob(fromJob)&&validJob(toJob)&&fromJob!==toJob,"Geçersiz medya kaynak/hedef işi.");
 const get=job=>{const dir=path.join(root,"uretim",job);return {dir,project:JSON.parse(fs.readFileSync(path.join(dir,"football.json"),"utf8").replace(/^\uFEFF/,""))};};
 const from=get(fromJob),to=get(toJob);
 const source=from.project.source?.players,target=to.project.source?.players;
 ok(Array.isArray(source)&&Array.isArray(target),"Medya kopyalamak için PitchAPI oyuncu kimlikleri gerekli.");
 const index=new Map(source.map(p=>[p.id,p.folder]));
 let count=0;
 const copy=(a,b)=>{
  if(fs.existsSync(b)||!fs.existsSync(a)||!fs.lstatSync(a).isFile())return;
  fs.copyFileSync(a,b,fs.constants.COPYFILE_EXCL);count++;
 };
 for(const p of target){
  const old=index.get(p.id);
  if(!old)continue;
  ok(validJob(old)&&validJob(p.folder),"Geçersiz oyuncu klasörü.");
  const a=path.join(from.dir,"players",old),b=path.join(to.dir,"players",p.folder);
  if(!fs.existsSync(a))continue;
  for(const name of fs.readdirSync(a)){
   if(/^(portrait\.(jpg|jpeg|png|webp)|portrait-cutout\.(png|json)|winner(?:-(?:[1-9]|1[0-2]))?\.(jpg|jpeg|png|webp|mp4|mov|webm|mkv)|ATIF\.txt)$/i.test(name))copy(path.join(a,name),path.join(b,name));
  }
 }
 for(const name of ["music.wav","music.mp3","music.m4a","music.ogg","music.flac"])copy(path.join(from.dir,name),path.join(to.dir,name));
 return count;
}
// Independent short edit from an existing calculated round.
function pilotProject(project,roundIndex,style="cinematic-v13"){
 ok(["cinematic-v13","highlight-v14"].includes(style),"Geçersiz pilot kurgu modu.");
 plan(project);
 ok(Number.isInteger(roundIndex)&&roundIndex>=0&&roundIndex<project.rounds.length,"Geçersiz pilot karşılaşması.");
 const r=structuredClone(project.rounds[roundIndex]),folders=[r.left,r.right];
 const people=folders.map(folder=>project.source?.players?.find(p=>p.folder===folder));
 ok(people.every(p=>p&&validId(p.id)),"Pilot için kaynak oyuncu kimlikleri gerekli.");
 const short=p=>p.name.trim().split(/\s+/).at(-1).toUpperCase();
 const next={...structuredClone(project),title:short(people[0])+" VS "+short(people[1]),style,openingSeconds:3,closingSeconds:2,
 players:Object.fromEntries(folders.map(f=>[f,project.players[f]])),rounds:[r],
 source:{...structuredClone(project.source),players:structuredClone(people),selection:"Pilot subset of existing comparison",verifiedNonAppearances:(project.source.verifiedNonAppearances||[]).filter(x=>people.some(p=>p.id===x.playerId))}};
 return {project:next,people,seconds:plan(next).reduce((n,s)=>n+s.duration,0)};
}
module.exports={METRICS,makeProject,saveProject,copyProjectMedia,pilotProject};
