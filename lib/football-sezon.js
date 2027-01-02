"use strict";
const fs=require("node:fs"),path=require("node:path");
const {list}=require("./football-veri");
// Reviewed exception: match-specific, not a blanket rule for empty stats.
const VERIFIED_NON_APPEARANCES=[{
  league:"l_0bfbkO",season:"2026/2027",matchId:"m_3L83Uf",playerId:"p_3WzTQX",teamId:"t_0UCNPX",
  status:"unused_substitute",verifiedAt:"2026-12-30",
  sources:["https://live.mancity.com/news/mens/city-v-aek-athens-match-preview-ucl-20-oct-63927836",
    "https://www.skysports.com/football/manchester-city-vs-aek-athens/report/577636"],
  note:"Manchester City 5–1 AEK Athens, 2026-10-20: named on the bench and did not enter."
}];
const KEYS=["goals","assists","minutes_played","chances_created","touches_opp_box","duel_won","accurate_passes","touches","dispossessed"];
function assert(ok,msg){if(!ok)throw new Error(msg);}
const validId=(x,p)=>typeof x==="string"&&new RegExp("^"+p+"_[A-Za-z0-9]{6}$").test(x);
const num=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
function parseStats(row){
  const fields=new Map(),conflicts=new Set();
  if(!Array.isArray(row?.stats)) return {};
  for(const group of row.stats){
    for(const item of Object.values(group?.stats||{})){
      const k=item?.key,s=item?.stat;
      if(!KEYS.includes(k)||!s)continue;
      let v=null;
      if(k==="accurate_passes"){
        if(s.type==="fractionWithPercentage"&&num(s.value)&&num(s.total)&&s.value<=s.total)v={value:s.value,total:s.total};
      }else if(["integer","double"].includes(s.type)&&num(s.value))v={value:s.value};
      if(fields.has(k)&&JSON.stringify(fields.get(k))!==JSON.stringify(v)) conflicts.add(k);
      else fields.set(k,v);
    }
  }
  for(const k of conflicts)fields.set(k,null);
  return Object.fromEntries(fields);
}
function matchList(data,season,now=Date.now()){
  assert(/^\d{4}(\/\d{4})?$/.test(season),"Geçersiz sezon.");
  const years=new Set(season.split("/").map(Number)), seen=new Set(),matches=[],issues=[];
  for(const m of list(data,"matches")){
    if(!validId(m?.id,"m")) {issues.push({reason:"invalid_id"});continue;}
    if(seen.has(m.id)) {issues.push({id:m.id,reason:"duplicate"});continue;} seen.add(m.id);
    if(m.status&&m.status!=="finished"){issues.push({id:m.id,reason:"not_finished"});continue;}
    const raw=m.time_utc??m.date??m.utc_date??m.kickoff??m.start_time;
    const ms=typeof raw==="number"?(raw<1e12?raw*1000:raw):Date.parse(raw??"");
    if(Number.isFinite(ms)){
      if(ms>now||!years.has(new Date(ms).getUTCFullYear())){issues.push({id:m.id,reason:"outside_period"});continue;}
    }else{issues.push({id:m.id,reason:"unknown_date"});}
    matches.push({id:m.id,date:Number.isFinite(ms)?new Date(ms).toISOString():null});
  }
  assert(matches.length>0,"Sezonda uygun tamamlanmış maç bulunamadı.");
  return {matches,issues};
}
function aggregate(records,{verifiedNonAppearances=[]}={}){
  const players=new Map(),seenMatches=new Set(),issues=[],corrections=[];
  const exclusions=new Map(verifiedNonAppearances.map(x=>[x.matchId+"/"+x.playerId,x]));
  for(const {matchId,data} of records){
    assert(validId(matchId,"m")&&!seenMatches.has(matchId),"Geçersiz/tekrarlı maç: "+matchId);seenMatches.add(matchId);
    const rows=list(data,"players"),seen=new Set();
    if(!rows.length){issues.push({matchId,reason:"empty_players"});continue;}
    for(const row of rows){
      const p=row?.player;
      if(!validId(p?.id,"p")||typeof p.name!=="string"||!p.name.trim()){issues.push({matchId,reason:"invalid_player"});continue;}
      if(seen.has(p.id)){issues.push({matchId,playerId:p.id,reason:"duplicate_player"});continue;}seen.add(p.id);
      const exclusion=exclusions.get(matchId+"/"+p.id);
      if(exclusion&&row.team_id===exclusion.teamId&&Array.isArray(row.stats)&&row.stats.length===0){
        corrections.push(exclusion);continue;
      }
      // No automatic assumption that other empty rows are unused substitutes.
      let a=players.get(p.id);
      if(!a){a={id:p.id,name:p.name,appearances:0,unknownMinutes:0,teams:new Set(),fields:Object.fromEntries(KEYS.map(k=>[k,{sum:0,total:0,known:0}]))};players.set(p.id,a);}
      const fields=parseStats(row),minutes=fields.minutes_played?.value;
      if(!num(minutes)){a.unknownMinutes++;continue;}
      if(minutes===0){
        // Zero-minute cameo can still be a real appearance; do not discard other stats.
        issues.push({matchId,playerId:p.id,reason:"zero_minutes"}); 
      }
      a.appearances++;
      if(validId(row.team_id,"t"))a.teams.add(row.team_id);
      for(const k of KEYS){
        const v=fields[k];if(v==null)continue;
        const f=a.fields[k];f.known++;f.sum+=v.value;if(k==="accurate_passes")f.total+=v.total;
      }
    }
  }
  const rows=[...players.values()].map(a=>{
    const coverage={},values={};
    for(const k of KEYS){
      const f=a.fields[k];coverage[k]={known:f.known,expected:a.appearances,unknownMinutes:a.unknownMinutes};
      values[k]=a.appearances>0&&f.known===a.appearances&&!a.unknownMinutes?f.sum:null;
    }
    const passes=a.fields.accurate_passes;
    values.pass_accuracy=values.accurate_passes!==null&&passes.total>0?100*passes.sum/passes.total:null;
    values.pass_attempts=values.accurate_passes!==null?passes.total:null;
    for(const k of ["goals","assists","chances_created","touches_opp_box","duel_won"]){
      values[k+"_per90"]=values[k]!==null&&values.minutes_played>0?90*values[k]/values.minutes_played:null;
    }
    return {id:a.id,name:a.name,teamIds:[...a.teams],appearances:a.appearances,unknownMinutes:a.unknownMinutes,values,coverage};
  }).sort((a,b)=>(b.values.goals??-1)-(a.values.goals??-1)||a.name.localeCompare(b.name));
  return {players:rows,issues,corrections};
}
const cachePath=(dir,id)=>path.join(dir,id+".json");
function saveJson(file,data){
  const tmp=file+"."+process.pid+".tmp";fs.writeFileSync(tmp,JSON.stringify(data,null,2)+"\n");fs.renameSync(tmp,file);
}
async function fetchSeason({api,league,season,dir,force=false,cacheOnly=false,log=()=>{},pause=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now()}){
  assert(validId(league,"l"),"Geçersiz lig kimliği.");assert(/^\d{4}(\/\d{4})?$/.test(season),"Geçersiz sezon.");
  fs.mkdirSync(dir,{recursive:true});
  assert(!(force&&cacheOnly),"--yenile ve --onbellek birlikte kullanılamaz.");
  const matchFile=path.join(dir,"matches.json");
  let listed,retrievedAt;
  if(cacheOnly){
    const c=JSON.parse(fs.readFileSync(matchFile,"utf8"));
    assert(c.source==="PitchAPI"&&c.league===league&&c.season===season&&Number.isFinite(Date.parse(c.retrievedAt)),"Maç önbelleği geçersiz.");
    listed=c.data;retrievedAt=c.retrievedAt;
  }else{
    listed=await api.matches(league,season);retrievedAt=new Date(now).toISOString();
    saveJson(matchFile,{source:"PitchAPI",league,season,retrievedAt,data:listed});
  }
  const selected=matchList(listed,season,cacheOnly?Date.parse(retrievedAt):now);
  const records=[];let fetched=0,cached=0;
  for(const m of selected.matches){
    const file=cachePath(dir,m.id);let data,used=false;
    if(!force&&fs.existsSync(file))try{
      const c=JSON.parse(fs.readFileSync(file,"utf8")),age=now-Date.parse(c.retrievedAt);
      if(c.matchId===m.id&&c.source==="PitchAPI"&&age>=0&&(cacheOnly||age<24*3600*1000)&&list(c.data,"players").length>0){data=c.data;used=true;cached++;}
    }catch{}
    if(!used){
      assert(!cacheOnly,"Eksik/geçersiz maç önbelleği: "+m.id+"; normal sezon komutunu çalıştır.");
      // A network/quota/auth error stops immediately; earlier match caches stay intact.
      data=await api.players(m.id);list(data,"players");
      saveJson(file,{source:"PitchAPI",matchId:m.id,retrievedAt:new Date(now).toISOString(),data});fetched++;
      await pause(150);
    }
    records.push({matchId:m.id,data});
    if(records.length%10===0||records.length===selected.matches.length)log(records.length+"/"+selected.matches.length+" maç · "+fetched+" API · "+cached+" önbellek");
  }
  const a=aggregate(records,{verifiedNonAppearances:VERIFIED_NON_APPEARANCES.filter(x=>x.league===league&&x.season===season)});
  const report={source:"PitchAPI",league,season,retrievedAt,calculatedAt:new Date(now).toISOString(),matchesListed:list(listed,"matches").length,matchesFetched:records.length,
    matchDates:selected.matches,matchIssues:selected.issues,playerIssues:a.issues,verifiedNonAppearances:a.corrections,players:a.players};
  saveJson(path.join(dir,"season.json"),report);return report;
}
module.exports={KEYS,parseStats,matchList,aggregate,fetchSeason};
