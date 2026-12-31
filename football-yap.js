"use strict";
// Importing CLI modules must not launch commands or read credentials.
if (require.main === module) {
const football=require("./lib/football");
const ortak=require("./lib/ortak");
try {
  const args=process.argv.slice(2);
  if(args.includes("--init")) console.log("Pilot hazır: "+football.init(__dirname));
  else {
    const job=args[0];
    if(!job) throw new Error("Kullanım: node football-yap.js --init | node football-yap.js football-pilot [--preview] [--yeniden]");
    const {outfile,seconds}=football.render({root:__dirname,job,ffmpeg:require("./ff-yol").ffmpeg,ffprobe:require("./ff-yol").ffprobe,preview:args.includes("--preview"),force:args.includes("--yeniden")});
    console.log("Hazır: "+seconds+" sn · "+outfile);
  }
} catch(e) { ortak.bitir(new ortak.OrtakHata("football_hata",e.message,{cikis:ortak.CIKIS.GIRDI})); }
}
