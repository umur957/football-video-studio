"use strict";
// Importing CLI modules must not launch commands or read credentials.
if (require.main === module) {
const path=require("node:path");
const {client}=require("./lib/football-veri"),{fetchSeason}=require("./lib/football-sezon");
async function main(){
  const [league,season,...flags]=process.argv.slice(2);
  if(!/^l_[A-Za-z0-9]{6}$/.test(league||"")||!/^\d{4}(\/\d{4})?$/.test(season||"")||flags.some(x=>!["--yenile","--onbellek"].includes(x)))throw new Error("Kullanım: node football-sezon.js <ligID> <sezon> [--yenile | --onbellek]");
  const cacheOnly=flags.includes("--onbellek");
  if(!cacheOnly)try{process.loadEnvFile(path.join(__dirname,".env"));}catch(e){if(e.code!=="ENOENT")throw new Error(".env okunamadı.");}
  const dir=path.join(__dirname,"uretim","football-data","season-"+league+"-"+season.replace("/","-"));
  const r=await fetchSeason({api:cacheOnly?null:client(process.env.PITCHAPI_API_KEY),cacheOnly,league,season,dir,force:flags.includes("--yenile"),log:console.log});
  console.log("Kaydedildi: "+path.join(dir,"season.json"));
  console.log("Maçlar: "+r.matchesFetched+"/"+r.matchesListed+" · Oyuncu: "+r.players.length+" · Maç uyarısı: "+r.matchIssues.length+" · Oyuncu uyarısı: "+r.playerIssues.length);
  const counts=xs=>{const map={};for(const x of xs)map[x.reason]=(map[x.reason]||0)+1;return map;};
  for(const c of r.verifiedNonAppearances||[])console.log("Doğrulanmış oynamama:",c.playerId,c.matchId,c.status);
  console.log("Maç uyarıları:",JSON.stringify(counts(r.matchIssues))," Oyuncu uyarıları:",JSON.stringify(counts(r.playerIssues)));
  console.log("En az 270 dakika, mevcut kayıtlarda eksiksiz gol ve dakika verisi (geçici liste; yayın öncesi doğrula):");
  const top=r.players.filter(p=>p.values.minutes_played>=270&&p.values.goals!==null).slice(0,15);
  for(const p of top)console.log(p.id,p.name,"· gol",p.values.goals,"· asist",p.values.assists??"N/A","· dakika",p.values.minutes_played,"· gol/90",p.values.goals_per90.toFixed(2));
}
main().catch(e=>{console.error("Hata:",e.message);process.exitCode=1;});
}
