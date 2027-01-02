"use strict";
const fs=require("node:fs"),path=require("node:path");
const {plan}=require("./football");
const idOk=s=>typeof s==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&s.length<=64;
function check(ok,msg){if(!ok)throw new Error(msg);}
function convert(v){
  check(v&&typeof v==="object"&&v.ust&&v.alt&&Array.isArray(v.olculer),"Geçerli VS tanımı gerekli.");
  const metrics=v.olculer.map(m=>{
    check(m&&Number.isFinite(m.ustDeger)&&Number.isFinite(m.altDeger),"Eksik/geçersiz ölçü: "+m?.ad);
    const a=m.ustDeger,b=m.altDeger;
    check(["ust","alt","berabere"].includes(m.kazanan),"Ölçü kazananı geçersiz: "+m.ad);
    check(a===b||m.kazanan!=="berabere","Eşit olmayan değerler beraberlik olamaz: "+m.ad);
    const better=a===b?"higher":((a>b)===(m.kazanan==="ust")?"higher":"lower");
    return {title:m.ad,left:a,right:b,better,leftText:String(m.ustMetin??a),rightText:String(m.altMetin??b)};
  });
  const p={title:v.baslik||v.ust.ad+" VS "+v.alt.ad,subtitle:v.altBaslik||"FOOTBALL",openingSeconds:3,closingSeconds:3,
    players:{ust:v.ust.ad,alt:v.alt.ad},rounds:[{left:"ust",right:"alt",metrics}],source:v.kaynak||""};
  plan(p);return p;
}
function prepare(root,source,target,music){
  check(idOk(source)&&idOk(target)&&source!==target,"Farklı ve geçerli iş adları gerekli (küçük harf, rakam, tire).");
  const production=path.join(root,"uretim"),base=path.join(production,source),dest=path.join(production,target);
  check(!fs.existsSync(dest),"Hedef iş zaten var: "+target+". Mevcut dosyalar korunuyor.");
  const def=path.join(base,"vs-tanim.json");
  const v=JSON.parse(fs.readFileSync(fs.existsSync(def)?def:path.join(base,"vs.json"),"utf8").replace(/^\uFEFF/,""));
  const project=convert(v);
  const input=["ust","alt"].map(side=>({side,file:path.join(base,"Images",side+".jpg")}));
  for(const {side,file} of input){
    check(fs.existsSync(file)&&fs.statSync(file).isFile(),"Fotoğraf eksik: "+side+".jpg");
    const data=fs.readFileSync(file);check(data.length>3&&data[0]===255&&data[1]===216&&data[2]===255,"Geçerli JPEG gerekli: "+file);
  }
  let musicExt;
  if(music){
    musicExt=path.extname(music).toLowerCase();
    check([".mp3",".wav",".m4a",".ogg",".flac"].includes(musicExt)&&fs.existsSync(music)&&fs.statSync(music).isFile(),"Yerel izinli müzik dosyası bulunamadı veya biçimi geçersiz.");
  }
  fs.mkdirSync(dest);
  for(const {side,file} of input){
    const folder=path.join(dest,"players",side);fs.mkdirSync(folder,{recursive:true});
    fs.copyFileSync(file,path.join(folder,"portrait.jpg"),fs.constants.COPYFILE_EXCL);
  }
  if(music)fs.copyFileSync(music,path.join(dest,"music"+musicExt),fs.constants.COPYFILE_EXCL);
  for(const f of ["ATIF.txt","Images/ATIF.txt","Images/kaynak.json"]){
    const src=path.join(base,f);if(fs.existsSync(src)&&fs.statSync(src).isFile()){
      const name=f==="Images/ATIF.txt"?"Images-ATIF.txt":f==="Images/kaynak.json"?"gorsel-kaynak.json":f;
      fs.copyFileSync(src,path.join(dest,name),fs.constants.COPYFILE_EXCL);
    }
  }
  fs.writeFileSync(path.join(dest,"football.json"),JSON.stringify(project,null,2)+"\n",{flag:"wx"});
  return {dest,seconds:plan(project).reduce((n,s)=>n+s.duration,0)};
}
module.exports={convert,prepare};
