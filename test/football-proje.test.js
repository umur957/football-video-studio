"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {makeProject,saveProject}=require("../lib/football-proje");
const report={source:"PitchAPI",league:"l_0bfbkO",season:"2026/2027",retrievedAt:"2026-12-30T00:00:00Z",matchesFetched:108,matchesListed:108,matchIssues:[],playerIssues:[],
 players:Array.from({length:14},(_,i)=>({id:"p_"+String(i).padStart(6,"0"),name:"Player "+i,values:{goals:15-i,assists:i,minutes_played:300,goals_per90:1.001,chances_created:2,touches_opp_box:5,pass_accuracy:80.99,duel_won:3}}))};
test("12 opponents, 7 common metrics, 10 minutes, preserve provenance",()=>{
 const r=makeProject(report,{main:"p_000000"});assert.equal(r.seconds,600);assert.equal(r.people.length,13);assert.equal(r.project.rounds.length,12);assert.equal(r.project.source.matches,108);
 assert.equal(r.project.rounds[0].metrics[2].left,1);assert.equal(r.project.rounds[0].metrics[5].leftText,"81.0%");
});
test("missing is not zero, partial matches rejected",()=>{
 const copy=structuredClone(report);copy.players[1].values.chances_created=null;assert.throws(()=>makeProject(copy,{main:"p_000000"}),/ortak kategori/);
 assert.equal(makeProject(copy,{main:"p_000000",metricCount:6}).project.rounds[0].metrics.length,6);
 copy.matchIssues=[{reason:"unknown_date"}];assert.throws(()=>makeProject(copy,{main:"p_000000"}),/kapsam/);
});
test("manual rivals, directories, no overwrite",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-project-"));
 try{const r=makeProject(report,{main:"p_000000",count:1,opponents:["p_000013"]});const dest=saveProject(root,"demo",r);assert.equal(r.people[1].id,"p_000013");assert.ok(fs.existsSync(path.join(dest,"players",r.people[1].folder)));assert.throws(()=>saveProject(root,"demo",r),/zaten var/);}finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("carry local media by player ID despite folder order changes, do not copy search candidates or overwrite",()=>{
 const {copyProjectMedia}=require("../lib/football-proje");
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-media-copy-"));
 try{
  const a=makeProject(report,{main:"p_000000",count:2,opponents:["p_000001","p_000002"]});
  const b=makeProject(report,{main:"p_000000",count:2,opponents:["p_000002","p_000001"]});
  const src=saveProject(root,"old",a),dst=saveProject(root,"new",b);
  fs.writeFileSync(path.join(src,"players",a.people[1].folder,"portrait.jpg"),"correct player");
  fs.writeFileSync(path.join(src,"players",a.people[1].folder,"winner.mp4"),"clip");
  fs.writeFileSync(path.join(src,"medya-adaylari.json"),"unapproved");
  const target=path.join(dst,"players",b.people[2].folder);
  assert.equal(copyProjectMedia(root,"old","new"),2);
  assert.equal(fs.readFileSync(path.join(target,"portrait.jpg"),"utf8"),"correct player");
  assert.equal(copyProjectMedia(root,"old","new"),0);
  assert.ok(!fs.existsSync(path.join(dst,"medya-adaylari.json")));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test("pilot preserves selected statistics and source, leaves full project intact",()=>{
 const {pilotProject}=require("../lib/football-proje");
 const original=makeProject(report,{main:"p_000000"}).project,before=JSON.stringify(original);
 const p=pilotProject(original,1);
 assert.equal(p.seconds,50);assert.equal(p.project.style,"cinematic-v13");assert.equal(p.people.length,2);assert.equal(p.project.rounds.length,1);
 assert.deepEqual(p.project.rounds[0],original.rounds[1]);assert.equal(p.project.source.retrievedAt,original.source.retrievedAt);
 assert.equal(JSON.stringify(original),before);assert.throws(()=>pilotProject(original,12),/Geçersiz/);
});

test("pilot accepts explicit V14 mode; unknown modes are rejected",()=>{
 const {pilotProject,makeProject}=require("../lib/football-proje");
 const report={source:"PitchAPI",league:"l_0bfbkO",season:"2026/2027",retrievedAt:"2026-12-30T00:00:00Z",matchesFetched:2,matchesListed:2,matchIssues:[],playerIssues:[],players:[{id:"p_000001",name:"First Player",values:{goals:2,minutes_played:300,assists:1}},{id:"p_000002",name:"Second Player",values:{goals:1,minutes_played:300,assists:1}}]};
 const {project}=makeProject(report,{main:"p_000001",count:1,metricCount:2});
 const next=pilotProject(project,0,"highlight-v14");
 assert.equal(next.project.style,"highlight-v14");
 assert.equal(next.seconds,20);
 assert.notEqual(project.style,"highlight-v14");
 assert.throws(()=>pilotProject(project,0,"unknown"),/Geçersiz pilot kurgu modu/);
});

test("V16 pilot retains old project and selected round",()=>{
 const {pilotProject}=require("../lib/football-proje");
 const original=makeProject(report,{main:"p_000000"}).project;
 const next=pilotProject(original,0,"highlight-v16");
 assert.equal(next.project.style,"highlight-v16");
 assert.equal(next.seconds,50);
 assert.equal(original.style,undefined);
 assert.deepEqual(next.project.rounds[0],original.rounds[0]);
});
