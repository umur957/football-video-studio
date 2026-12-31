"use strict";
// Importing CLI modules must not launch commands or read credentials.
if (require.main === module) {
const { spawnSync } = require("node:child_process");
const readline = require("node:readline/promises");
const path = require("node:path");
const cli = require("./lib/vs-olustur");
const ortak = require("./lib/ortak");
const help = `Kullanım:
  node vs-olustur.js "Lionel Messi" "Kylian Mbappe"
  node vs-olustur.js Messi Mbappe --is messi-mbappe-ornek --donem "WORLD CUP 2022" --olcu "GOALS|7|8" --olcu "ASSISTS|3|2"
  --olcu "AD|ÜST|ALT|higher/lower|NOT" (1–8 kez, yön varsayılan higher)
  --kaynak "istatistik kaynağı" · --ust-ara "sorgu" · --alt-ara "sorgu"
  --ust-foto "üst.jpg" --alt-foto "alt.jpg" : izinli JPEG fotoğrafları kopyala.
  --uret : yalnızca iki yerel fotoğraf verilirse kaydet ve render et.
  --gorsel-ara : isteğe bağlı otomatik görsel arama, render YAPMAZ.
Varsayılan: dosyaları oluşturur, görselleri sen eklersin. Mevcut işler ezilmez.
Fotoğraf ve kaynak kontrolünden sonra: node vs-yap.js <iş-adı>`;
async function main(){
  const o=cli.parseArgs(process.argv.slice(2));
  if(o.help){console.log(help);return;}
  if(o.names.length!==2) throw new Error(help);
  if(!o.metrics.length){
    if(!process.stdin.isTTY) throw new Error("Etkileşimli terminal gerekli veya --olcu seçeneklerini kullan.");
    const rl=readline.createInterface({input:process.stdin,output:process.stdout});
    try{
      if(!o.period) o.period=(await rl.question("Dönem/turnuva (örn. World Cup 2022): ")).trim();
      if(!o.source) o.source=(await rl.question("İstatistik kaynağı (isteğe bağlı): ")).trim();
      console.log("Ölçü: AD|ÜST SAYI|ALT SAYI|higher/lower|NOT. Örn. GOALS|7|8. Boş satır bitirir.");
      while(o.metrics.length<8){
        const raw=(await rl.question("Ölçü "+(o.metrics.length+1)+": ")).trim();
        if(!raw) break;
        try{cli.metric(raw);o.metrics.push(raw);}catch(e){console.log(e.message);}
      }
    }finally{rl.close();}
  }
  if(o.search && (o.topPhoto || o.bottomPhoto || o.render)) throw new Error("--gorsel-ara ile yerel fotoğraf veya --uret birleştirilemez; önce adayları incele.");
  if(o.render && !(o.topPhoto && o.bottomPhoto)) throw new Error("--uret için --ust-foto ve --alt-foto gerekli.");
  const result=cli.definition(o);
  const vs=require("./lib/gorsel-vs");
  const dir=cli.save(ortak.uretimDizini(),result,t=>vs.vsJsonUret(vs.tanimDogrula(t,result.job)),o);
  console.log("VS işi hazır: "+dir+"\nPanelin Videos listesinde görünür (sayfayı yenile).");
  console.log("Doğrulanmış, izinli JPEG fotoğraflar: "+path.join(dir,"Images","ust.jpg")+" ve "+path.join(dir,"Images","alt.jpg"));
  if(o.search){
    const r=spawnSync(process.execPath,[path.join(__dirname,"vs-kur.js"),result.job],{stdio:"inherit",windowsHide:true});
    if(r.error) throw r.error;
    if(r.status!==0){process.exitCode=r.status||1;return;}
  }
  console.log("Fotoğraf kimliğini, lisansını, istatistiklerini ve varsa ATIF.txt dosyasını kontrol et.");
  if(o.render){
    const r=spawnSync(process.execPath,[path.join(__dirname,"vs-yap.js"),result.job],{stdio:"inherit",windowsHide:true});
    if(r.error) throw r.error;
    process.exitCode=r.status===null?1:r.status;
  } else console.log("Üretmek için: node vs-yap.js "+result.job);
}
main().catch(e=>ortak.bitir(e instanceof ortak.OrtakHata?e:new ortak.OrtakHata("vs_girdi",e.message,{cikis:ortak.CIKIS.GIRDI})));
}
