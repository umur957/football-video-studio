"use strict";
const fs=require("node:fs"),path=require("node:path"),{prepare}=require("./lib/football-medya");
async function main(){
 const job=process.argv[2];if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(job||"")||job.length>64)throw new Error("Kullanım: node football-medya.js <iş-adı>");
 const dir=path.join(__dirname,"uretim",job),p=JSON.parse(fs.readFileSync(path.join(dir,"football.json"),"utf8").replace(/^\uFEFF/,""));
 const html=await prepare(dir,p,{log:console.log});console.log("Fotoğraf adayları: "+html+" (tarayıcıda aç; görseller otomatik indirilmez).");
}
main().catch(e=>{console.error("Hata:",e.message,"· Kısmi medya-adaylari.html mevcutsa inceleyebilirsin.");process.exitCode=1;});
