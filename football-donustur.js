"use strict";
// Importing CLI modules must not launch commands or read credentials.
if (require.main === module) {
const ortak=require("./lib/ortak"),{prepare}=require("./lib/football-donustur");
try{
  const args=process.argv.slice(2);
  if(args.length!==2&&args.length!==4||args.length===4&&args[2]!=="--muzik")
    throw new Error("Kullanım: node football-donustur.js <vs-işi> <yeni-yatay-iş> [--muzik <izinli-yerel-dosya>]");
  const {dest,seconds}=prepare(__dirname,args[0],args[1],args[3]);
  console.log("Yatay iş hazır: "+dest+" · "+seconds+" sn");
  console.log("İstatistikleri ve görsel lisanslarını kontrol et. İstersen players/ust ve players/alt klasörlerine winner.jpg ekle.");
  console.log("Önizleme: node football-yap.js "+args[1]+" --preview");
}catch(e){ortak.bitir(new ortak.OrtakHata("football_donustur",e.message,{cikis:ortak.CIKIS.GIRDI}));}
}
