"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {careerProject,createCareer,upgradeCareer}=require("../football-kariyer");
const {plan}=require("../lib/football");
const {projectInfo}=require("../football-studio");
test("career snapshot carries dates, sources, exact player order and source-specific metrics",()=>{
 const {project,seconds}=careerProject();
 assert.equal(seconds,180);assert.equal(project.rounds[0].metrics.length,28);
 assert.equal(project.rounds[0].metrics[0].left,992);assert.equal(project.rounds[0].metrics[0].right,937);
 assert.ok(project.rounds[0].metrics.every(m=>m.sourceUrl.startsWith("https://")));
 assert.equal(project.source.playerDates.messi,"2026-11-28");
 assert.equal(plan(project).find(s=>s.kind==="winner").winner,"cristiano-ronaldo");
});
test("career project creates panel candidates but does not claim rights or add media",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"career-project-"));
 try{
  const {dest}=createCareer(root);
  const info=projectInfo(root,"ronaldo-messi-career");
  assert.equal(info.players.length,2);
  assert.ok(info.players.every(p=>p.candidates.length===1&&!p.portrait&&!p.id));
  assert.ok(fs.existsSync(path.join(dest,"KAYNAKLAR.txt")));
  assert.throws(()=>createCareer(root),/zaten var/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test("V17 upgrades old local career definition in place and preserves media",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"career-upgrade-"));
 try{const {dest}=createCareer(root);const f=path.join(dest,"football.json");const old=JSON.parse(fs.readFileSync(f,"utf8"));delete old.editVersion;old.rounds[0].metrics=old.rounds[0].metrics.slice(0,12);fs.writeFileSync(f,JSON.stringify(old));const media=path.join(dest,"players","cristiano-ronaldo","winner.mp4");fs.writeFileSync(media,"existing-media");const r=upgradeCareer(root);assert.equal(r.seconds,180);assert.equal(fs.readFileSync(media,"utf8"),"existing-media");assert.equal(JSON.parse(fs.readFileSync(path.join(dest,"football-before-v17.json"))).rounds[0].metrics.length,12);assert.equal(upgradeCareer(root).unchanged,true);}finally{fs.rmSync(root,{recursive:true,force:true});}
});
