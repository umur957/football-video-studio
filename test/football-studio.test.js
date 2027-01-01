"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{spawnSync}=require("node:child_process");
const {createServer}=require("../football-studio"),{saveProject,makeProject}=require("../lib/football-proje");
const data={source:"PitchAPI",league:"l_0bfbkO",season:"2026/2027",retrievedAt:"2026-12-30T00:00:00Z",matchesFetched:2,matchesListed:2,matchIssues:[],playerIssues:[],players:[{id:"p_000001",name:"First Player",values:{goals:2,minutes_played:300,assists:1}},{id:"p_000002",name:"Second Player",values:{goals:1,minutes_played:300,assists:1}}]};
test("loopback panel API, authenticated upload, attribution, no overwrite, path guards, project creation",async t=>{
 if(["ffmpeg","ffprobe"].some(x=>spawnSync(x,["-version"],{stdio:"ignore",windowsHide:true}).status!==0)){t.skip("ffmpeg/ffprobe PATH üzerinde yok");return;}
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"football-panel-"));
 const result=makeProject(data,{main:"p_000001",count:1,metricCount:2});
 saveProject(root,"example",result);
 const season=path.join(root,"uretim","football-data","season-l_0bfbkO-2026-2027");
 fs.mkdirSync(season,{recursive:true});fs.writeFileSync(path.join(season,"season.json"),JSON.stringify(data));
 const {server,token,close}=createServer({root,port:0,probe:"ffprobe"});await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const base="http://127.0.0.1:"+server.address().port;
 const get=(p,headers={})=>fetch(base+p,{headers:{"X-Studio-Token":token,...headers}});
 const post=(b)=>fetch(base+"/api/action",{method:"POST",headers:{"X-Studio-Token":token,"Content-Type":"application/json"},body:JSON.stringify(b)});
 try{
  assert.equal((await fetch(base+"/api/projects")).status,403);
  assert.equal((await get("/api/projects",{Origin:"https://wrong.example"})).status,403);
  const html=await get("/");assert.equal(html.status,200);assert.ok((await html.text()).includes("Football Studio"));
  assert.deepEqual(await (await get("/api/projects")).json(),["example"]);
  const videos=path.join(root,"uretim","example","Videos");fs.mkdirSync(videos,{recursive:true});
  const alternate="example-preview-render-1234567890123-aabbccddeeff.mp4";
  fs.writeFileSync(path.join(videos,alternate),"finished");
  fs.writeFileSync(path.join(videos,".example-preview.mp4-123.partial.mp4"),"incomplete");
  fs.writeFileSync(path.join(videos,"other.mp4"),"other");
  const listing=await (await get("/api/project?job=example")).json();
  assert.deepEqual(listing.outputs,[alternate]);
  const session={Cookie:"FootballStudioSession="+token};
  const output=await get("/media?"+new URLSearchParams({job:"example",file:alternate}),session);
  assert.equal(output.status,200);assert.equal(await output.text(),"finished");
  assert.equal((await get("/media?"+new URLSearchParams({job:"example",file:"other.mp4"}),session)).status,400);
  const p=await (await get("/api/project?job=example")).json();assert.equal(p.players.length,2);assert.equal(p.players[0].portrait,null);
  assert.equal((await get("/api/project?job=..%2F")).status,400);
  assert.equal((await post({action:"render",job:"example",approved:true})).status,400);
  const fresh=await post({action:"create",job:"new",league:data.league,season:data.season,main:"p_000001",count:1,metrics:2});assert.equal(fresh.status,200);
  const img=path.join(root,"sample.jpg"),ff=spawnSync("ffmpeg",["-v","error","-f","lavfi","-i","color=c=red:s=64x64","-frames:v","1","-threads","1",img]);
  assert.equal(ff.status,0);
  const params={job:"example",player:p.players[0].folder,kind:"portrait",ext:"jpg",credit:"Fixture",license:"Own work",source:"Test fixture",confirmed:"yes"};
  const upload=(q,body)=>fetch(base+"/api/upload?"+new URLSearchParams(q),{method:"POST",headers:{"Content-Type":"application/octet-stream","X-Studio-Token":token},body});
  assert.equal((await upload({...params,confirmed:"no"},fs.readFileSync(img))).status,400);
  assert.equal((await upload(params,Buffer.from("not media"))).status,400);
  assert.equal((await upload(params,fs.readFileSync(img))).status,200);
  assert.equal((await upload(params,fs.readFileSync(img))).status,409);
  const folder=path.join(root,"uretim","example","players",p.players[0].folder);assert.match(fs.readFileSync(path.join(folder,"ATIF.txt"),"utf8"),/Fixture/);
  const media="/media?"+new URLSearchParams({job:"example",player:p.players[0].folder,file:"portrait.jpg"});assert.equal((await get(media)).status,403);
  const m=await get(media,{Cookie:"FootballStudioSession="+token,Range:"bytes=0-5"});assert.equal(m.status,206);assert.equal((await m.arrayBuffer()).byteLength,6);
  const after=await (await get("/api/project?job=example")).json();assert.equal(after.players[0].portrait,"portrait.jpg");
  assert.equal((await post({action:"library-add",job:"example",player:p.players[0].folder,file:"portrait.jpg",confirmed:false,credit:"Fixture",license:"Own work",source:"Test fixture"})).status,400);
  const added=await post({action:"library-add",job:"example",player:p.players[0].folder,file:"portrait.jpg",confirmed:true,credit:"Fixture",license:"Own work",source:"Test fixture"});assert.equal(added.status,200);assert.equal((await added.json()).saved,true);
  const libState=await (await get("/api/project?job=new")).json();assert.equal(libState.players[0].library.length,1);assert.equal(libState.players[1].library.length,0);
  const reused=await post({action:"library-reuse",job:"new"});assert.equal(reused.status,200);assert.equal((await reused.json()).copied,1);
  assert.equal((await (await post({action:"library-reuse",job:"new"})).json()).copied,0);
  assert.equal((await post({action:"pilot",job:"example",target:"short-edit",round:0})).status,400);
  assert.equal((await upload({...params,player:p.players[1].folder},fs.readFileSync(img))).status,200);
  const short=await post({action:"pilot",job:"example",target:"short-edit",round:0});assert.equal(short.status,200);
  const shortInfo=await short.json();assert.equal(shortInfo.seconds,20);assert.equal(shortInfo.rounds,1);assert.ok(shortInfo.players.every(p=>p.portrait));
  assert.equal((await post({action:"pilot",job:"example",target:"short-edit",round:0})).status,400);
  assert.equal((await (await get("/api/project?job=example")).json()).seconds,42);
  const highlight=await post({action:"pilot",job:"example",target:"highlight-edit",round:0,style:"highlight-v14"});
  assert.equal(highlight.status,200);assert.equal((await highlight.json()).seconds,20);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,"uretim","highlight-edit","football.json"),"utf8")).style,"highlight-v14");
  assert.equal((await post({action:"pilot",job:"example",target:"bad-mode",round:0,style:"invalid"})).status,400);
  const newer=await post({action:"create",job:"newer",league:data.league,season:data.season,main:"p_000001",count:1,metrics:2,library:true});
  assert.equal(newer.status,200);assert.equal((await newer.json()).players[0].portrait,"portrait.jpg");
 }finally{server.closeAllConnections();await close();fs.rmSync(root,{recursive:true,force:true});}
});


