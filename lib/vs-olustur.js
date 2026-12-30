"use strict";
const fs = require("node:fs");
const path = require("node:path");

const safeId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function requireValue(ok, message) { if (!ok) throw new Error(message); }
function clean(value, max, label) {
  const s = String(value ?? "").trim();
  requireValue(s.length > 0 && s.length <= max && !/[\x00-\x1f\x7f]/.test(s), label + ": 1–" + max + " karakter gerekli.");
  return s;
}
function slug(value) {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLowerCase().replace(/ı/g,"i").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
}
function metric(raw) {
  const parts = raw.split("|").map(s=>s.trim());
  requireValue(parts.length >= 3 && parts.length <= 5, "Ölçü biçimi: AD|ÜST|ALT[|higher/lower][|NOT]");
  const ad = clean(parts[0],40,"Ölçü adı");
  const parse = s => {
    requireValue(/^\d+(?:[.,]\d+)?$/.test(s), "Eksik/geçersiz sayı: " + s + ". Sıfır ise açıkça 0 yaz.");
    const n = Number(s.replace(",","."));
    requireValue(Number.isFinite(n) && n <= 1e9 && s.length <= 24, "Ölçü değeri sınır dışında.");
    return n;
  };
  const ustDeger = parse(parts[1]), altDeger = parse(parts[2]);
  const yon = parts[3] || "higher";
  requireValue(["higher","lower"].includes(yon),"Yön higher veya lower olmalı.");
  return {ad,ustDeger,altDeger,ustMetin:parts[1].replace(",","."),altMetin:parts[2].replace(",","."),
    kazanan:ustDeger===altDeger?"berabere":((yon==="higher"?ustDeger>altDeger:ustDeger<altDeger)?"ust":"alt"),
    not:parts[4] ? clean(parts[4],60,"Not") : ""};
}
function parseArgs(args) {
  const o = {names:[],metrics:[]};
  const values = {"--is":"job","--donem":"period","--kaynak":"source","--ust-ara":"topSearch","--alt-ara":"bottomSearch","--ust-foto":"topPhoto","--alt-foto":"bottomPhoto"};
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if (a === "--help" || a === "-h") o.help=true;
    else if (a === "--gorsel-ara") o.search=true;
    else if (a === "--uret") o.render=true;
    else if (a === "--olcu" || Object.hasOwn(values,a)){
      requireValue(i+1<args.length && !args[i+1].startsWith("--"),a+" için değer gerekli.");
      const value=args[++i];
      if(a==="--olcu") o.metrics.push(value);
      else o[values[a]]=value;
    } else if(a.startsWith("-")) throw new Error("Bilinmeyen seçenek: "+a);
    else o.names.push(a);
  }
  return o;
}
function definition(o) {
  requireValue(o.names.length===2,"İki oyuncu adı gir (çok kelimeliyse tırnak içinde).");
  const names=o.names.map(x=>clean(x,32,"Oyuncu adı"));
  requireValue(names[0].toLocaleLowerCase("en")!==names[1].toLocaleLowerCase("en"),"İki farklı oyuncu gerekli.");
  const period=clean(o.period || "FOOTBALL COMPARISON",60,"Dönem");
  const job=o.job || slug(names.join("-vs-")+"-"+period).slice(0,64).replace(/-+$/,"");
  requireValue(safeId.test(job) && job.length<=64,"İş adı küçük harf, rakam, tire; en çok 64 karakter.");
  requireValue(o.metrics.length>=1 && o.metrics.length<=8,"1–8 ölçü gerekli.");
  const olculer=o.metrics.map(metric);
  const score=["ust","alt"].map(t=>olculer.filter(m=>m.kazanan===t).length);
  const kazanan=score[0]===score[1]?"berabere":score[0]>score[1]?"ust":"alt";
  const side=(name,renk,ara)=>({ad:name.toUpperCase(),renk,ara:clean(ara||name,100,"Arama"),zorunlu:[name.split(/\s+/).at(-1)],sorgular:[name+" football"]});
  return {job,tanim:{baslik:names.join(" VS ").toUpperCase(),altBaslik:period,ust:side(names[0],"3BE07A",o.topSearch),alt:side(names[1],"FF6B6B",o.bottomSearch),
    olculer,kazanan,sonuc:"CATEGORY SCORE "+score.join(" - "),sonuc2:period,kaynak:o.source?clean(o.source,500,"İstatistik kaynağı"):""}};
}
// Yeni işlerde klasörün varlığına izin verme: mevcut panel işi/medya hiçbir zaman ezilmez.
function save(root, item, toRender, photos = {}) {
  const {job,tanim}=item;
  requireValue(safeId.test(job) && job.length<=64,"Geçersiz iş adı.");
  const rendered=toRender(tanim);
  const selected={};
  for(const [side,file] of [["ust",photos.topPhoto],["alt",photos.bottomPhoto]]){
    if(!file) continue;
    const st=fs.statSync(file);
    requireValue(st.isFile() && st.size>=3 && st.size<=30*1024*1024,"JPEG dosyası gerekli (en çok 30 MB): "+side);
    const data=fs.readFileSync(file);
    requireValue(data[0]===255 && data[1]===216 && data[2]===255,"JPEG biçimi gerekli: "+side);
    selected[side]=data;
  }
  const dir=path.join(root,job);
  fs.mkdirSync(root,{recursive:true});
  try { fs.mkdirSync(dir); } catch(e) { if(e.code==="EEXIST") throw new Error("İş zaten var: "+job+". --is ile yeni isim seç; mevcut dosyalar korunuyor."); throw e; }
  fs.mkdirSync(path.join(dir,"Images"));
  for(const [file,data] of [["vs-tanim.json",tanim],["vs.json",rendered]]) fs.writeFileSync(path.join(dir,file),JSON.stringify(data,null,2)+"\n",{flag:"wx"});
  for(const [side,data] of Object.entries(selected)) fs.writeFileSync(path.join(dir,"Images",side+".jpg"),data,{flag:"wx"});
  return dir;
}
module.exports={parseArgs,metric,definition,save};
