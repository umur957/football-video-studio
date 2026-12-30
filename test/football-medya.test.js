"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {search,searchOpenverse,candidates,openverseCandidates,prepare,reportHtml}=require("../lib/football-medya");
const page={title:"File:Player.jpg",imageinfo:[{mime:"image/jpeg",descriptionurl:"https://commons.wikimedia.org/wiki/File:Player.jpg",url:"https://upload.wikimedia.org/a.jpg",width:800,height:600,extmetadata:{LicenseShortName:{value:"CC BY 4.0"},LicenseUrl:{value:"https://creativecommons.org/licenses/by/4.0/"},Artist:{value:"Author"},Credit:{value:"Source"}}}]};
const ov={title:"Player",foreign_landing_url:"https://www.flickr.com/photos/test/123",url:"https://live.staticflickr.com/1/123.jpg",license:"by",license_version:"4.0",creator:"Author",source:"flickr",filetype:"jpg",width:800,height:600};
test("license metadata and approved domains only; never auto-approve",()=>{
 const bad=structuredClone(page);bad.imageinfo[0].extmetadata.LicenseShortName.value="CC BY-NC 4.0";assert.equal(candidates({query:{pages:[page,bad]}}).length,1);assert.equal(candidates({query:{pages:[page]}})[0].status,"manual-review");
});
test("429 stops and correct UA, metadata only; API error code visible",async()=>{
 await assert.rejects(search("Player",async (u,o)=>{assert.equal(u.hostname,"commons.wikimedia.org");assert.equal(u.searchParams.get("gsrlimit"),"5");assert.match(o.headers["User-Agent"],/FootballVideoStudio/);return {ok:false,status:429};}),/429/);
 await assert.rejects(search("Player",async()=>({ok:true,json:async()=>({error:{code:"search-error",info:"Search unavailable"}})})),/search-error/);
});
test("Openverse candidate license filter and API parameters",async()=>{
 const bad={...ov,license:"by-nc"};assert.equal(openverseCandidates({results:[ov,bad]}).length,1);
 assert.equal(openverseCandidates({results:[{...ov,foreign_landing_url:"https://evil.invalid"}]}).length,0);
 const result=await searchOpenverse("Player",async u=>{assert.equal(u.hostname,"api.openverse.org");assert.equal(u.searchParams.get("license_type"),"commercial,modification");return {ok:true,json:async()=>({results:[ov]})};});assert.equal(result[0].license,"CC BY 4.0");
});
test("Commons-only partial report kept on error; HTML escapes data",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-media-"));let calls=0;
 try{await assert.rejects(prepare(dir,{players:{one:"Player",two:"Other"}},{provider:"commons",fetchFn:async()=>++calls===1?{ok:true,json:async()=>({query:{pages:[page]}})}:{ok:false,status:429},pause:async()=>{}}),/429/);
 const rows=JSON.parse(fs.readFileSync(path.join(dir,"medya-adaylari.json")));assert.equal(rows[0].completed,true);assert.equal(rows[1].completed,false);
 assert.ok(reportHtml([{name:"<script>",folder:"one",candidates:[]}]).includes("&lt;script&gt;"));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("auto switches once to independent Openverse index, never repeats failed Commons",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-media-auto-")),calls=[];
 try{
 await prepare(dir,{players:{one:"Player",two:"Other"}},{fetchFn:async u=>{calls.push(u.hostname);return u.hostname==="commons.wikimedia.org"?{ok:true,json:async()=>({error:{code:"search-error"}})}:{ok:true,json:async()=>({results:[ov]})};},pause:async()=>{}});
 assert.deepEqual(calls,["commons.wikimedia.org","api.openverse.org","api.openverse.org"]);
 const rows=JSON.parse(fs.readFileSync(path.join(dir,"medya-adaylari.json")));assert.ok(rows.every(r=>r.completed&&r.candidates.length===1));assert.match(fs.readFileSync(path.join(dir,"medya-adaylari.html"),"utf8"),/Openverse/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("targeted query preserves other players and invalidates ambiguous Suarez cache",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-media-target-"));
 const p={players:{one:"Player",suarez:"LUIS SUÁREZ"},source:{players:[{folder:"suarez",id:"p_1BdwT6"}]}};
 const fetchFn=async u=>({ok:true,json:async()=>({query:{pages:[page]}})});
 try{
  await prepare(dir,{players:p.players},{fetchFn,pause:async()=>{}});
  const before=JSON.parse(fs.readFileSync(path.join(dir,"medya-adaylari.json")));
  const calls=[];
  await prepare(dir,p,{player:"suarez",query:"Luis Javier Suárez",refresh:true,fetchFn:async u=>{calls.push(u.searchParams.get("gsrsearch"));return fetchFn(u);},pause:async()=>{}});
  const after=JSON.parse(fs.readFileSync(path.join(dir,"medya-adaylari.json")));
  assert.deepEqual(after[0],before[0]);assert.equal(after[1].query,"Luis Javier Suárez");assert.deepEqual(calls,["Luis Javier Suárez filetype:bitmap"]);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
