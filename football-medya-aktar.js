"use strict";
const {projectInfo,validateMedia}=require("./football-studio");
const {importCurated}=require("./lib/football-import");
const {ffprobe}=require("./ff-yol");
const path=require("node:path"),fs=require("node:fs");
if(require.main===module)(async()=>{
 const [job,folder]=process.argv.slice(2);
 const p=projectInfo(__dirname,job);
 const players=p.players.filter(x=>x.id&&(!folder||x.folder===folder));
 if(!players.length)throw Error("PitchAPI kimlikli oyuncu bulunamadı.");
 let saved=0,errors=0;
 for(const player of players){
  const dir=path.join(__dirname,"uretim",job,"players",player.folder);
  // projectInfo validates the parent directories; refuse missing/symlink folders.
  if(!fs.lstatSync(dir).isDirectory())throw Error("Geçersiz oyuncu klasörü.");
  console.log(player.name);
  const r=await importCurated(dir,player.id,(f,ext)=>validateMedia(f,ext,ffprobe));
  saved+=r.saved;errors+=r.errors;
  console.log(JSON.stringify(r));
  if(r.stopped){console.warn("Kaynak sınırı/yoğunluğu nedeniyle durdu; tekrar denemeden önce bekle.");break;}
 }
 console.log(saved+" yeni dosya · "+errors+" hata/atlama. Kaynak ve lisansı panelde kontrol et; kalıcı kütüphaneye yalnız onayladıklarını ekle.");
 if(errors&&saved===0)process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=1;});
