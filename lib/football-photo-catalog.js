"use strict";
// Manually reviewed Wikimedia file-page identity, credit and license metadata.
// These are candidate source links, not a grant of permission or automatic approval.
// Sources checked 2026-12-30. Recheck the original file page before using.
const rows=[
 ["p_34aq2B","Alexis Mac Allister (Brighton, 2022)","Alexis_Mac_Allister_2022.jpg","jamesboyes","CC BY 2.0"],
 ["p_34aq2B","Alexis Mac Allister (Argentina, 2022)","Alexis_Mac_Allister_WC_2022.jpg","Hossein Zohrevand","CC BY 4.0"],
 ["p_0vTa4b","Anthony Gordon (England, 2026)","Anthony_Gordon_England_v_Ghana_23_June_2026-179.jpg","Bryan Berlin / WikiPortraits","CC BY-SA 4.0"],
 ["p_217YMB","Kylian Mbappé (2018, cropped PNG)","Kylian_Mbappé_(cropped).png","Balkan Photos","CC BY 2.0"],
 ["p_217YMB","Kylian Mbappé (Real Madrid, 2025)","Kylian_Mbappe_at_Real_Madrid's_game_versus_Juventus_Turin_on_22_October_2025_(2).jpeg","SdHb","CC BY-SA 4.0"],
 ["p_217YMB","Kylian Mbappé (2021)","Kylian_Mbappé_(cropped).jpg","Zo Yout","CC BY-SA 4.0"],
 ["p_3WzTQX","Erling Haaland (Norway, 2026)","Erling_Braut_Haaland_Norway.jpg","Jahrenvisuals","CC BY 4.0"],
 ["p_27aWcL","Anastasios Douvikas (2022)","Anastasios_Douvikas_2_(06-09-2022).jpg","Niels98","CC BY-SA 4.0"],
 ["p_3WzTQX","Erling Haaland (Manchester City, 2023)","Erling_Haaland_2023.jpg","Jacek Stanislawek","CC BY-SA 4.0"],
 ["p_1BdwT6","Luis Javier Suárez (Colombia, 2026)","Luis_Javier_Suárez,_Colombia_NT_presidential_send-off,_Jun_2026.jpg","Fotografía oficial de la Presidencia de Colombia","Public Domain Mark 1.0 (PDM)"],
 ["p_3lf3TC","Donyell Malen (Dortmund, 2021)","DonyellMalenBVB2021.jpg","Steffen Prößdorf","CC BY-SA 4.0"],
 ["p_3lf3TC","Donyell Malen (Aston Villa, 2025; small image)","St._Louis_City_vs_Aston_Villa_(Jul_2025)_13_(Donyell_Malen).jpg","u/reepers_hellcat","CC BY 4.0"],
 ["p_2DQMAL","Raphinha (Brazil, 2026)","Raphinha_Brazil_V_Morocco_13_June_2026-208_(cropped).jpg","Bryan Berlin / WikiPortraits","CC BY-SA 4.0"],
 ["p_1LqpX3","Serhou Guirassy (2022)","Serhou_guirassy.jpg","Jeollo von VfB-exklusiv.de","CC BY 4.0"],
 ["p_1LqpX3","Serhou Guirassy (Köln, 2018; high resolution)","Serhou_Guirassy_1._FC_Köln_(48569400102)_(1).jpg","dronepicr","CC BY 2.0"],
 ["p_1XivpE","Aleksey Batrakov (2024)","Aleksey_Batrakov.jpg","Dmitry Burdonov","CC BY 2.0"],
 ["p_1XivpE","Aleksey Batrakov (Galatasaray, 2026)","Aleksey_Batrakov_Galatasaray_20261123_(2)_(cropped).JPG","User:Zafer","CC BY-SA 4.0"],
 ["p_0pG7uM","Bruno Fernandes (Portugal, 2026)","Bruno_Fernandes_Croatia_v_Portugal_2_July_2026-081.jpg","Bryan Berlin / WikiPortraits","CC BY-SA 4.0"],
 ["p_31z06m","Fabián Ruiz (Spain, 2026)","Fabian_Ruiz_France_v_Spain_7.24.26_(face_crop).jpg","Bryan Berlin / WikiPortraits","CC BY-SA 4.0"],
 ["p_4SOI8C","Harry Kane (England, 2026)","Harry_Kane_England_v_Ghana_23_June_2026-024_(cropped).jpg","Bryan Berlin / WikiPortraits","CC BY-SA 4.0"],
 ["p_4SOI8C","Harry Kane (Tottenham, 2017)","Harry_Kane_(35805453874).jpg","Brad Tutterow","CC BY 2.0"],
];
function licenseLink(license){
 if(license.startsWith("Public Domain Mark"))return "https://creativecommons.org/publicdomain/mark/1.0/";
 const m=/^CC (BY(?:-SA)?) (\d\.\d)$/.exec(license);
 return m?"https://creativecommons.org/licenses/"+m[1].toLowerCase()+"/"+m[2]+"/":"";
}
function reviewedPhotos(id){return rows.filter(r=>r[0]===id).map(([,title,file,artist,license])=>({
 title,page:"https://commons.wikimedia.org/wiki/File:"+encodeURIComponent(file),artist,license,licenseUrl:licenseLink(license),reviewedMetadata:true,reviewedAt:["p_34aq2B","p_0vTa4b"].includes(id)||["Zo Yout","SdHb","Jahrenvisuals"].includes(artist)?"2027-01-01":"2026-12-30"
}));}
function reviewedVideos(id){
 if(id!=="p_217YMB")return [];
 return [{title:"Mbappé · Real Madrid vs Juventus · 22 Oct 2025 (6.6 s, archive footage)",
 page:"https://commons.wikimedia.org/wiki/File:"+encodeURIComponent("Kylian_Mbappe_at_Real_Madrid's_UEFA_Champions_League_game_versus_Juventus_Turin_on_22_October_2025_(video).webm"),
 artist:"SdHb",license:"CC BY-SA 4.0",licenseUrl:licenseLink("CC BY-SA 4.0"),reviewedMetadata:true,reviewedAt:"2026-12-31"}];
}
module.exports={reviewedPhotos,reviewedVideos};


