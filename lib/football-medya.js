"use strict";
const fs=require("node:fs"),path=require("node:path");
const COMMONS="https://commons.wikimedia.org/w/api.php";
const OPENVERSE="https://api.openverse.org/v1/images/";
const ok=(v,msg)=>{if(!v)throw new Error(msg);};
const safeId=s=>typeof s==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const plain=s=>String(s||"").replace(/<[^>]*>/g," ").replace(/[\x00-\x1f\x7f]/g," ").replace(/\s+/g," ").trim();
function urlHost(s,host){try{const u=new URL(s);return u.protocol==="https:"&&u.hostname===host&&!u.username&&!u.password;}catch{return false;}}
function httpsUrl(s){try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}}
const allowedPage=s=>["commons.wikimedia.org","www.flickr.com","flickr.com"].some(h=>urlHost(s,h));
const allowedLicense=/^(CC BY(?:-SA)? [1-4]\.0|CC BY(?:-SA)? 2\.5|CC0(?: 1\.0)?|Public domain)$/i;
function candidates(data){
 const raw=data?.query?.pages||[],pages=Array.isArray(raw)?raw:Object.values(raw);
 const result=[];
 for(const p of pages){
  const i=p.imageinfo?.[0],m=i?.extmetadata;
  if(!i||!m||![ "image/jpeg","image/png","image/webp"].includes(i.mime)||!urlHost(i.descriptionurl,"commons.wikimedia.org")||!urlHost(i.url,"upload.wikimedia.org"))continue;
  const license=plain(m.LicenseShortName?.value),artist=plain(m.Artist?.value),credit=plain(m.Credit?.value);
  let licenseUrl=plain(m.LicenseUrl?.value);
  if(!allowedLicense.test(license)||/^(yes|true|1)$/i.test(plain(m.NonFree?.value)))continue;
  const match=license.match(/^CC BY(-SA)? (\d\.\d)$/i);
  if(match&&!urlHost(licenseUrl,"creativecommons.org"))licenseUrl="https://creativecommons.org/licenses/by"+(match[1]?"-sa":"")+"/"+match[2]+"/";
  if(/^CC BY/i.test(license)&&(!artist||!urlHost(licenseUrl,"creativecommons.org")))continue;
  result.push({source:"Wikimedia Commons",title:plain(p.title),page:i.descriptionurl,download:i.url,license,licenseUrl,artist,credit,width:i.width,height:i.height,
   requiresShareAlike:/^CC BY-SA/i.test(license),status:"manual-review"});
 }
 return result;
}
function openverseCandidates(data){
 if(!Array.isArray(data?.results))throw new Error("Openverse yanıt biçimi geçersiz.");
 const result=[];
 for(const r of data.results){
  if(!allowedPage(r.foreign_landing_url)||!httpsUrl(r.url))continue;
  const code=String(r.license||"").toLowerCase(),version=String(r.license_version||"");
  let license,licenseUrl;
  if(["by","by-sa"].includes(code)&&/^(1\.0|2\.0|2\.5|3\.0|4\.0)$/.test(version)&&plain(r.creator)){
    license="CC "+code.toUpperCase()+" "+version;
    licenseUrl="https://creativecommons.org/licenses/"+code+"/"+version+"/";
  }else if(code==="cc0"){license="CC0 1.0";licenseUrl="https://creativecommons.org/publicdomain/zero/1.0/";}
  else if(code==="pdm"){license="Public domain";licenseUrl="https://creativecommons.org/publicdomain/mark/1.0/";}
  else continue;
  if(r.filetype&&!/^(jpg|jpeg|png|webp)$/i.test(r.filetype))continue;
  result.push({source:"Openverse / "+plain(r.source),title:plain(r.title),page:r.foreign_landing_url,download:r.url,license,licenseUrl,artist:plain(r.creator),credit:plain(r.attribution),width:r.width,height:r.height,requiresShareAlike:code==="by-sa",status:"manual-review"});
 }
 return result;
}
async function jsonRequest(u,source,fetchFn){
 let response;
 try{response=await fetchFn(u,{headers:{"User-Agent":"FootballVideoStudio/1.0 (https://github.com/umur957/football-video-studio)","Accept":"application/json"},redirect:"error",signal:AbortSignal.timeout(30000)});}catch{throw new Error(source+" bağlantısı başarısız.");}
 if(!response.ok)throw new Error(source+" HTTP "+response.status+"; bu kaynakta istek durduruldu. Özellikle 429 ise bekle.");
 let body;try{body=await response.json();}catch{throw new Error(source+" geçerli JSON döndürmedi.");}
 if(body?.error){
  const err=body.error,code=plain(err.code).slice(0,80)||"unknown",info=plain(err.info||err.message).slice(0,180);
  throw new Error(source+" API "+code+(info?" · "+info:""));
 }
 return body;
}
function checkName(name){ok(typeof name==="string"&&name.trim()&&name.length<=100,"Geçersiz oyuncu adı.");}
async function search(name,fetchFn=globalThis.fetch){
 checkName(name);
 const u=new URL(COMMONS);
 const params={action:"query",format:"json",formatversion:"2",generator:"search",gsrnamespace:"6",gsrsearch:name.replace(/["\\]/g," ").trim()+" filetype:bitmap",gsrlimit:"5",prop:"imageinfo",iiprop:"url|size|mime|extmetadata",iiextmetadatafilter:"LicenseShortName|LicenseUrl|Artist|Credit|NonFree",origin:"*"};
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 return candidates(await jsonRequest(u,"Commons",fetchFn));
}
async function searchOpenverse(name,fetchFn=globalThis.fetch){
 checkName(name);
 const u=new URL(OPENVERSE);
 for(const [k,v] of Object.entries({q:name,page_size:"5",mature:"false",license_type:"commercial,modification",extension:"jpg,png"}))u.searchParams.set(k,v);
 return openverseCandidates(await jsonRequest(u,"Openverse",fetchFn));
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function reportHtml(rows){
 return '<!doctype html><html lang="tr"><meta charset="utf-8"><title>Football Studio · Fotoğraf adayları</title><style>body{font:16px system-ui;background:#101722;color:#e7edf5;max-width:1000px;margin:32px auto;padding:0 20px}section{background:#192433;border:1px solid #36465a;border-radius:12px;padding:20px;margin:16px 0}a{color:#78d9f4}small{color:#a7b6c9}li{margin:12px 0}</style><h1>Fotoğraf adayları</h1><p>Her dosyanın gerçek oyuncuyu gösterdiğini, lisansını ve kişilik haklarını kaynak sayfasından doğrula. Fotoğrafı belirtilen klasöre portrait.jpg (veya gerçek PNG/WebP uzantısı) olarak kaydet. Atıf bilgilerini ATIF.txt içinde tut. CC BY-SA uyarlama koşulunu ayrıca kontrol et. Adaylar otomatik onaylanmış değildir.</p>'+rows.map(r=>'<section><h2>'+esc(r.name)+'</h2><p><small>players/'+esc(r.folder)+'/portrait.jpg</small></p><p><a href="'+esc("https://commons.wikimedia.org/w/index.php?search="+encodeURIComponent(r.query||r.name)+"&title=Special:MediaSearch&type=image")+'">Commons üzerinde manuel ara</a> · <a href="'+esc("https://openverse.org/search/image?q="+encodeURIComponent(r.query||r.name))+'">Openverse üzerinde manuel ara</a></p>'+(!r.candidates.length?'<p>'+(r.completed?"İzinli lisans etiketli aday bulunamadı.":"Arama henüz tamamlanmadı.")+'</p>':'<ul>'+r.candidates.filter(c=>allowedPage(c.page)).map(c=>'<li><a href="'+esc(c.page)+'">'+esc(c.title)+'</a> · '+esc(c.license)+' · '+esc(c.width)+'×'+esc(c.height)+'<br><small>'+esc(c.source||"Wikimedia Commons")+' · '+esc(c.artist||c.credit)+(c.requiresShareAlike?' · SA koşulunu kontrol et':'')+'</small></li>').join("")+'</ul>')+'</section>').join("")+'</html>';
}
async function prepare(dir,project,{fetchFn=globalThis.fetch,pause=ms=>new Promise(r=>setTimeout(r,ms)),log=()=>{},provider="auto",refresh=false,player,query}={}){
 ok(["auto","commons","openverse"].includes(provider),"Kaynak auto, commons veya openverse olmalı.");
 ok(!query||player,"--sorgu için --oyuncu gerekli.");
 if(query)checkName(query);
 const rows=Object.entries(project.players||{}).map(([folder,name])=>{
  ok(safeId(folder)&&typeof name==="string","Geçersiz oyuncu tanımı.");
  const person=project.source?.players?.find(p=>p.folder===folder);
  const defaultQuery=person?.id==="p_1BdwT6"?"Luis Javier Suárez":name;
  return {folder,name,query:player===folder&&query?query:defaultQuery,candidates:[],completed:false,providers:[]};
 });
 ok(!player||rows.some(r=>r.folder===player),"Oyuncu klasörü bulunamadı: "+player);
 ok(rows.length>0&&rows.length<=31,"1–31 oyuncu gerekli.");
 const file=path.join(dir,"medya-adaylari.json"),html=path.join(dir,"medya-adaylari.html");
 if(fs.existsSync(file))try{
  const cache=JSON.parse(fs.readFileSync(file,"utf8"));
  for(const row of rows){
   const prev=cache.find(p=>p.folder===row.folder&&p.name===row.name&&Array.isArray(p.candidates));
   const selected=!player||player===row.folder;
   if(prev&&prev.query&&row.query===row.name&&!(selected&&query)){checkName(prev.query);row.query=prev.query;}
   if(selected&&refresh)continue;
   if(prev&&(prev.query||prev.name)===row.query&&prev.completed){
    const vals=prev.candidates.filter(c=>allowedPage(c.page)&&httpsUrl(c.download)&&allowedLicense.test(c.license||"")&&c.status==="manual-review");
    const providers=Array.isArray(prev.providers)?prev.providers:["commons"];
    if(vals.length&&(!selected||provider==="auto"||providers.includes(provider))){row.candidates=vals;row.completed=true;row.providers=providers;}
   }
  }
 }catch{}
 function save(){fs.writeFileSync(file,JSON.stringify(rows,null,2)+"\n");fs.writeFileSync(html,reportHtml(rows));}
 save();
 let commonsEnabled=provider!=="openverse",openverseEnabled=provider!=="commons";
 for(const row of rows){
  if((player&&row.folder!==player)||row.completed)continue;
  let error;
  if(commonsEnabled){
   try{row.candidates=await search(row.query,fetchFn);row.providers.push("commons");}
   catch(e){commonsEnabled=false;error=e;log(e.message+" · Commons bu çalıştırmada devre dışı.");if(provider==="commons")throw e;}
   await pause(1000);
  }
  if(!row.candidates.length&&openverseEnabled){
   try{row.candidates=await searchOpenverse(row.query,fetchFn);row.providers.push("openverse");}
   catch(e){openverseEnabled=false;error=e;log(e.message+" · Openverse bu çalıştırmada devre dışı.");if(provider==="openverse")throw e;}
   await pause(1000);
  }
  if(!row.providers.length){save();throw error||new Error("Tüm fotoğraf kaynakları bu çalıştırmada kapalı.");}
  row.completed=true;save();log(row.name+" · "+row.candidates.length+" aday ("+row.providers.join(", ")+")");
 }
 return html;
}
module.exports={search,searchOpenverse,candidates,openverseCandidates,prepare,reportHtml};
