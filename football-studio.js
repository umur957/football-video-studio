"use strict";
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto");
const {spawn,spawnSync}=require("node:child_process"),{pipeline}=require("node:stream/promises"),{Transform}=require("node:stream");
const {plan,musicFile,cutoutFile,v12PilotSeconds,isOutputName,probeClipSeconds}=require("./lib/football"),{makeProject,saveProject,copyProjectMedia,pilotProject}=require("./lib/football-proje");
const library=require("./lib/football-library");
const {reviewedPhotos,reviewedVideos}=require("./lib/football-photo-catalog");
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/, playerId=/^p_[A-Za-z0-9]{6}$/, leagueId=/^l_[A-Za-z0-9]{6}$/, seasonRe=/^\d{4}(?:\/\d{4})?$/;
const {nameRe:mediaRe,portraitRe,winnerRe,categoryKey}=require("./lib/football-media-names");
const imageRe=/\.(?:jpg|jpeg|png|webp)$/i;
const mime={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",mp4:"video/mp4",mov:"video/quicktime",webm:"video/webm",mkv:"video/x-matroska",wav:"audio/wav",mp3:"audio/mpeg",m4a:"audio/mp4",ogg:"audio/ogg",flac:"audio/flac"};
function fail(status,msg){throw Object.assign(new Error(msg),{status});}
function check(v,msg,status=400){if(!v)fail(status,msg);}
function safeName(s){return typeof s==="string"&&s.length<=64&&slug.test(s);}
function safeDir(p){let st;try{st=fs.lstatSync(p);}catch{fail(404,"Klasör bulunamadı.");}check(st.isDirectory()&&!st.isSymbolicLink(),"Geçersiz klasör.",403);return p;}
function regular(p){try{return fs.lstatSync(p).isFile();}catch{return false;}}
function jsonFile(p){check(regular(p),"Dosya bulunamadı.",404);return JSON.parse(fs.readFileSync(p,"utf8").replace(/^\uFEFF/,""));}
function projectDir(root,job){check(safeName(job),"Geçersiz proje.");return safeDir(path.join(safeDir(path.join(root,"uretim")),job));}
function getProject(root,job){const dir=projectDir(root,job), project=jsonFile(path.join(dir,"football.json"));plan(project);return {dir,project};}
function playerDir(root,job,folder){const {dir,project}=getProject(root,job);check(safeName(folder)&&Object.hasOwn(project.players,folder),"Oyuncu bulunamadı.",404);const base=safeDir(path.join(dir,"players"));return safeDir(path.join(base,folder));}
function playerIdentity(root,job,folder){const {project}=getProject(root,job);check(safeName(folder)&&Object.hasOwn(project.players,folder),"Oyuncu bulunamadı.",404);const id=project.source?.players?.find(x=>x.folder===folder)?.id;check(playerId.test(id||""),"Kütüphane için PitchAPI oyuncu kimliği gerekli.");return id;}
function projectList(root){
 const base=path.join(root,"uretim");if(!fs.existsSync(base))return [];
 return fs.readdirSync(safeDir(base),{withFileTypes:true}).filter(e=>e.isDirectory()&&safeName(e.name)&&regular(path.join(base,e.name,"football.json"))).map(e=>e.name).sort();
}
function projectInfo(root,job){
 const {dir,project}=getProject(root,job),scenes=plan(project),people=project.source?.players||[];
 let candidates=[];
 try{const p=path.join(dir,"medya-adaylari.json");if(regular(p)){const rows=jsonFile(p);if(Array.isArray(rows))candidates=rows;}}catch{}
 const validPage=url=>{try{const u=new URL(url);return u.protocol==="https:"&&["commons.wikimedia.org","www.flickr.com","flickr.com"].includes(u.hostname)&&!u.username&&!u.password;}catch{return false;}};
 const players=Object.entries(project.players).map(([folder,name])=>{
  let files=[];try{const d=playerDir(root,job,folder);files=fs.readdirSync(d).filter(f=>mediaRe.test(f)&&regular(path.join(d,f)));}catch(e){if(e.status!==404)throw e;}
  const p=people.find(x=>x.folder===folder);
  const candidateRows=candidates.find(x=>x.folder===folder&&x.name===name);
  const found=Array.isArray(candidateRows?.candidates)?candidateRows.candidates.filter(x=>validPage(x.page)).slice(0,10).map(x=>({title:x.title,page:x.page,license:x.license,artist:x.artist})):[]; 
  const reviewed=reviewedPhotos(p?.id);
  const options=[...reviewed,...found.filter(x=>!reviewed.some(y=>{try{return decodeURIComponent(y.page)===decodeURIComponent(x.page);}catch{return y.page===x.page;}}))];
  const saved=playerId.test(p?.id||"")?library.listAssets(root,p.id):[];
  const portrait=files.find(f=>/^portrait\./i.test(f))||null;
  const primaryClip=["mp4","mov","webm","mkv"].map(e=>"winner."+e).find(f=>files.includes(f))||null;
  let clipRange=null;
  if(primaryClip){try{const range=jsonFile(path.join(dir,"players",folder,"winner-range.json"));if(range.file===primaryClip&&range.sha256===crypto.createHash("sha256").update(fs.readFileSync(path.join(dir,"players",folder,primaryClip))).digest("hex"))clipRange=range;}catch{}}
  const cutout=portrait?!!cutoutFile(path.join(dir,"players",folder),path.join(dir,"players",folder,portrait)):false;
  let attributions=[];
  const atif=path.join(dir,"players",folder,"ATIF.txt");
  if(regular(atif))attributions=fs.readFileSync(atif,"utf8").split(/\r?\n/).filter(Boolean).slice(-100);
  return {folder,name,attributions,id:p?.id||null,goals:p?.goals,minutes:p?.minutes,files,library:saved,candidates:options,videoCandidates:reviewedVideos(p?.id),portrait,cutout,primaryClip,clipRange,clips:files.filter(f=>!imageRe.test(f)).length};
 });
 const result={job,editVersion:project.editVersion||0,career:project.rounds.length===1&&project.rounds[0].left==="cristiano-ronaldo"&&project.rounds[0].right==="lionel-messi",title:project.title,subtitle:project.subtitle,source:project.source||null,seconds:scenes.reduce((a,s)=>a+s.duration,0),rounds:project.rounds.length,pilotPairs:project.rounds.map((r,i)=>({index:i,left:r.left,right:r.right,seconds:v12PilotSeconds(r.metrics.length),ready:[r.left,r.right].every(f=>players.some(p=>p.folder===f&&p.portrait&&playerId.test(p.id||"")))})),metrics:project.rounds[0].metrics.map(m=>m.title),players,music:!!musicFile(root,job),outputs:[]};
 const videoDir=path.join(dir,"Videos");
 if(fs.existsSync(videoDir)){
  result.outputs=fs.readdirSync(safeDir(videoDir)).filter(name=>isOutputName(job,name)&&regular(path.join(videoDir,name))).sort((a,b)=>fs.statSync(path.join(videoDir,b)).mtimeMs-fs.statSync(path.join(videoDir,a)).mtimeMs);
 }
 return result;
}
function seasonPath(root,league,season){check(leagueId.test(league||"")&&seasonRe.test(season||""),"Geçersiz lig/sezon.");return path.join(safeDir(path.join(safeDir(path.join(root,"uretim")),"football-data")),"season-"+league+"-"+season.replace("/","-"));}
function seasonReport(root,league,season){const r=jsonFile(path.join(safeDir(seasonPath(root,league,season)),"season.json"));check(r.league===league&&r.season===season&&Array.isArray(r.players),"Geçersiz rapor.");return r;}
function seasons(root){const base=path.join(root,"uretim","football-data");if(!fs.existsSync(base))return [];safeDir(path.join(root,"uretim"));return fs.readdirSync(safeDir(base),{withFileTypes:true}).filter(e=>e.isDirectory()&&/^season-l_[A-Za-z0-9]{6}-\d{4}(?:-\d{4})?$/.test(e.name)&&regular(path.join(base,e.name,"season.json"))).flatMap(e=>{try{const r=jsonFile(path.join(base,e.name,"season.json"));return [{league:r.league,season:r.season,matches:r.matchesFetched,date:r.retrievedAt}];}catch{return [];}});}
async function readJson(req){check((req.headers["content-type"]||"").split(";")[0]==="application/json","JSON gerekli.",415);const parts=[];let n=0;for await(const b of req){n+=b.length;check(n<=65536,"İstek çok büyük.",413);parts.push(b);}try{return JSON.parse(Buffer.concat(parts));}catch{fail(400,"Geçersiz JSON.");}}
function validateMedia(file,ext,probe){
 const r=spawnSync(probe,["-v","error","-protocol_whitelist","file,pipe","-format_whitelist","image2,jpeg_pipe,png_pipe,webp_pipe,mov,matroska,webm,mp3,wav,ogg,flac","-show_entries","stream=codec_name,codec_type,width,height:format=duration,format_name","-of","json",file],{encoding:"utf8",timeout:15000,windowsHide:true,maxBuffer:65536});
 check(r.status===0,"Medya okunamadı.");
 let d;try{d=JSON.parse(r.stdout);}catch{fail(400,"Medya doğrulanamadı.");}
 const v=d.streams?.find(s=>s.codec_type==="video"),a=d.streams?.find(s=>s.codec_type==="audio");
 const codecs={jpg:"mjpeg",jpeg:"mjpeg",png:"png",webp:"webp"};
 if(codecs[ext])check(v?.codec_name===codecs[ext]&&v.width>0&&v.height>0&&v.width*v.height<=50000000,"Fotoğraf biçimi veya boyutu geçersiz.");
 else if(["mp4","mov","webm","mkv"].includes(ext))check(v&&v.width>0&&v.height>0&&v.width*v.height<=16000000&&Number(d.format?.duration)>0&&Number(d.format.duration)<=600,"Video geçersiz veya 10 dakikadan uzun.");
 else check(a&&Number(d.format?.duration)>0&&Number(d.format.duration)<=7200,"Ses dosyası geçersiz.");
}
async function upload(root,u,req,probe){
 const job=u.searchParams.get("job"),folder=u.searchParams.get("player"),kind=u.searchParams.get("kind"),ext=String(u.searchParams.get("ext")||"").toLowerCase();
 const isMusic=kind==="music",dir=isMusic?projectDir(root,job):playerDir(root,job,folder);
 const isCutout=kind==="portrait-cutout"&&ext==="png";
 const picture=["jpg","jpeg","png","webp"].includes(ext),clip=["mp4","mov","webm","mkv"].includes(ext);
 check(kind&&kind.length<=64&&(isCutout||(portraitRe.test(kind||"")&&picture)||(winnerRe.test(kind||"")&&(picture||clip))||(isMusic&&["wav","mp3","m4a","ogg","flac"].includes(ext))),"Desteklenmeyen medya türü.");
 const name=kind+"."+ext,target=path.join(dir,name),credit=String(u.searchParams.get("credit")||"").trim(),license=String(u.searchParams.get("license")||"").trim(),source=String(u.searchParams.get("source")||"").trim();
 check(u.searchParams.get("confirmed")==="yes"&&credit&&license&&source&&[credit,license,source].every(x=>x.length<=500&&!/[\x00-\x1f]/.test(x)),"Kullanım izni, kaynak, lisans ve atıf gerekli.");
 check(!fs.existsSync(target),"Dosya zaten var; farklı kazanan sırası seç.",409);
 if(portraitRe.test(kind||"")||isMusic)check(!fs.readdirSync(dir).some(f=>f.startsWith(kind+".")),"Bu medya zaten mevcut; mevcut dosya korunuyor.",409);
 const limit=picture?20*1024**2:100*1024**2;
 check(req.headers["content-type"]==="application/octet-stream","Dosya gövdesi gerekli.",415);
 check(Number(req.headers["content-length"])>0&&Number(req.headers["content-length"])<=limit,"Dosya çok büyük veya boş.",413);
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"football-upload-")),file=path.join(tmp,"media."+ext);
 try{
  let n=0;await pipeline(req,new Transform({transform(c,e,cb){n+=c.length;cb(n>limit?new Error("Dosya sınırı aşıldı."):null,c);}}),fs.createWriteStream(file,{flags:"wx"}));
  validateMedia(file,ext,probe);
  let cutMeta=null;
  if(isCutout){
   const original=["jpg","jpeg","png","webp"].map(e=>"portrait."+e).find(f=>regular(path.join(dir,f)));
   check(original,"Önce ana portreyi yükle.");
   const fmt=spawnSync(probe,["-v","error","-select_streams","v:0","-show_entries","stream=pix_fmt","-of","csv=p=0",file],{encoding:"utf8",timeout:15000});
   check(fmt.status===0&&/^(rgba|bgra|argb|abgr|ya|gbrap)/.test(fmt.stdout.trim()),"Şeffaf alfa kanallı PNG gerekli.");
   check(!fs.existsSync(path.join(dir,"portrait-cutout.json")),"Mevcut kesilmiş portre korunur.");
   const sha=f=>crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
   cutMeta={source:original,sha256:sha(path.join(dir,original)),cutoutSha256:sha(file)};
  }
  const attribution=path.join(dir,"ATIF.txt");check(!fs.existsSync(attribution)||regular(attribution),"Atıf dosyası geçersiz.",403);
  fs.copyFileSync(file,target,fs.constants.COPYFILE_EXCL);
  try{fs.appendFileSync(attribution,name+" | "+credit+" | "+license+" | "+source+"\n");}catch(e){fs.unlinkSync(target);throw e;}
  if(cutMeta)try{fs.writeFileSync(path.join(dir,"portrait-cutout.json"),JSON.stringify(cutMeta,null,2)+"\n",{flag:"wx"});}catch(e){fs.unlinkSync(target);throw e;}
  const result={file:name};
  if(!isMusic&&!isCutout&&u.searchParams.get("library")==="yes"){
   try{result.library=library.saveAsset(root,playerIdentity(root,job,folder),name,target,{credit,license,source,confirmed:true});}
   catch(e){result.libraryWarning=e.message;}
  }
  return result;
 }finally{fs.rmSync(tmp,{force:true,recursive:true});}
}
function createServer({root=__dirname,port=4174,probe,spawnFn=spawn}={}){
 const token=crypto.randomBytes(32).toString("hex");
 let task=null,child=null,uploading=false;
 function start(script,args){
  check(!task?.running&&!uploading,"Başka bir işlem devam ediyor.",409);
  const id=crypto.randomUUID();task={id,running:true,code:null,log:"",label:script+" "+args.join(" ")};
  try{child=spawnFn(process.execPath,[path.join(root,script),...args],{cwd:root,windowsHide:true,shell:false});}
  catch(e){task.running=false;task.code=1;throw e;}
  const add=d=>{if(task?.id===id)task.log=(task.log+String(d)).slice(-24000);};
  const end=code=>{if(task?.id===id){task.running=false;task.code=code??1;child=null;}};
  child.stdout.on("data",add);child.stderr.on("data",add);child.on("error",e=>{add(e.message);end(1);});child.on("close",end);
  return task;
 }
 const server=http.createServer(async(req,res)=>{
  const respond=(value,status=200)=>{res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(value));};
  try{
   const actual=server.address()?.port||port,host=req.headers.host;
   check(["127.0.0.1:"+actual,"localhost:"+actual].includes(host),"Geçersiz Host.",403);
   check(!req.headers.origin||req.headers.origin==="http://"+host,"Geçersiz Origin.",403);
   check(req.headers["sec-fetch-site"]!=="cross-site","Çapraz site isteği engellendi.",403);
   const u=new URL(req.url,"http://"+host),route=u.pathname,q=k=>u.searchParams.get(k);
   res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("X-Frame-Options","DENY");res.setHeader("Referrer-Policy","no-referrer");
   if(req.method==="GET"&&route==="/"){
    const html=fs.readFileSync(path.join(__dirname,"football-studio.html"),"utf8").replaceAll("__STUDIO_TOKEN__",token);
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Set-Cookie":"FootballStudioSession="+token+"; HttpOnly; SameSite=Strict; Path=/","Content-Security-Policy":"default-src 'self'; script-src 'nonce-"+token+"'; style-src 'nonce-"+token+"'; img-src 'self' data:; media-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});return res.end(html);
   }
   if(req.method==="GET"&&route==="/media"){
    check((req.headers.cookie||"").split(/;\s*/).includes("FootballStudioSession="+token),"Oturum gerekli.",403);
    let dir,name=q("file");const job=q("job");
    if(q("player")){check(mediaRe.test(name||"")||name==="portrait-cutout.png","Geçersiz medya.");dir=playerDir(root,job,q("player"));}
    else{check(isOutputName(job,name),"Geçersiz çıktı.");dir=safeDir(path.join(projectDir(root,job),"Videos"));}
    const f=path.join(dir,name);check(regular(f),"Medya bulunamadı.",404);const size=fs.statSync(f).size,type=mime[path.extname(f).slice(1).toLowerCase()];
    let from=0,to=size-1,status=200;const range=req.headers.range;
    if(range){const m=/^bytes=(\d+)-(\d*)$/.exec(range);check(m,"Geçersiz aralık.",416);from=Number(m[1]);to=m[2]?Math.min(to,Number(m[2])):to;check(from<=to&&from<size,"Geçersiz aralık.",416);status=206;res.setHeader("Content-Range","bytes "+from+"-"+to+"/"+size);}
    res.writeHead(status,{"Content-Type":type,"Content-Length":to-from+1,"Accept-Ranges":"bytes","Cache-Control":"no-store"});return fs.createReadStream(f,{start:from,end:to}).on("error",()=>res.destroy()).pipe(res);
   }
   check(req.headers["x-studio-token"]===token,"Oturum gerekli.",403);
   if(req.method==="GET"){
    if(route==="/api/projects")return respond(projectList(root));
    if(route==="/api/project")return respond(projectInfo(root,q("job")));
    if(route==="/api/seasons")return respond(seasons(root));
    if(route==="/api/season"){const r=seasonReport(root,q("league"),q("season"));return respond({league:r.league,season:r.season,date:r.retrievedAt,matches:r.matchesFetched,players:r.players.filter(p=>playerId.test(p.id)&&Number.isFinite(p.values?.goals)&&p.values?.minutes_played>=270).map(p=>({id:p.id,name:p.name,goals:p.values.goals,minutes:p.values.minutes_played}))});}
    if(route==="/api/task")return respond(task);
   }
   if(req.method==="POST"&&route==="/api/upload"){
    check(!task?.running&&!uploading,"Başka işlem devam ediyor.",409);uploading=true;
    try{return respond(await upload(root,u,req,probe||require("./ff-yol").ffprobe));}finally{uploading=false;}
   }
   if(req.method==="POST"&&route==="/api/action"){
    check(!task?.running&&!uploading,"Başka işlem devam ediyor.",409);const b=await readJson(req);check(!task?.running&&!uploading,"Başka işlem devam ediyor.",409);check(b&&typeof b==="object"&&!Array.isArray(b),"Geçersiz istek.");
    if(b.action==="season"){check(leagueId.test(b.league||"")&&seasonRe.test(b.season||""),"Geçersiz lig/sezon.");return respond(start("football-sezon.js",[b.league,b.season,...(b.cacheOnly===true?["--onbellek"]:[])]));}
    if(b.action==="create"){
     check(safeName(b.job)&&playerId.test(b.main||""),"Geçersiz proje veya oyuncu.");const r=seasonReport(root,b.league,b.season);
     if(b.from){check(safeName(b.from),"Geçersiz medya kaynağı.");getProject(root,b.from);}
     const result=makeProject(r,{main:b.main,count:b.count,metricCount:b.metrics});saveProject(root,b.job,result);
     if(b.from)copyProjectMedia(root,b.from,b.job);
     if(b.library===true)for(const p of result.people)library.reuseAssets(root,p.id,playerDir(root,b.job,p.folder));
     return respond(projectInfo(root,b.job));
    }
    if(b.action==="pilot"){
     check(safeName(b.job)&&safeName(b.target)&&b.job!==b.target,"Geçersiz pilot adı.");
     const info=projectInfo(root,b.job),pair=info.pilotPairs.find(p=>p.index===b.round);
     check(pair?.ready,"Bu karşılaşmanın iki portresini de yükle.");
     const {project,dir}=getProject(root,b.job),result=pilotProject(project,b.round,b.style);
     for(const p of result.people)playerDir(root,b.job,p.folder);
     const dest=saveProject(root,b.target,result);
     copyProjectMedia(root,b.job,b.target);
     const atif=path.join(dir,"ATIF.txt");
     if(regular(atif))fs.copyFileSync(atif,path.join(dest,"ATIF.txt"),fs.constants.COPYFILE_EXCL);
     return respond(projectInfo(root,b.target));
    }
    if(b.action==="library-add"){
     const dir=playerDir(root,b.job,b.player),id=playerIdentity(root,b.job,b.player);
     check(typeof b.file==="string"&&mediaRe.test(b.file),"Geçersiz medya.");
     const file=path.join(dir,b.file);check(regular(file),"Medya dosyası bulunamadı.",404);
     const info=library.metadata(b);
     validateMedia(file,path.extname(file).slice(1).toLowerCase(),probe||require("./ff-yol").ffprobe);
     const attribution=path.join(dir,"ATIF.txt");check(!fs.existsSync(attribution)||regular(attribution),"Atıf dosyası geçersiz.",403);
     const result=library.saveAsset(root,id,b.file,file,b);
     const line=b.file+" | "+info.credit+" | "+info.license+" | "+info.source;
     if(!fs.existsSync(attribution)||!fs.readFileSync(attribution,"utf8").split(/\r?\n/).includes(line))fs.appendFileSync(attribution,line+"\n");
     return respond(result);
    }
    if(b.action==="library-reuse"){
     const info=projectInfo(root,b.job),rows=b.player?info.players.filter(p=>p.folder===b.player):info.players;check(rows.length,"Oyuncu bulunamadı.");
     let copied=0;for(const p of rows){if(p.id&&p.library.length)copied+=library.reuseAssets(root,p.id,playerDir(root,b.job,p.folder));}
     return respond({copied});
    }
    if(b.action==="import-media"){
     const p=projectInfo(root,b.job);if(b.player)check(p.players.some(x=>x.folder===b.player&&x.id),"Oyuncu bulunamadı.");
     return respond(start("football-medya-aktar.js",[b.job,...(b.player?[b.player]:[])]));
    }
    if(b.action==="search"){const {project}=getProject(root,b.job),args=[b.job];if(b.player){check(Object.hasOwn(project.players,b.player),"Oyuncu bulunamadı.");args.push("--oyuncu",b.player);if(b.query){check(typeof b.query==="string"&&b.query.length<=100,"Geçersiz sorgu.");args.push("--sorgu",b.query);}}return respond(start("football-medya.js",args));}
    if(b.action==="career-upgrade"){
     getProject(root,b.job);const r=require("./football-kariyer").upgradeCareer(root,b.job);return respond({seconds:r.seconds,unchanged:!!r.unchanged});
    }
    if(b.action==="clip-range"){
     const dir=playerDir(root,b.job,b.player);
     const file=["mp4","mov","webm","mkv"].map(e=>"winner."+e).find(f=>regular(path.join(dir,f)));
     check(file,"Ana kazanan videosu yok.");
     const full=path.join(dir,file),duration=probeClipSeconds(probe||require("./ff-yol").ffprobe,full);
     check(Number.isFinite(duration)&&typeof b.start==="number"&&typeof b.end==="number"&&Number.isFinite(b.start)&&Number.isFinite(b.end)&&b.start>=0&&b.end<=duration&&b.end-b.start>=4.1,"Kaynak içinde en az 4.1 saniyelik kesit seç.");
     const dest=path.join(dir,"winner-range.json"),tmp=dest+"."+crypto.randomUUID()+".tmp";
     check(!fs.existsSync(dest)||regular(dest),"Geçersiz kesit dosyası.");
     const range={file,start:b.start,end:b.end,sha256:crypto.createHash("sha256").update(fs.readFileSync(full)).digest("hex")};
     try{fs.writeFileSync(tmp,JSON.stringify(range,null,2)+"\n",{flag:"wx"});fs.renameSync(tmp,dest);}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
     return respond(range);
    }
    if(b.action==="render"){const p=projectInfo(root,b.job);check(p.players.every(x=>x.portrait),"Önce eksik portreleri yükle.");check(b.approved===true||b.preview===true,"Medya ve istatistik onayı gerekli.");if(p.editVersion===17&&b.preview!==true)check(p.music&&p.players.every(x=>x.primaryClip&&x.clipRange),"Final için müzik ve iki ana kazanan kesiti gerekli.");const args=[b.job,...(b.preview===true?["--preview"]:[])];if(b.replace===true)args.push("--yeniden");return respond(start("football-yap.js",args));}
    fail(400,"Bilinmeyen işlem.");
   }
   fail(404,"Bulunamadı.");
  }catch(e){if(res.headersSent){res.destroy();return;}respond({error:e.status?e.message:(e.message||"İşlem başarısız.")},e.status||400);}
 });
 return {server,token,close:()=>{if(child)child.kill();return new Promise(r=>server.close(r));}};
}
if(require.main===module){const port=4174,{server}=createServer({port});server.listen(port,"127.0.0.1",()=>console.log("Football Studio: http://127.0.0.1:"+port));server.on("error",e=>{console.error("Football Studio:",e.message);process.exitCode=1;});}
module.exports={createServer,projectInfo,validateMedia};


