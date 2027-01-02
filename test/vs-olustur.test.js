"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {parseArgs,metric,definition,save}=require("../lib/vs-olustur");
test("parametreler ve sayı metinleri otomatik",()=>{
  const o=parseArgs(["Lionel Messi","Kylian Mbappe","--is","example","--donem","WORLD CUP 2022","--olcu","GOALS|7|8","--olcu","ASSISTS|3|2"]);
  const {job,tanim}=definition(o);
  assert.equal(job,"example");
  assert.equal(tanim.olculer[0].ustMetin,"7");
  assert.equal(tanim.olculer[0].kazanan,"alt");
  assert.equal(tanim.kazanan,"berabere");
  assert.equal(tanim.sonuc,"CATEGORY SCORE 1 - 1");
});
test("lower, decimals, draws and zero",()=>{
  assert.equal(metric("ERRORS|0|2|lower").kazanan,"ust");
  assert.equal(metric("XG|0,5|0.5").kazanan,"berabere");
  assert.equal(metric("XG|0,5|0.5").ustMetin,"0.5");
  for(const m of ["GOALS||8","GOALS|NaN|2","GOALS|7|-2","GOALS|1|2|bad"]) assert.throws(()=>metric(m));
});
test("paths, invalid options, missing and too many metrics rejected",()=>{
  const o={names:["Messi","Mbappe"],metrics:["GOALS|1|2"]};
  assert.throws(()=>definition({...o,job:"../bad"}));
  assert.throws(()=>definition({...o,metrics:[]}));
  assert.throws(()=>definition({...o,metrics:Array(9).fill("GOALS|1|2")}));
  assert.throws(()=>parseArgs(["A","B","--olcu"]));
  assert.throws(()=>parseArgs(["A","B","--bad"]));
});
test("creates panel-compatible definition without overwriting",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"vs-cli-"));
  try{
    const item=definition({names:["Messi","Mbappe"],job:"demo",metrics:["GOALS|1|2"],source:"example source"});
    const folder=save(root,item,t=>({olculer:t.olculer,kazanan:t.kazanan}));
    assert.equal(JSON.parse(fs.readFileSync(path.join(folder,"vs-tanim.json"))).kaynak,"example source");
    assert.equal(JSON.parse(fs.readFileSync(path.join(folder,"vs.json"))).kazanan,"alt");
    assert.ok(fs.statSync(path.join(folder,"Images")).isDirectory());
    assert.throws(()=>save(root,item,t=>t),/zaten var/);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("explicit local JPEG files copied; invalid photos do not create job",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"vs-photo-"));
  try{
    const item=definition({names:["Messi","Mbappe"],job:"photo-demo",metrics:["GOALS|1|2"]});
    const good=path.join(root,"a.jpg"),bad=path.join(root,"b.jpg");
    // Minimal signature fixture; real JPEG decoding is FFmpeg's responsibility.
    fs.writeFileSync(good,Buffer.from([255,216,255,217]));
    fs.writeFileSync(bad,"not jpeg");
    assert.throws(()=>save(root,item,t=>t,{topPhoto:good,bottomPhoto:bad}),/JPEG/);
    assert.equal(fs.existsSync(path.join(root,item.job)),false);
    const dir=save(root,item,t=>t,{topPhoto:good,bottomPhoto:good});
    assert.deepEqual(fs.readFileSync(path.join(dir,"Images","ust.jpg")),fs.readFileSync(good));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
