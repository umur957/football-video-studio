"use strict";
// Dated, manually researched comparison; not a live API report.
const fs=require("node:fs"),path=require("node:path");
const {plan}=require("./lib/football");
const {saveProject}=require("./lib/football-proje");
const comparison="https://www.ronaldostats.app/ronaldo-vs-messi";
const ucl="https://www.uefa.com/uefachampionsleague/news/0257-0e910cf2494a-5185150de9d4-1000--champions-league-all-time-top-scorers-cristiano-/";
const ronaldoPhoto="https://commons.wikimedia.org/wiki/File:Cristiano_RonaldoEn_el_Real_Madrid.JPG";
const messiPhoto="https://commons.wikimedia.org/wiki/File:Leo_Messi_(cropped).jpg";
function careerProject(){
 const people=[{folder:"cristiano-ronaldo",name:"Cristiano Ronaldo",id:"",goals:992},{folder:"lionel-messi",name:"Lionel Messi",id:"",goals:937}];
 const rows=[
  ["CAREER GOALS",992,937],["CAREER ASSISTS",293,410],["HAT-TRICKS",67,62],
  ["FREE KICK GOALS",66,76],["HEADED GOALS",162,31],["UCL GOALS",140,129],
  ["INTERNATIONAL GOALS",146,126],["LEAGUE TITLES",8,12],
  ["UCL TITLES",5,4],["EUROPEAN GOLDEN SHOES",4,6],["BALLON D'OR",5,8],["WORLD CUP TITLES",0,1]
 ];
 const metrics=rows.map(([title,left,right])=>({title,left,right,better:"higher",sourceUrl:title==="UCL GOALS"?ucl:comparison}));
 const project={title:"RONALDO VS MESSI",subtitle:"CR 23 DEC / LM 28 NOV 2026",style:"highlight-v16",openingSeconds:3,closingSeconds:2,
  players:{"cristiano-ronaldo":"CRISTIANO RONALDO","lionel-messi":"LIONEL MESSI"},
  rounds:[{left:"cristiano-ronaldo",right:"lionel-messi",metrics}],
  source:{provider:"Dated career snapshot",checkedAt:"2027-01-01",playerDates:{ronaldo:"2026-12-23",messi:"2026-11-28"},players:people,
  urls:[comparison,ucl,"https://messixronaldo.com/messi-vs-ronaldo"],
  note:"Not live. Career totals follow the linked comparison site's definitions; assists and trophy counts vary between sources. UCL goals cross-checked with UEFA. Goal totals cross-checked with MessiXRonaldo. Recheck before publication. Equal-weight category tally is editorial, not a scientific GOAT ranking."}};
 const candidates=[
  {folder:people[0].folder,name:"CRISTIANO RONALDO",candidates:[{title:"Cristiano Ronaldo · Real Madrid (2016)",page:ronaldoPhoto,artist:"Rubén Ortega",license:"CC BY-SA 4.0"}]},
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
if(require.main===module){
 try{const r=createCareer(__dirname,process.argv[2]||"ronaldo-messi-career");console.log("Proje hazır: "+r.dest+" · "+r.seconds+" sn. Panelde portre adaylarını ve istatistik kaynaklarını kontrol et.");}
 catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={careerProject,createCareer};
