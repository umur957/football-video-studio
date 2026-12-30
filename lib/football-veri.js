"use strict";
const fs = require("node:fs");
const path = require("node:path");
const BASE = "https://api.pitchapi.dev/v1";
function id(value, prefix) {
  if (typeof value !== "string" || !new RegExp("^" + prefix + "_[A-Za-z0-9]{6}$").test(value)) throw new Error("Geçersiz " + prefix + " kimliği.");
  return value;
}
function season(value) {
  if (!/^\d{4}(\/\d{4})?$/.test(value)) throw new Error("Sezon biçimi: 2026/2027 veya 2026.");
  return value;
}
function list(data, name) {
  const items = Array.isArray(data) ? data : data?.[name];
  if (!Array.isArray(items)) throw new Error("API yanıtında beklenen liste yok: " + name);
  return items;
}
function client(key, fetchFn = globalThis.fetch) {
  if (typeof key !== "string" || !key.trim()) throw new Error("PITCHAPI_API_KEY eksik. Yerel .env dosyasına ekle.");
  async function get(endpoint, params = {}) {
    const url = new URL(BASE + endpoint);
    for (const [k,v] of Object.entries(params)) if (v != null) url.searchParams.set(k,v);
    let response;
    try { response = await fetchFn(url, { headers: {"X-API-KEY": key.trim(), Accept: "application/json"}, redirect: "error", signal: AbortSignal.timeout(30000) }); }
    catch { throw new Error("PitchAPI bağlantısı başarısız veya zaman aşımı."); }
    if (!response.ok) throw new Error("PitchAPI HTTP " + response.status + " (anahtar, plan veya kota kontrolü).");
    let body;
    try { body = await response.json(); } catch { throw new Error("PitchAPI geçerli JSON döndürmedi."); }
    if (!body || body.error || !Object.hasOwn(body,"data") || body.data == null) throw new Error("PitchAPI geçerli veri döndürmedi.");
    return body.data;
  }
  return {
    leagues: () => get("/leagues"),
    matches: (league, year) => get("/leagues/" + id(league,"l") + "/matches", {season:year ? season(year) : undefined,status:"played"}),
    players: match => get("/matches/" + id(match,"m") + "/players")
  };
}
function champions(data) {
  const candidates = list(data,"leagues").filter(l => /^(uefa )?champions league$/i.test(String(l.name ?? "").trim()));
  if (candidates.length !== 1) throw new Error("Champions League tekil olarak bulunamadı; ligler komutuyla kimliği seç.");
  return candidates[0];
}
function sampleMatch(data, now = Date.now()) {
  const matches = list(data,"matches").filter(m => {
    if (!m || !/^m_[A-Za-z0-9]{6}$/.test(m.id)) return false;
    if (m.status && m.status !== "finished") return false;
    const date = Date.parse(m.time_utc ?? m.date ?? "");
    return !Number.isFinite(date) || date <= now;
  });
  matches.sort((a,b) => (Date.parse(b.time_utc ?? b.date ?? "") || 0) - (Date.parse(a.time_utc ?? a.date ?? "") || 0));
  if (!matches.length) throw new Error("Tamamlanmış uygun maç bulunamadı.");
  return matches[0];
}
function save(root, name, data, endpoint) {
  const dir = path.join(root,"uretim","football-data");
  fs.mkdirSync(dir,{recursive:true});
  const file = path.join(dir,name + ".json");
  fs.writeFileSync(file, JSON.stringify({source:"PitchAPI",retrievedAt:new Date().toISOString(),endpoint,data},null,2));
  return file;
}
module.exports = {client,list,champions,sampleMatch,save};
