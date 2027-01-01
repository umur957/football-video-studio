"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const {importCurated,validateInfo,fileTitle}=require("../lib/football-import");
const {reviewedPhotos}=require("../lib/football-photo-catalog");
const candidate=reviewedPhotos("p_217YMB")[0];
const info={mime:"image/png",url:"https://upload.wikimedia.org/wikipedia/commons/a/ab/example.png",size:4,extmetadata:{LicenseShortName:{value:candidate.license},LicenseUrl:{value:candidate.licenseUrl},Artist:{value:candidate.artist}}};
test("curated import rejects changed license, URL and restrictions",()=>{
 assert.equal(validateInfo(candidate,info,false).ext,"png");
 assert.throws(()=>validateInfo(candidate,{...info,url:"https://example.org/a.png"},false));
 assert.throws(()=>validateInfo(candidate,{...info,extmetadata:{...info.extmetadata,LicenseShortName:{value:"CC BY-NC 4.0"}}},false));
 assert.throws(()=>validateInfo(candidate,{...info,extmetadata:{...info.extmetadata,Restrictions:{value:"review"}}},false));
 assert.throws(()=>fileTitle("https://example.org/wiki/File:A.png"));
});
test("curated import adds new media with attribution, respects 429 and existing files",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-import-test-"));try{
  fs.writeFileSync(path.join(dir,"portrait.jpg"),"existing");
  let requests=0;
  const fetcher=async url=>{requests++;if(requests===1)return Response.json({query:{pages:[{title:fileTitle(candidate.page),imageinfo:[info]}]}});if(requests===2)return new Response("test");return new Response(null,{status:429});};
  const result=await importCurated(dir,"p_217YMB",()=>{},{fetcher,wait:async()=>{},log:()=>{}});
  assert.equal(result.saved,1);assert.equal(result.stopped,true);assert.equal(requests,3);
  assert.equal(fs.readFileSync(path.join(dir,"portrait.jpg"),"utf8"),"existing");
  assert.equal(fs.readFileSync(path.join(dir,"portrait-1.png"),"utf8"),"test");
  assert.match(fs.readFileSync(path.join(dir,"ATIF.txt"),"utf8"),/Balkan Photos/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
