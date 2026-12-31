"use strict";
// Importing CLI modules must not launch commands or read credentials.
if (require.main === module) {
const path = require("node:path");
const {client,list,champions,sampleMatch,save} = require("./lib/football-veri");
async function main() {
  try { process.loadEnvFile(path.join(__dirname,".env")); } catch(e) { if(e.code !== "ENOENT") throw new Error(".env okunamadı."); }
  const [cmd = "kontrol",arg,year] = process.argv.slice(2);
  const api = client(process.env.PITCHAPI_API_KEY);
  const write = (name,data,endpoint) => console.log("Kaydedildi: " + save(__dirname,name,data,endpoint));
  if (["kontrol","ligler","ornek"].includes(cmd)) {
    const leagues = await api.leagues();
    const rows = list(leagues,"leagues");
    write("leagues",leagues,"/v1/leagues");
    console.log("PitchAPI bağlantısı OK · lig sayısı: " + rows.length);
    if (cmd === "ligler") for (const l of rows) console.log(l.id,l.name);
    if (cmd !== "ornek") return;
    const league = arg ? {id:arg} : champions(leagues);
    const matches = await api.matches(league.id, year || "2026/2027");
    write("matches-"+league.id,matches,"/v1/leagues/"+league.id+"/matches?status=played");
    const match = sampleMatch(matches);
    const players = await api.players(match.id);
    write("players-"+match.id,players,"/v1/matches/"+match.id+"/players");
    console.log("Maç ID:",match.id," · Maç sayısı:",list(matches,"matches").length);
    console.log("Oyuncu yanıtı alanları:",Object.keys(players).slice(0,30).join(", "));
    if (Array.isArray(players)) console.log("Oyuncu kayıtları:",players.length," · örnek alanlar:",Object.keys(players[0]||{}).join(", "));
    else if (Array.isArray(players.players)) console.log("Oyuncu kayıtları:",players.players.length," · örnek alanlar:",Object.keys(players.players[0]||{}).join(", "));
  } else if (cmd === "maclar") {
    const data = await api.matches(arg,year);
    write("matches-"+arg,data,"/v1/leagues/"+arg+"/matches?status=played");
    console.log("Maç sayısı:",list(data,"matches").length);
  } else if (cmd === "oyuncular") {
    const data = await api.players(arg);
    write("players-"+arg,data,"/v1/matches/"+arg+"/players");
    console.log("Oyuncu yanıtı alanları:",Object.keys(data).slice(0,30).join(", "));
  } else throw new Error("Kullanım: kontrol | ligler | ornek [ligID] [sezon] | maclar <ligID> [sezon] | oyuncular <maçID>");
}
main().catch(e=>{ console.error("Hata:",e.message); process.exitCode=1; });
}
