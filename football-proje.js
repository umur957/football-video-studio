"use strict";
// Importing CLI modules must not launch commands or read credentials.
if (require.main === module) {
const fs=require("node:fs"),path=require("node:path"),{makeProject,saveProject,copyProjectMedia}=require("./lib/football-proje");
try{
 const [league,season,main,job,...args]=process.argv.slice(2);
 if(!/^l_[A-Za-z0-9]{6}$/.test(league||"")||!/^\d{4}(\/\d{4})?$/.test(season||"")||!job)throw new Error("Kullanım: node football-proje.js <ligID> <sezon> <ana-oyuncu-ID> <iş-adı> [--rakip-sayisi 12] [--kategori 7] [--rakip id,id,...] [--medya eski-is]");
 const o={main};
 for(let i=0;i<args.length;i+=2){
  const flag=args[i],v=args[i+1];if(v===undefined)throw new Error("Eksik seçenek değeri: "+flag);
  if(flag==="--medya")o.mediaFrom=v;else if(flag==="--rakip-sayisi")o.count=Number(v);else if(flag==="--kategori")o.metricCount=Number(v);else if(flag==="--rakip")o.opponents=v.split(",");else throw new Error("Bilinmeyen seçenek: "+flag);
 }
 const file=path.join(__dirname,"uretim","football-data","season-"+league+"-"+season.replace("/","-"),"season.json");
 const report=JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));
 if(report.league!==league||report.season!==season)throw new Error("Rapor lig veya sezonla uyuşmuyor.");
 if(o.mediaFrom&&(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(o.mediaFrom)||o.mediaFrom===job||!fs.existsSync(path.join(__dirname,"uretim",o.mediaFrom,"football.json"))))throw new Error("Geçersiz medya kaynak işi.");
 const r=makeProject(report,o),dest=saveProject(__dirname,job,r);
 if(o.mediaFrom)console.log("Oyuncu ID eşleştirmesiyle kopyalanan medya dosyası: "+copyProjectMedia(__dirname,o.mediaFrom,job));
 console.log("İş hazır: "+dest+" · "+r.seconds+" saniye · "+r.project.rounds.length+" karşılaşma");
 console.log("Kategoriler:",r.project.source.metrics.join(", "));
 for(const p of r.people)console.log(p.name,"· gol",p.goals,"· dakika",p.minutes,"·",p.folder);
 console.log("Kaynak: "+report.source+" · "+report.retrievedAt+". Yayın öncesi doğrula.");
 console.log("Fotoğraf adayları: node football-medya.js "+job);
 console.log("Onaylı portreler ve varsa yerel izinli müzik tamamlanınca: node football-yap.js "+job+" --preview");
}catch(e){console.error("Hata:",e.message);process.exitCode=1;}
}
