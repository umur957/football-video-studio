"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {convert,prepare}=require("../lib/football-donustur"),{plan,photos}=require("../lib/football");
const v={baslik:"MESSI VS MBAPPE",altBaslik:"WORLD CUP 2022",ust:{ad:"MESSI"},alt:{ad:"MBAPPE"},olculer:[
  {ad:"GOALS",ustDeger:7,altDeger:8,kazanan:"alt",ustMetin:"7",altMetin:"8"},
  {ad:"ERRORS",ustDeger:1,altDeger:2,kazanan:"ust"},
  {ad:"DRAW",ustDeger:0,altDeger:0,kazanan:"berabere"}]};
test("legacy metrics preserve direction and recompute tie",()=>{
  const p=convert(v);assert.deepEqual(p.rounds[0].metrics.map(m=>m.better),["higher","lower","higher"]);
  assert.deepEqual(plan(p).filter(s=>s.kind==="winner").map(s=>s.winner),["alt","ust",null]);
  assert.equal(plan(p).reduce((n,s)=>n+s.duration,0),30);
});
test("job-local portraits, source preserved, music opt-in, existing job never overwritten",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-convert-"));
  try{
    const base=path.join(root,"uretim","vertical");fs.mkdirSync(path.join(base,"Images"),{recursive:true});
    fs.writeFileSync(path.join(base,"vs-tanim.json"),JSON.stringify(v));
    for(const s of ["ust","alt"])fs.writeFileSync(path.join(base,"Images",s+".jpg"),Buffer.from([255,216,255,217,0]));
    fs.writeFileSync(path.join(base,"ATIF.txt"),"credits"); const music=path.join(root,"song.mp3");fs.writeFileSync(music,"user file");
    const r=prepare(root,"vertical","horizontal",music);
    assert.equal(r.seconds,30);assert.equal(fs.readFileSync(path.join(r.dest,"ATIF.txt"),"utf8"),"credits");
    assert.equal(fs.readFileSync(path.join(r.dest,"music.mp3"),"utf8"),"user file");
    assert.equal(photos(root,["ust"],"horizontal").ust.portrait,path.join(r.dest,"players","ust","portrait.jpg"));
    assert.throws(()=>prepare(root,"vertical","horizontal"),/zaten var/);
    assert.throws(()=>prepare(root,"vertical","../bad"),/geçerli/);
    assert.ok(fs.existsSync(path.join(base,"Images","ust.jpg")));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
