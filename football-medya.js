"use strict";
// Importing CLI modules must not launch commands or read credentials.
if (require.main === module) {
const fs=require("node:fs"),path=require("node:path"),{prepare}=require("./lib/football-medya");
async function main(){
 const [job,...args]=process.argv.slice(2);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(job||"")||job.length>64)throw new Error("Kullanım: node football-medya.js <iş-adı> [--kaynak commons|openverse|auto] [--yenile] [--oyuncu klasör] [--sorgu arama]");
 const options={log:console.log};
 for(let i=0;i<args.length;i++){
  if(args[i]==="--kaynak"){options.provider=args[++i];if(!["commons","openverse","auto"].includes(options.provider))throw new Error("Geçersiz kaynak.");}
  else if(args[i]==="--yenile")options.refresh=true;
  else if(args[i]==="--oyuncu"){options.player=args[++i];if(!options.player)throw new Error("Oyuncu klasörü gerekli.");}
  else if(args[i]==="--sorgu"){options.query=args[++i];if(!options.query)throw new Error("Arama metni gerekli.");}
  else throw new Error("Bilinmeyen seçenek: "+args[i]);
 }
 const dir=path.join(__dirname,"uretim",job),p=JSON.parse(fs.readFileSync(path.join(dir,"football.json"),"utf8").replace(/^\uFEFF/,""));
 const html=await prepare(dir,p,options);console.log("Fotoğraf adayları: "+html+" (tarayıcıda aç; görseller otomatik indirilmez).");
}
main().catch(e=>{console.error("Hata:",e.message,"· Kısmi medya-adaylari.html mevcutsa inceleyebilirsin.");process.exitCode=1;});
}
