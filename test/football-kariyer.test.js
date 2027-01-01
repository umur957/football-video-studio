"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {careerProject,createCareer}=require("../football-kariyer");
const {plan}=require("../lib/football");
const {projectInfo}=require("../football-studio");
test("career snapshot carries dates, sources, exact player order and source-specific metrics",()=>{
 const {project,seconds}=careerProject();
 assert.equal(seconds,80);assert.equal(project.rounds[0].metrics.length,12);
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
