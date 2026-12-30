"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {parseStats,aggregate,matchList,fetchSeason}=require("../lib/football-sezon");
const stat=(key,value,type="integer",total)=>({key,stat:{type,value,...(total===undefined?{}:{total})}});
const row=(minutes,goals,passes,attempts)=>({player:{id:"p_1cjL14",name:"Player A"},team_id:"t_0tnX1I",stats:[{key:"top_stats",stats:{M:stat("minutes_played",minutes),G:stat("goals",goals),P:stat("accurate_passes",passes,"fractionWithPercentage",attempts)}}]});
const records=[{matchId:"m_1NrXcr",data:[row(90,2,3,4)]},{matchId:"m_abc123",data:[row(45,0,1,6)]}];
test("actual shape, key not display label, null and duplicate fields",()=>{
 const r=row(1,0,0,1);r.stats.push({key:"duels",stats:{Again:stat("goals",0),Null:stat("assists",null)}});
 assert.equal(parseStats(r).goals.value,0);assert.equal(parseStats(r).assists,null);r.stats[1].stats.Again=stat("goals",1);assert.equal(parseStats(r).goals,null);
});
test("totals, per 90, weighted pass accuracy, absent stays null",()=>{
 const p=aggregate(records).players[0];assert.equal(p.values.goals,2);assert.equal(p.values.minutes_played,135);assert.equal(p.values.goals_per90,4/3);assert.equal(p.values.pass_accuracy,40);assert.equal(p.values.assists,null);
 const missing=aggregate([records[0],{matchId:"m_abc123",data:[row(45,null,1,6)]}]).players[0];assert.equal(missing.values.goals,null);assert.equal(missing.values.goals_per90,null);
});
test("unknown minutes block totals, repeated player flagged",()=>{
 const r=aggregate([{matchId:"m_1NrXcr",data:[row(null,1,0,0),row(90,2,1,1)]}]);assert.equal(r.players[0].values.goals,null);assert.equal(r.issues[0].reason,"duplicate_player");
});
test("future and wrong season flagged; unknown date visible",()=>{
 const m=matchList({matches:[{id:"m_abc123",status:"finished",date:"2026-10-01"},{id:"m_abc124",status:"finished",date:"2027-03-01"},{id:"m_abc125",status:"finished"},{id:"m_abc126",status:"finished",date:"2025-01-01"}]},"2026/2027",Date.parse("2026-12-30"));
 assert.deepEqual(m.matches.map(x=>x.id),["m_abc123","m_abc125"]);assert.equal(m.issues.length,3);
});
test("season cache, refresh and saved report",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"football-season-"));let calls=0;
 const api={matches:async()=>({matches:[{id:"m_1NrXcr",status:"finished",date:"2026-10-01"}]}),players:async()=>{calls++;return records[0].data;}};
 try{const o={api,league:"l_0bfbkO",season:"2026/2027",dir,pause:async()=>{},now:Date.parse("2026-12-30")};
 const r=await fetchSeason(o);assert.equal(r.players[0].values.goals,2);assert.equal(calls,1);await fetchSeason(o);assert.equal(calls,1);await fetchSeason({...o,force:true});assert.equal(calls,2);assert.ok(fs.existsSync(path.join(dir,"season.json")));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
