"use strict";
const picture="(?:jpg|jpeg|png|webp)", video="(?:mp4|mov|webm|mkv)";
const category="[a-z0-9]+(?:-[a-z0-9]+)*";
const portraitStem="portrait(?:-(?:[1-9]|1[0-2]))?";
const winnerStem="winner(?:-(?:[1-9]|1[0-2])|-cat-"+category+")?";
const nameRe=new RegExp("^(?:"+portraitStem+"\\."+picture+"|"+winnerStem+"\\.(?:"+picture+"|"+video+"))$","i");
const portraitRe=new RegExp("^"+portraitStem+"$"),winnerRe=new RegExp("^"+winnerStem+"$");
function categoryKey(title){return String(title).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");}
function categoryFor(scene){return scene.kind==="result"?"final":categoryKey(scene.metric?.title||"");}
module.exports={nameRe,portraitRe,winnerRe,categoryKey,categoryFor};
