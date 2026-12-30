"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const l=require("../lib/football-library");
test("player ID library preserves files and attribution, rejects wrong identity and modified bytes",()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-library-")),input=path.join(root,"input.jpg"),dst=path.join(root,"project");
 const info={credit:"Photographer",license:"CC BY 4.0",source:"https://example.com/source",confirmed:true};
 try{
  fs.writeFileSync(input,"first");fs.mkdirSync(dst);
  assert.throws(()=>l.saveAsset(root,"../escape","portrait.jpg",input,info),/kimliği/);
  assert.throws(()=>l.saveAsset(root,"p_abc123","portrait.jpg",input,{...info,confirmed:false}),/onayı/);
  assert.equal(l.saveAsset(root,"p_abc123","portrait.jpg",input,info).saved,true);
  assert.equal(l.saveAsset(root,"p_abc123","portrait.jpg",input,info).saved,false);
  assert.equal(l.listAssets(root,"p_abc124").length,0);
  assert.equal(l.reuseAssets(root,"p_abc123",dst),1);
  assert.match(fs.readFileSync(path.join(dst,"ATIF.txt"),"utf8"),/CC BY 4.0/);
  assert.equal(l.reuseAssets(root,"p_abc123",dst),0);
  fs.writeFileSync(input,"other");assert.throws(()=>l.saveAsset(root,"p_abc123","portrait.jpg",input,info),/farklı medya/);
  fs.unlinkSync(path.join(dst,"portrait.jpg"));fs.writeFileSync(path.join(root,"uretim","football-assets","by-id","p_abc123","portrait.jpg"),"tampered");
  assert.throws(()=>l.reuseAssets(root,"p_abc123",dst),/değişmiş/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
