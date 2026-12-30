"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const idRe=/^p_[A-Za-z0-9]{6}$/,nameRe=/^(?:portrait\.(?:jpg|jpeg|png|webp)|winner(?:-(?:[1-9]|1[0-2]))?\.(?:jpg|jpeg|png|webp|mp4|mov|webm|mkv))$/i;
const ok=(v,m)=>{if(!v)throw new Error(m);};
const regular=f=>{try{return fs.lstatSync(f).isFile();}catch{return false;}};
function checkedDir(dir,create=false){
 if(!fs.existsSync(dir)){if(!create)return null;fs.mkdirSync(dir);}
 const stat=fs.lstatSync(dir);ok(stat.isDirectory()&&!stat.isSymbolicLink(),"Geçersiz medya klasörü.");return dir;
}
function libraryDir(root,id,create=false){
 ok(typeof id==="string"&&idRe.test(id),"PitchAPI oyuncu kimliği gerekli.");
 let dir=root;
 for(const name of ["uretim","football-assets","by-id",id]){dir=checkedDir(path.join(dir,name),create);if(!dir)return null;}
 return dir;
}
function metadata(m){
 ok(m&&m.confirmed===true,"Kullanım izni onayı gerekli.");
 const out={};
 for(const key of ["credit","license","source"]){const v=m[key];ok(typeof v==="string"&&v.trim()&&v.length<=500&&!/[\x00-\x1f]/.test(v),"Kaynak, lisans ve eser sahibi gerekli.");out[key]=v.trim();}
 return out;
}
function readManifest(dir){
 if(!dir)return [];
 const f=path.join(dir,"media.json");
 if(!fs.existsSync(f))return [];
 ok(regular(f),"Kütüphane kaydı geçersiz.");
 const rows=JSON.parse(fs.readFileSync(f,"utf8"));ok(Array.isArray(rows),"Kütüphane kaydı geçersiz.");
 return rows.filter(x=>x&&nameRe.test(x.file||"")&&/^[a-f0-9]{64}$/.test(x.sha256||"")&&regular(path.join(dir,x.file))).map(x=>({...metadata({...x,confirmed:true}),file:x.file,sha256:x.sha256,savedAt:x.savedAt}));
}
function writeManifest(dir,rows){
 const file=path.join(dir,"media.json"),tmp=path.join(dir,".media-"+crypto.randomUUID()+".tmp");
 ok(!fs.existsSync(file)||regular(file),"Kütüphane kaydı geçersiz.");
 try{fs.writeFileSync(tmp,JSON.stringify(rows,null,2)+"\n",{flag:"wx"});fs.renameSync(tmp,file);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
}
function hash(file){const h=crypto.createHash("sha256"),fd=fs.openSync(file,"r"),buf=Buffer.alloc(256*1024);try{let n;while((n=fs.readSync(fd,buf,0,buf.length,null))>0)h.update(buf.subarray(0,n));return h.digest("hex");}finally{fs.closeSync(fd);}}
function listAssets(root,id){return readManifest(libraryDir(root,id));}
function saveAsset(root,id,name,sourceFile,info){
 ok(nameRe.test(name||"")&&regular(sourceFile),"Geçersiz medya dosyası.");
 const m=metadata(info),dir=libraryDir(root,id,true),rows=readManifest(dir),dst=path.join(dir,name),sha=hash(sourceFile);
 const prior=rows.find(x=>x.file.toLowerCase()===name.toLowerCase());
 if(prior){ok(prior.sha256===sha&&hash(path.join(dir,prior.file))===sha,"Kütüphanede aynı isimde farklı medya var; mevcut dosya korunuyor.");return {saved:false,file:prior.file};}
 ok(!fs.existsSync(dst),"Kütüphanedeki mevcut dosya korunuyor.");
 if(/^portrait\./i.test(name))ok(!rows.some(x=>/^portrait\./i.test(x.file)),"Kütüphanede zaten portre var; mevcut dosya korunuyor.");
 fs.copyFileSync(sourceFile,dst,fs.constants.COPYFILE_EXCL);
 try{writeManifest(dir,[...rows,{...m,file:name,sha256:sha,savedAt:new Date().toISOString()}]);}catch(e){fs.unlinkSync(dst);throw e;}
 return {saved:true,file:name};
}
function reusable(root,id,dir){
 checkedDir(dir);const names=fs.readdirSync(dir).map(x=>x.toLowerCase());
 return listAssets(root,id).filter(x=>!names.includes(x.file.toLowerCase())&&(!/^portrait\./i.test(x.file)||!names.some(n=>n.startsWith("portrait."))));
}
function reuseAssets(root,id,dir){
 checkedDir(dir);const lib=libraryDir(root,id),items=reusable(root,id,dir);
 const attribution=path.join(dir,"ATIF.txt");
 ok(!fs.existsSync(attribution)||regular(attribution),"Atıf dosyası geçersiz.");
 // Verify the files are still exactly the user-approved bytes before copying.
 for(const x of items)ok(hash(path.join(lib,x.file))===x.sha256,"Kütüphanedeki dosya değişmiş; yeniden doğrula: "+x.file);
 let copied=0;for(const x of items){const dst=path.join(dir,x.file);fs.copyFileSync(path.join(lib,x.file),dst,fs.constants.COPYFILE_EXCL);
  try{fs.appendFileSync(attribution,x.file+" | "+x.credit+" | "+x.license+" | "+x.source+"\n");}catch(e){fs.unlinkSync(dst);throw e;}copied++;
 }
 return copied;
}
module.exports={listAssets,saveAsset,reuseAssets,reusable,metadata};
