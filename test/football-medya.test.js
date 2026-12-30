"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {search,candidates,prepare,reportHtml}=require("../lib/football-medya");
const page={title:"File:Player.jpg",imageinfo:[{mime:"image/jpeg",descriptionurl:"https://commons.wikimedia.org/wiki/File:Player.jpg",url:"https://upload.wikimedia.org/a.jpg",width:800,height:600,extmetadata:{LicenseShortName:{value:"CC BY 4.0"},LicenseUrl:{value:"https://creativecommons.org/licenses/by/4.0/"},Artist:{value:"Author"},Credit:{value:"Source"}}}]};
test("license metadata and approved domains only; never auto-approve",()=>{
 const bad=structuredClone(page);bad.imageinfo[0].extmetadata.LicenseShortName.value="CC BY-NC 4.0";assert.equal(candidates({query:{pages:[page,bad]}}).length,1);assert.equal(candidates({query:{pages:[page]}})[0].status,"manual-review");
});
test("429 stops and correct UA, metadata only",async()=>{
 await assert.rejects(search("Player",async (u,o)=>{assert.equal(u.hostname,"commons.wikimedia.org");assert.equal(u.searchParams.get("gsrlimit"),"5");assert.match(o.headers["User-Agent"],/FootballVideoStudio/);return {ok:false,status:429};}),/429/);
});
test("partial report kept on error; HTML escapes data",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-media-"));let calls=0;
 try{await assert.rejects(prepare(dir,{players:{one:"Player",two:"Other"}},{fetchFn:async()=>++calls===1?{ok:true,json:async()=>({query:{pages:[page]}})}:{ok:false,status:429},pause:async()=>{}}),/429/);
 const rows=JSON.parse(fs.readFileSync(path.join(dir,"medya-adaylari.json")));assert.equal(rows[0].completed,true);assert.equal(rows[1].completed,false);
 assert.ok(reportHtml([{name:"<script>",folder:"one",candidates:[]}]).includes("&lt;script&gt;"));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
