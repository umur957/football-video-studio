"use strict";
// Only fetch curated Commons file pages, never arbitrary search results or URLs.
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto");
const {reviewedPhotos,reviewedVideos}=require("./football-photo-catalog");
const {pipeline}=require("node:stream/promises"),{Readable,Transform}=require("node:stream");
const mime={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","video/webm":"webm","video/mp4":"mp4"};
const normalize=s=>decodeURIComponent(String(s)).replace(/_/g," ").trim();
const hash=f=>crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const regular=f=>{try{return fs.lstatSync(f).isFile();}catch{return false;}};
function fileTitle(page){
 const u=new URL(page);
 if(u.origin!=="https://commons.wikimedia.org"||!u.pathname.startsWith("/wiki/File:")||u.search||u.hash||u.username||u.password)throw Error("Geçersiz Commons kaynağı.");
 return normalize(u.pathname.slice(6));
}
function validateInfo(candidate,info,video){
 const ext=mime[info?.mime],meta=info?.extmetadata||{},license=String(meta.LicenseShortName?.value||"").trim(),url=new URL(info?.url||"https://invalid.invalid");
 if(!ext||video!==["webm","mp4"].includes(ext)||url.origin!=="https://upload.wikimedia.org"||!url.pathname.startsWith("/wikipedia/commons/")||url.username||url.password)throw Error("Medya adresi/biçimi doğrulanamadı.");
 // PDM has jurisdiction-dependent status; do not automatically import it.
 if(!/^CC BY(?:-SA)? [234]\.0$/.test(license)||license!==candidate.license||!candidate.licenseUrl)throw Error("Lisans otomatik doğrulanamadı.");
 const expected=new URL(candidate.licenseUrl),actual=new URL(meta.LicenseUrl?.value||"https://invalid.invalid");
 if(!["http:","https:"].includes(actual.protocol)||actual.hostname!==expected.hostname||actual.pathname.replace(/\/$/,"")!==expected.pathname.replace(/\/$/,"")||actual.username||actual.password)throw Error("Lisans bağlantısı uyuşmadı.");
 if(String(meta.Restrictions?.value||"").trim())throw Error("Ek hak kısıtlaması; manuel incele.");
 if(!meta.Artist?.value||!candidate.artist)throw Error("Eser sahibi eksik.");
 const plain=s=>String(s||"").replace(/<[^>]*>/g," ").replace(/&(?:nbsp|amp);/g," ").replace(/[^\p{L}\p{N}]+/gu," ").trim().toLowerCase();
 const actualCredit=plain(meta.Attribution?.value||meta.Artist.value),reviewedCredit=plain(candidate.artist);
 if(!actualCredit||!reviewedCredit||(!actualCredit.includes(reviewedCredit)&&!reviewedCredit.includes(actualCredit)))throw Error("Eser sahibi değişmiş; manuel incele.");
 const max=(video?100:20)*1024**2;
 if(!Number.isFinite(info.size)||info.size<=0||info.size>max)throw Error("Dosya boyutu sınırı aşılıyor.");
 return {ext,url:url.href,max,credit:candidate.artist,license:license+" ("+candidate.licenseUrl+")",source:candidate.page};
}
async function request(url,fetcher,timeout=30000){
 const r=await fetcher(url,{redirect:"error",headers:{"User-Agent":"FootballVideoStudio/1.15 (local user-initiated media import; https://github.com/umur957/football-video-studio)"},signal:AbortSignal.timeout(timeout)});
 if(!r.ok){const e=Error("Commons HTTP "+r.status);e.stop=[429,503,403].includes(r.status);throw e;}return r;
}
async function importCurated(dir,id,validate,{fetcher=fetch,wait=ms=>new Promise(r=>setTimeout(r,ms)),log=console.log}={}){
 const stat=fs.lstatSync(dir);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error("Geçersiz medya klasörü.");
 const attribution=path.join(dir,"ATIF.txt");if(fs.existsSync(attribution)&&!regular(attribution))throw Error("Geçersiz atıf dosyası.");
 let saved=0,skipped=0,errors=0,stopped=false;
 const candidates=[...reviewedPhotos(id).map(c=>({...c,video:false})),...reviewedVideos(id).map(c=>({...c,video:true}))];
 // Primary portrait remains first choice; extra photos become reusable alternatives.
 for(const c of candidates){
  try{
   const files=fs.readdirSync(dir);
   const atif=regular(attribution)?fs.readFileSync(attribution,"utf8"):"";
   if(atif.split(/\r?\n/).some(line=>{try{return normalize(line.split(" | ").at(-1))===normalize(c.page);}catch{return false;}})){skipped++;continue;}
   const occupied=stem=>files.some(f=>f.toLowerCase().startsWith(stem+"."));
   const stem=c.video?["winner",...Array.from({length:12},(_,i)=>"winner-"+(i+1))].find(s=>!occupied(s)):
    ["portrait",...Array.from({length:12},(_,i)=>"portrait-"+(i+1))].find(s=>!occupied(s));
   if(!stem){skipped++;continue;}
   const title=fileTitle(c.page),q=new URLSearchParams({action:"query",format:"json",formatversion:"2",titles:title,prop:"imageinfo",iiprop:"url|mime|size|extmetadata"});
   const response=await request("https://commons.wikimedia.org/w/api.php?"+q,fetcher);
   const data=await response.json();
   if(data.error){const e=Error(data.error.code||"Commons API hatası");e.stop=true;throw e;}
   const page=data.query?.pages?.[0];
   if(page?.missing||normalize(page?.title)!==title)throw Error("Kaynak dosyası eşleşmedi.");
   const checked=validateInfo(c,page.imageinfo?.[0],c.video);
   await wait(800);
   const r=await request(checked.url,fetcher,120000);
   const temp=fs.mkdtempSync(path.join(os.tmpdir(),"football-import-")),file=path.join(temp,"media."+checked.ext);
   try{
    let size=0;
    await pipeline(Readable.fromWeb(r.body),new Transform({transform(chunk,_,cb){size+=chunk.length;cb(size>checked.max?Error("Dosya boyutu sınırı aşıldı."):null,chunk);}}),fs.createWriteStream(file,{flags:"wx"}));
    validate(file,checked.ext);
    const sha=hash(file);
    if(files.some(f=>/^(portrait|winner)(?:-|\.)/.test(f)&&/\.(jpg|jpeg|png|webp|mp4|mov|webm|mkv)$/i.test(f)&&regular(path.join(dir,f))&&hash(path.join(dir,f))===sha)){skipped++;continue;}
    const name=stem+"."+checked.ext,dst=path.join(dir,name);
    fs.copyFileSync(file,dst,fs.constants.COPYFILE_EXCL);
    try{fs.appendFileSync(attribution,[name,checked.credit,checked.license,checked.source].join(" | ")+"\n");}catch(e){fs.unlinkSync(dst);throw e;}
    saved++;log(name+" · "+checked.license+" · yayın öncesi manuel onay gerekli");
   }finally{fs.rmSync(temp,{recursive:true,force:true});}
  }catch(e){errors++;log(c.title+": "+e.message);if(e.stop){stopped=true;break;}}
  finally{await wait(1000);}
 }
 return {saved,skipped,errors,stopped,candidates:candidates.length};
}
module.exports={importCurated,validateInfo,fileTitle};
