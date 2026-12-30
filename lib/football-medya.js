"use strict";
const fs=require("node:fs"),path=require("node:path");
const COMMONS="https://commons.wikimedia.org/w/api.php";
const ok=(v,msg)=>{if(!v)throw new Error(msg);};
const safeId=s=>typeof s==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const plain=s=>String(s||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
function urlHost(s,host){try{const u=new URL(s);return u.protocol==="https:"&&u.hostname===host&&!u.username&&!u.password;}catch{return false;}}
function candidates(data){
 const pages=data?.query?.pages||[];
 if(!Array.isArray(pages))throw new Error("Commons yanıt biçimi geçersiz.");
 const result=[];
 for(const p of pages){
  const i=p.imageinfo?.[0],m=i?.extmetadata;
  if(!i||!m||!["image/jpeg","image/png","image/webp"].includes(i.mime)||!urlHost(i.descriptionurl,"commons.wikimedia.org")||!urlHost(i.url,"upload.wikimedia.org"))continue;
  const license=plain(m.LicenseShortName?.value),licenseUrl=plain(m.LicenseUrl?.value),artist=plain(m.Artist?.value),credit=plain(m.Credit?.value);
  if(!/^(CC BY(?:-SA)? [1-4]\.0|CC BY(?:-SA)? 2\.5|CC0(?: 1\.0)?|Public domain)$/i.test(license))continue;
  // Attribution licenses require a verified author/credit and a link; all entries still require manual approval.
  if(/^CC BY/i.test(license)&&(!artist||!urlHost(licenseUrl,"creativecommons.org")))continue;
  result.push({title:plain(p.title),page:i.descriptionurl,download:i.url,license,licenseUrl,artist,credit,width:i.width,height:i.height,
   requiresShareAlike:/^CC BY-SA/i.test(license),status:"manual-review"});
 }
 return result;
}
async function search(name,fetchFn=globalThis.fetch){
 ok(typeof name==="string"&&name.trim()&&name.length<=100,"Geçersiz oyuncu adı.");
 const u=new URL(COMMONS);
 const query='"'+name.replace(/["\\]/g," ").trim()+'"';
 const params={action:"query",format:"json",formatversion:"2",generator:"search",gsrnamespace:"6",gsrsearch:query,gsrlimit:"5",prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist|Credit",iiextmetadatalanguage:"en"};
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 let response;try{response=await fetchFn(u,{headers:{"User-Agent":"FootballVideoStudio/1.0 (https://github.com/umur957/football-video-studio)","Accept":"application/json"},redirect:"error",signal:AbortSignal.timeout(30000)});}catch{throw new Error("Commons bağlantısı başarısız; daha sonra tekrar dene.");}
 if(!response.ok)throw new Error("Commons HTTP "+response.status+"; istek durduruldu. Özellikle 429 ise bekle, tekrar tekrar deneme.");
 const body=await response.json();if(body.error)throw new Error("Commons API hata döndürdü.");
 return candidates(body);
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function reportHtml(rows){
 return '<!doctype html><html lang="tr"><meta charset="utf-8"><title>Football Studio · Fotoğraf adayları</title><style>body{font:16px system-ui;background:#101722;color:#e7edf5;max-width:1000px;margin:32px auto;padding:0 20px}section{background:#192433;border:1px solid #36465a;border-radius:12px;padding:20px;margin:16px 0}a{color:#78d9f4}small{color:#a7b6c9}li{margin:12px 0}</style><h1>Fotoğraf adayları</h1><p>Her dosyanın gerçek oyuncuyu gösterdiğini, lisansını ve kişilik haklarını kaynak sayfasından doğrula. Fotoğrafı indirip belirtilen klasöre portrait.jpg (veya gerçek PNG/WebP uzantısı) olarak kaydet. Atıf bilgilerini ATIF.txt içinde tut. CC BY-SA uyarlama koşulunu ayrıca kontrol et. Adaylar otomatik onaylanmış değildir.</p>'+rows.map(r=>'<section><h2>'+esc(r.name)+'</h2><p><small>players/'+esc(r.folder)+'/portrait.jpg</small></p><p><a href="'+esc("https://commons.wikimedia.org/w/index.php?search="+encodeURIComponent(r.name)+"&title=Special:MediaSearch&type=image")+'">Commons üzerinde manuel ara</a></p>'+(!r.candidates.length?'<p>Uygun lisans etiketli aday bulunamadı veya arama henüz tamamlanmadı.</p>':'<ul>'+r.candidates.map(c=>'<li><a href="'+esc(c.page)+'">'+esc(c.title)+'</a> · '+esc(c.license)+' · '+esc(c.width)+'×'+esc(c.height)+'<br><small>'+esc(c.artist||c.credit)+(c.requiresShareAlike?' · SA koşulunu kontrol et':'')+'</small></li>').join("")+'</ul>')+'</section>').join("")+'</html>';
}
async function prepare(dir,project,{fetchFn=globalThis.fetch,pause=ms=>new Promise(r=>setTimeout(r,ms)),log=()=>{}}={}){
 const rows=Object.entries(project.players||{}).map(([folder,name])=>{ok(safeId(folder)&&typeof name==="string","Geçersiz oyuncu tanımı.");return {folder,name,candidates:[],completed:false};});
 ok(rows.length>0&&rows.length<=31,"1–31 oyuncu gerekli.");
 const file=path.join(dir,"medya-adaylari.json"),html=path.join(dir,"medya-adaylari.html");
 if(fs.existsSync(file))try{const cache=JSON.parse(fs.readFileSync(file,"utf8"));for(const row of rows){const prev=cache.find(p=>p.folder===row.folder&&p.name===row.name&&p.completed&&Array.isArray(p.candidates));if(prev){row.candidates=prev.candidates.filter(c=>urlHost(c.page,"commons.wikimedia.org")&&urlHost(c.download,"upload.wikimedia.org"));row.completed=true;}}}catch{}
 function save(){fs.writeFileSync(file,JSON.stringify(rows,null,2)+"\n");fs.writeFileSync(html,reportHtml(rows));}
 save();
 for(const row of rows){
  if(row.completed)continue;
  row.candidates=await search(row.name,fetchFn);row.completed=true;save();
  log(row.name+" · "+row.candidates.length+" aday");
  await pause(800);
 }
 return html;
}
module.exports={search,candidates,prepare,reportHtml};
