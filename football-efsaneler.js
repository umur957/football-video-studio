"use strict";
// Pitch Rivalry episode 2 — research snapshot, never substitute zero for missing data.
const fs=require("node:fs"),path=require("node:path");
const {plan}=require("./lib/football");
const {saveProject}=require("./lib/football-proje");
const checkedAt="2027-01-02";
const rows=[
  [
    "ronaldinho",
    "Ronaldinho",
    97,
    33,
    "https://www.rsssf.org/miscellaneous/ronaldinho-intlg.html",
    "2013-04-25"
  ],
  [
    "neymar",
    "Neymar",
    130,
    80,
    "https://rsssf.org/miscellaneous/neymar-intlg.html",
    "2026-07-05"
  ],
  [
    "eden-hazard",
    "Eden Hazard",
    126,
    33,
    "https://static.rbfa.be/project/publiek/jrinteren/speler_PH_5464.htm",
    "2022-12-01"
  ],
  [
    "franck-ribery",
    "Franck Ribéry",
    81,
    16,
    "https://www.fff.fr/equipe-nationale/joueur/8604-ribery-franck/fiche.html",
    "2014-03-05"
  ],
  [
    "kaka",
    "Kaká",
    92,
    29,
    "https://inside.fifa.com/news/venerating-five-of-football-s-retired-royals-2925651",
    "2016"
  ],
  [
    "rivaldo",
    "Rivaldo",
    74,
    35,
    "https://www.rsssf.org/miscellaneous/rivaldo-intlg.html",
    "2003-11-19"
  ],
  [
    "roberto-baggio",
    "Roberto Baggio",
    56,
    27,
    "https://www.rsssf.org/miscellaneous/rbaggio-intlg.html",
    "2004-04-28"
  ],
  [
    "ruud-gullit",
    "Ruud Gullit",
    66,
    17,
    "https://www.rsssf.org/miscellaneous/gullit-intlg.html",
    "1994-05-27"
  ],
  [
    "michel-platini",
    "Michel Platini",
    72,
    41,
    "https://www.rsssf.org/miscellaneous/platini-intlg.html",
    "France only"
  ],
  [
    "zico",
    "Zico",
    71,
    48,
    "https://www.rsssf.org/miscellaneous/braz-recintlp.html",
    "1989"
  ],
  [
    "johan-cruyff",
    "Johan Cruyff",
    48,
    33,
    "https://www.rsssf.org/miscellaneous/cruijff-intlg.html",
    "1977-10-26"
  ],
  [
    "zinedine-zidane",
    "Zinedine Zidane",
    108,
    31,
    "https://www.fff.fr/equipe-nationale/joueur/9772-zidane-zinedine/fiche.html",
    "2006-07-09"
  ],
  [
    "diego-maradona",
    "Diego Maradona",
    91,
    34,
    "https://rsssf.org/miscellaneous/maradona-intl.html",
    "1994-06-25"
  ]
];
const photoRows={
  "ronaldinho": [
    [
      "Ronaldinho & Deco (2005; crop needed)",
      "https://commons.wikimedia.org/wiki/File:Ronaldinho_deco.jpg",
      "Hector Garcia",
      "CC BY-SA 2.0"
    ]
  ],
  "neymar": [
    [
      "Neymar Barcelona 2015",
      "https://commons.wikimedia.org/wiki/File:Neymar_(16245492137)_(cropped).jpg",
      "Alex Fau",
      "CC BY 2.0"
    ]
  ],
  "eden-hazard": [
    [
      "Hazard Chelsea (review license)",
      "https://commons.wikimedia.org/wiki/File:Hazard_vs_Norwich_(crop).jpg",
      "",
      ""
    ]
  ],
  "franck-ribery": [
    [
      "Ribéry Bayern 2013",
      "https://commons.wikimedia.org/wiki/File:Franck_Rib%C3%A9ry_2013.JPG",
      "Christophe95",
      "CC BY-SA 3.0"
    ]
  ],
  "kaka": [
    [
      "Kaká AC Milan 2009 (review license)",
      "https://commons.wikimedia.org/wiki/File:Kaka_of_AC_Milan,_April_19,_2009.jpg",
      "Tsutomu Takasu",
      ""
    ]
  ],
  "roberto-baggio": [
    [
      "Baggio with Mark Mallon (crop; review license)",
      "https://commons.wikimedia.org/wiki/File:Mark_Mallon_and_Roberto_Baggio.jpg",
      "SoccerInstitute",
      ""
    ]
  ],
  "ruud-gullit": [
    [
      "Gullit active photo (review rights)",
      "https://commons.wikimedia.org/wiki/File:Ruud_Gullit_(m)_van_Feyenoord_in_actie,_Bestanddeelnr_932-7341.jpg",
      "",
      ""
    ],
    [
      "Ruud Gullit 2012",
      "https://commons.wikimedia.org/wiki/File:Ruud_Gullit_(2012).jpg",
      "Mohan",
      "CC BY 4.0"
    ]
  ],
  "michel-platini": [
    [
      "Platini 1978 (jurisdiction-dependent rights; manual review)",
      "https://commons.wikimedia.org/wiki/File:1978_FIFA_World_Cup_-_Italy_v_France_-_Michel_Platini.jpg",
      "",
      ""
    ]
  ],
  "zico": [
    [
      "Zico Flamengo 1981 (jurisdiction-dependent rights; manual review)",
      "https://commons.wikimedia.org/wiki/File:Zico_flamengo_elgrafico.jpg",
      "",
      ""
    ]
  ],
  "johan-cruyff": [
    [
      "Johan Cruijff Ajax, 1965",
      "https://commons.wikimedia.org/wiki/File:Johan_Cruijff_(1965).jpg",
      "",
      "CC0 1.0"
    ]
  ],
  "zinedine-zidane": [
    [
      "Zidane World Cup 2006",
      "https://commons.wikimedia.org/wiki/File:Zinedine_zidane_wcf_2006.jpg",
      "David Ruddell",
      "CC BY 2.0"
    ]
  ],
  "diego-maradona": [
    [
      "Maradona (review era and crop)",
      "https://commons.wikimedia.org/wiki/File:Diego_Maradona.jpg",
      "the hipster be-bop junkie",
      "CC BY 2.0"
    ],
    [
      "Maradona Argentina 1986 (jurisdiction-dependent rights)",
      "https://commons.wikimedia.org/wiki/File:Elgrafico_3469_maradona.jpg",
      "",
      ""
    ]
  ]
};
const metrics=[
 ["career_appearances","CAREER APPEARANCES","Official senior club + senior national appearances; exclude friendlies at club level, youth, Olympics and exhibitions."],
 ["career_goals","CAREER GOALS","Official senior club + senior national goals; same scope as career appearances."],
 ["national_caps","INTERNATIONAL CAPS","Senior national-team appearances according to the cited national association or RSSSF; note convention differences."],
 ["national_goals","INTERNATIONAL GOALS","Senior national-team goals; same definition as caps."],
 ["league_titles","LEAGUE TITLES","National top-division championships as a member of the winning senior squad; exclude state and lower-tier championships."],
 ["continental_club_titles","CONTINENTAL CLUB TITLES","Premier continental club competition only (e.g. European Cup/UCL, Copa Libertadores); exclude second-tier cups and supercups."],
 ["world_cup_titles","WORLD CUP TITLES","Senior FIFA men's World Cup winning squad membership."],
 ["continental_nt_titles","CONTINENTAL NATIONAL TITLES","Senior confederation championship winning squad (e.g. UEFA EURO or Copa América); exclude Confederations Cup and Olympics."]
];
const ids=rows.map(r=>r[0]), draftName="ronaldinho-legends-veri.json";
const ok=(v,m)=>{if(!v)throw Error(m);};
const validSource=s=>{try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}};
function draft(){
 return {checkedAt,notes:["Research seed, not release-ready. Null means unknown, never zero.","Check active player cutoffs again before release, especially Neymar. Platini France only; Hazard association convention includes matches not all recognized by FIFA.","All counters are editorial; categories are not a GOAT verdict."],definitions:Object.fromEntries(metrics.map(([k,t,d])=>[k,d])),
 players:rows.map(([folder,name,caps,goals,source,cutoff])=>({folder,name,cutoff,values:Object.fromEntries(metrics.map(([key])=>[key,key==="national_caps"?{value:caps,source,checkedAt}:key==="national_goals"?{value:goals,source,checkedAt}:null]))}))};
}
function checkInput(input,keys,selected=ids){
 ok(input&&Array.isArray(input.players)&&input.players.length===ids.length,"13 oyuncu gerekli; başlangıç dosyasını kullan.");
 const missing=[];
 ok(new Set(input.players.map(p=>p.folder)).size===ids.length&&ids.every(id=>input.players.some(p=>p.folder===id)),"Oyuncu kimlikleri yanlış veya tekrarlı.");
 for(const id of selected){
  const p=input.players.find(p=>p.folder===id);
  for(const key of keys){
   const x=p.values?.[key];
   if(!(x&&Number.isSafeInteger(x.value)&&x.value>=0&&validSource(x.source)&&/^\d{4}-\d{2}-\d{2}$/.test(x.checkedAt||"")))missing.push(id+" / "+key);
  }
  const v=p.values||{};
  if(v.career_appearances&&v.national_caps&&v.career_appearances.value<v.national_caps.value)throw Error(id+": kariyer maçı milli maçtan küçük.");
  if(v.career_goals&&v.national_goals&&v.career_goals.value<v.national_goals.value)throw Error(id+": kariyer golü milli golden küçük.");
 }
 return missing;
}
function projectFor(input,{pilot=false}={}){
 const selected=pilot?ids.slice(0,2):ids;
 const chosen=metrics.filter(([k])=>!pilot||["national_caps","national_goals"].includes(k));
 const missing=checkInput(input,chosen.map(r=>r[0]),selected);
 ok(!missing.length,"Kaynaklı veri eksik ("+missing.length+"): "+missing.slice(0,8).join(", "));
 const raw=selected.map(id=>input.players.find(p=>p.folder===id)),main=raw[0];
 const people=raw.map(p=>({id:"",folder:p.folder,name:rows.find(r=>r[0]===p.folder)[1]}));
 const players=Object.fromEntries(people.map(p=>[p.folder,p.name.toUpperCase()]));
 const urls=[...new Set(raw.flatMap(p=>chosen.map(([k])=>p.values[k].source)))];
 const project={title:pilot?"RONALDINHO VS NEYMAR":"RONALDINHO VS 12 FOOTBALL LEGENDS",
 subtitle:pilot?"NATIONAL TEAM DATA | DESIGN PILOT":"CAREER DATA SNAPSHOT | 8 CATEGORIES",
 style:"highlight-v16",editVersion:17,openingSeconds:5,closingSeconds:pilot?3:8,players,
 rounds:raw.slice(1).map(p=>({left:main.folder,right:p.folder,metrics:chosen.map(([key,title])=>({title,left:main.values[key].value,right:p.values[key].value,better:"higher",sourceUrl:main.values[key].source,sourceUrlRight:p.values[key].source,sourceKey:key}))})),
 source:{provider:"Researched historical career snapshot",checkedAt:input.checkedAt||checkedAt,players:people,urls,definitions:input.definitions||draft().definitions,
 pilot,cutoffs:Object.fromEntries(raw.map(p=>[p.folder,p.cutoff||"Verify"])),note:"Equal-weight category comparison only. Check source definitions, active player snapshot dates, rights and final render before publication. Pilot is not the full episode."}};
 const candidates=people.map(p=>({folder:p.folder,name:players[p.folder],candidates:(photoRows[p.folder]||[]).map(([title,page,artist,license])=>({title,page,artist,license}))}));
 return {project,people,candidates,seconds:plan(project).reduce((n,s)=>n+s.duration,0)};
}
function create(root,job,input,options){
 const r=projectFor(input,options),dest=saveProject(root,job,r);
 fs.writeFileSync(path.join(dest,"medya-adaylari.json"),JSON.stringify(r.candidates,null,2)+"\n",{flag:"wx"});
 fs.writeFileSync(path.join(dest,"KAYNAKLAR.txt"),[r.project.source.note,...r.project.source.urls,"MEDIA: source-page candidates only, not approval.",
 ...r.candidates.flatMap(p=>[p.name,"Manual search: https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search="+encodeURIComponent(p.name),...p.candidates.map(c=>[c.title,c.page,c.artist||"Verify creator",c.license||"Verify license"].join(" | "))]),
 "Choose one primary portrait and optionally one permission-cleared winner clip per player. No automatic downloads, no broadcast highlight sourcing. Keep ATIF.txt with actual source, author, license and edits."].join("\n")+"\n",{flag:"wx"});
 return {...r,dest};
}
function main(root,args){
 const base=path.join(root,"uretim"),file=path.join(base,draftName);
 const mode=args[0]||"--taslak";
 if(mode==="--taslak"){
  fs.mkdirSync(base,{recursive:true});
  if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify(draft(),null,2)+"\n",{flag:"wx"});
  const input=JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));
  const missing=checkInput(input,metrics.map(r=>r[0]));
  console.log("Veri dosyası: "+file+" | "+(104-missing.length)+"/104 kaynaklı alan; "+missing.length+" eksik.");
 }else if(mode==="--pilot"||mode==="--final"){
  const pilot=mode==="--pilot",job=args[1]||(pilot?"ronaldinho-neymar-pilot":"ronaldinho-legends");
  ok(fs.existsSync(file),"Önce node football-efsaneler.js --taslak");
  const input=JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));
  const r=create(root,job,input,{pilot});
  console.log("Proje hazır: "+r.dest+" | "+r.seconds+" sn | "+r.project.rounds.length+" karşılaşma.");
  console.log("Portreleri ve izinli kesitleri ekle; panelde projeyi seç. Tarihsel oyuncuların PitchAPI kimliği yok; ortak kütüphane değil, proje klasörü kullan.");
 }else throw Error("Kullanım: node football-efsaneler.js --taslak | --pilot [iş] | --final [iş]");
}
if(require.main===module){try{main(__dirname,process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={draft,checkInput,projectFor,create,metrics,main};
