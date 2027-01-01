"use strict";
// Dated, manually researched comparison; not a live API report.
const fs=require("node:fs"),path=require("node:path");
const {plan}=require("./lib/football");
const {saveProject}=require("./lib/football-proje");
const comparison="https://www.ronaldostats.app/ronaldo-vs-messi";
const ucl="https://www.uefa.com/uefachampionsleague/news/0257-0e910cf2494a-5185150de9d4-1000--champions-league-all-time-top-scorers-cristiano-/";
const ronaldoPhoto="https://commons.wikimedia.org/wiki/File:Ronaldo_in_2018.jpg";
const uclAssists="https://www.uefa.com/uefachampionsleague/news/0297-1d3e8b524832-5bf371ab86ce-1000--most-assists-in-the-champions-league-cristiano-ronaldo-leads-the-way/";
const messiPhoto="https://commons.wikimedia.org/wiki/File:Leo_Messi_(cropped).jpg";
function careerProject(){
 const people=[{folder:"cristiano-ronaldo",name:"Cristiano Ronaldo",id:"",goals:992},{folder:"lionel-messi",name:"Lionel Messi",id:"",goals:937}];
 // The source lists senior career totals with different player cutoff dates.
 const rows=[
  ["CAREER GOALS",992,937],["CAREER ASSISTS",293,410],["GOALS PER GAME",0.73,0.79],
  ["HAT-TRICKS",67,62],["PENALTY GOALS",186,115],["NON-PENALTY GOALS",806,822],
  ["FREE KICK GOALS",66,76],["HEADED GOALS",162,31],["CLUB GOALS",846,811],
  ["CAREER APPEARANCES",1352,1187],["UCL GOALS",140,129,ucl],["UCL ASSISTS",42,40,uclAssists],
  ["UCL TOP SCORER AWARDS",7,6],["UCL TITLES",5,4],["LEAGUE TITLES",8,12],
  ["DOMESTIC CUPS",6,7],["DOMESTIC SUPER CUPS",7,9],["CLUB WORLD CUP TITLES",4,3],
  ["UEFA SUPER CUPS",2,3],["EUROPEAN GOLDEN SHOES",4,6],["LEAGUE TOP SCORER AWARDS",7,10],
  ["THE BEST FIFA AWARDS",2,3],["BALLON D'OR",5,8],["EL CLASICO GOALS",18,26],
  ["INTERNATIONAL GOALS",146,126],["WORLD CUP GOALS",11,21],["NATIONAL TEAM TROPHIES",3,4],["WORLD CUP TITLES",0,1]
 ];
 const metrics=rows.map(([title,left,right,sourceUrl])=>({title,left,right,better:"higher",sourceUrl:sourceUrl||comparison}));
 const project={title:"RONALDO VS MESSI",subtitle:"CR 23 DEC / LM 28 NOV 2026",style:"highlight-v16",editVersion:17,openingSeconds:5,closingSeconds:3,
  players:{"cristiano-ronaldo":"CRISTIANO RONALDO","lionel-messi":"LIONEL MESSI"},
  rounds:[{left:"cristiano-ronaldo",right:"lionel-messi",metrics}],
  source:{provider:"Dated career snapshot",checkedAt:"2027-01-01",playerDates:{ronaldo:"2026-12-23",messi:"2026-11-28"},players:people,
  urls:[comparison,ucl,uclAssists],
  note:"Not live. Career totals follow the linked comparison site's definitions; assists and trophy counts vary between sources. UCL goals cross-checked with UEFA. Goal totals cross-checked with MessiXRonaldo. Recheck before publication. Equal-weight category tally is editorial, not a scientific GOAT ranking."}};
 const candidates=[
  {folder:people[0].folder,name:"CRISTIANO RONALDO",candidates:[{title:"Cristiano Ronaldo · Real Madrid (2018)",page:ronaldoPhoto,artist:"Антон Зайцев",license:"CC BY-SA 3.0"}]},
  {folder:people[1].folder,name:"LIONEL MESSI",candidates:[{title:"Lionel Messi · Barcelona (2014)",page:messiPhoto,artist:"L.F.Salas",license:"CC BY 2.0"}]}
 ];
 return {project,people,candidates,seconds:plan(project).reduce((a,s)=>a+s.duration,0)};
}
function createCareer(root,job="ronaldo-messi-career"){
 const result=careerProject(),dest=saveProject(root,job,result);
 fs.writeFileSync(path.join(dest,"medya-adaylari.json"),JSON.stringify(result.candidates,null,2)+"\n",{flag:"wx"});
 fs.writeFileSync(path.join(dest,"KAYNAKLAR.txt"),[
  "CAREER SNAPSHOT — checked 2027-01-01",result.project.source.note,
  "Ronaldo: 2026-12-23; Messi: 2026-11-28",
  ...result.project.source.urls,
  "PORTRAITS (verify identity and license before upload):",ronaldoPhoto,messiPhoto,
  "Desired winner clips (not included; commercial permission not verified):",
  "Ronaldo: Camp Nou, Spanish Super Cup, 2017-08-13 shirt celebration.",
  "Messi: Santiago Bernabeu, La Liga, 2017-04-23 shirt celebration.",
  "Upload only permission-cleared local winner.mp4 or winner.webm; absent clips fall back to the primary portrait."
 ].join("\n")+"\n",{flag:"wx"});
 return {dest,seconds:result.seconds};
}
function upgradeCareer(root,job="ronaldo-messi-career"){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(job)||job.length>64)throw Error("Geçersiz proje adı.");
 const dir=path.join(root,"uretim",job),file=path.join(dir,"football.json");
 if(!fs.lstatSync(dir).isDirectory()||!fs.lstatSync(file).isFile())throw Error("Proje dosyası geçersiz.");
 const old=JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));
 const {project,seconds}=careerProject();
 if(old.rounds?.length!==1||old.rounds[0].left!=="cristiano-ronaldo"||old.rounds[0].right!=="lionel-messi")throw Error("Bu işlem yalnız Ronaldo–Messi kariyer projesinde kullanılabilir.");
 if(old.editVersion===17)return {dest:dir,seconds:plan(old).reduce((n,s)=>n+s.duration,0),unchanged:true};
 const backup=path.join(dir,"football-before-v17.json"),tmp=path.join(dir,".football-v17-"+process.pid+".tmp");
 fs.copyFileSync(file,backup,fs.constants.COPYFILE_EXCL);
 try{fs.writeFileSync(tmp,JSON.stringify({...old,...project},null,2)+"\n",{flag:"wx"});fs.renameSync(tmp,file);}
 finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
 return {dest:dir,seconds};
}
// Default to full-resolution final; explicit --720p allows the reviewed preview.
function publishPack(root,job="ronaldo-messi-career",output=null,{preview720=false}={}){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(job)||job.length>64)throw Error("Geçersiz proje adı.");
 const dir=path.join(root,"uretim",job),project=JSON.parse(fs.readFileSync(path.join(dir,"football.json"),"utf8"));
 if(project.editVersion!==17||project.rounds[0]?.left!=="cristiano-ronaldo"||project.rounds[0]?.right!=="lionel-messi")throw Error("Önce V17 kariyer projesini oluştur.");
 const scenes=plan(project),seconds=scenes.reduce((n,s)=>n+s.duration,0),videos=path.join(dir,"Videos");
 const {isOutputName}=require("./lib/football");
 const candidates=fs.readdirSync(videos).filter(n=>isOutputName(job,n)&&(preview720?n.includes("-preview"):!n.includes("-preview"))&&fs.lstatSync(path.join(videos,n)).isFile()).sort((a,b)=>fs.statSync(path.join(videos,b)).mtimeMs-fs.statSync(path.join(videos,a)).mtimeMs);
 if(output&&!candidates.includes(output))throw Error("Geçersiz final dosyası.");
 const selected=output||candidates[0];if(!selected)throw Error(preview720?"Önce 720p önizlemeyi üret.":"Önce 1080p final videoyu üret veya --720p ekle.");
 const video=path.join(videos,selected),{ffmpeg,ffprobe}=require("./ff-yol"),{execFileSync}=require("node:child_process");
 const probe=JSON.parse(execFileSync(ffprobe,["-v","error","-show_entries","stream=codec_type,width,height:format=duration","-of","json",video],{encoding:"utf8",windowsHide:true}));
 const v=probe.streams.find(s=>s.codec_type==="video");
 if(v?.width!==(preview720?1280:1920)||v?.height!==(preview720?720:1080)||!probe.streams.some(s=>s.codec_type==="audio")||Math.abs(Number(probe.format.duration)-seconds)>1)throw Error("Video "+(preview720?"720p":"1080p")+", sesli ve güncel süreyle eşleşmeli. Yeniden üret.");
 const staging=fs.mkdtempSync(path.join(dir,".publish-")),dest=path.join(dir,"Yayin-paketi-"+Date.now());
 try{
  execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-ss","2.5","-i",video,"-frames:v","1","-vf","scale=1280:720","-q:v","3",path.join(staging,"thumbnail.jpg")],{windowsHide:true});
  const title="Ronaldo vs Messi | 28 Career Stats Compared (2026)";
  const parts=[title,"","Cristiano Ronaldo vs Lionel Messi in 28 career categories, from goals and assists to awards and trophies. Who would you pick? Comment below.","","Data dates: Ronaldo 23 Dec 2026 / Messi 28 Nov 2026 (different cutoff dates).","Category tally uses equal weights and is an editorial comparison, not a definitive GOAT ranking. Some categories overlap. Definitions and totals vary by source.","","STATISTICS SOURCES",...project.source.urls,"","MEDIA CREDITS (review against the final video; credits alone do not grant permission)"];
  for(const [folder,name] of Object.entries(project.players)){const f=path.join(dir,"players",folder,"ATIF.txt");parts.push(name,fs.existsSync(f)?fs.readFileSync(f,"utf8").trim():"MISSING — add verified credits and permissions.");}
  const a=path.join(dir,"ATIF.txt");parts.push("MUSIC",fs.existsSync(a)?fs.readFileSync(a,"utf8").trim():"MISSING — add verified music attribution.","","#Ronaldo #Messi #Football");
  fs.writeFileSync(path.join(staging,"title.txt"),title+"\n");fs.writeFileSync(path.join(staging,"description.txt"),parts.join("\n")+"\n");
  fs.writeFileSync(path.join(staging,"CHECKLIST.txt"),"Selected export ("+(preview720?"720p reviewed preview":"1080p final")+"): "+selected+"\nReview the actual render, portrait identities, every statistic, soundtrack terms, footage rights and required attribution/ShareAlike obligations before uploading. This is a draft, not approval or automatic publishing.\n");
  fs.renameSync(staging,dest);return {dest,video};
 }finally{if(fs.existsSync(staging))fs.rmSync(staging,{recursive:true,force:true});}
}
if(require.main===module){
 try{const args=process.argv.slice(2),job=args.find(x=>!x.startsWith("--"))||"ronaldo-messi-career";
 if(args.includes("--paket")){const r=publishPack(__dirname,job,null,{preview720:args.includes("--720p")});console.log("Yayın taslağı hazır: "+r.dest);}
 else{const r=args.includes("--guncelle")?upgradeCareer(__dirname,job):createCareer(__dirname,job);console.log("Proje hazır: "+r.dest+" · "+r.seconds+" sn. Mevcut medya korunur; istatistik ve izinleri yayın öncesi kontrol et.");}}
 catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={careerProject,createCareer,upgradeCareer,publishPack};
