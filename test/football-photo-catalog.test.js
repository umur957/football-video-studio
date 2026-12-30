"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict"),{reviewedPhotos}=require("../lib/football-photo-catalog");
test("reviewed photo metadata keyed by stable exact identity, not name or folder",()=>{
 const ids=["p_217YMB","p_27aWcL","p_3WzTQX","p_1BdwT6","p_3lf3TC","p_2DQMAL","p_1LqpX3","p_1XivpE","p_0pG7uM","p_31z06m","p_4SOI8C"];
 for(const id of ids){const rows=reviewedPhotos(id);assert.ok(rows.length);for(const r of rows){assert.equal(new URL(r.page).hostname,"commons.wikimedia.org");assert.ok(r.artist&&r.license&&r.licenseUrl);assert.equal(r.reviewedMetadata,true);}}
 assert.match(decodeURIComponent(reviewedPhotos("p_1BdwT6")[0].page),/Luis_Javier_Suárez/);
 assert.equal(reviewedPhotos("p_48xYp4").length,0);assert.equal(reviewedPhotos("p_1vKrAw").length,0);
 assert.equal(reviewedPhotos("Luis Suárez").length,0);
});
