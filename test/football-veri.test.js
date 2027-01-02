"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {client,list,champions,sampleMatch} = require("../lib/football-veri");
test("API host, auth, season and status",async()=>{
  const api = client("secret",async (url,opts)=>{
    assert.equal(url.origin,"https://api.pitchapi.dev");
    assert.equal(url.pathname,"/v1/leagues/l_abc123/matches");
    assert.equal(url.searchParams.get("season"),"2026/2027");
    assert.equal(url.searchParams.get("status"),"played");
    assert.equal(opts.headers["X-API-KEY"],"secret");
    assert.equal(opts.redirect,"error");
    return {ok:true,json:async()=>({data:{matches:[]}})};
  });
  assert.deepEqual(await api.matches("l_abc123","2026/2027"),{matches:[]});
});
test("bad IDs fail before fetching",async()=>{
  const api=client("secret",()=>assert.fail("fetch called"));
  assert.throws(()=>api.matches("../bad"),/Geçersiz/);
});
test("network errors redact credentials",async()=>{
  const api=client("secret",async()=>{throw Error("secret");});
  await assert.rejects(api.leagues(),e=>!e.message.includes("secret"));
});
test("league and finished match select safely",()=>{
  assert.equal(champions({leagues:[{id:"l_abc123",name:"UEFA Champions League"}]}).id,"l_abc123");
  assert.throws(()=>list({error:1},"matches"),/liste/);
  const data={matches:[{id:"m_abc123",status:"finished",date:"2026-11-01"},{id:"m_abc124",status:"finished",date:"2027-01-01"},{id:"m_abc125",status:"not_started"}]};
  assert.equal(sampleMatch(data,Date.parse("2026-12-30")).id,"m_abc123");
});
test("API error does not expose response body",async()=>{
  const api=client("secret",async()=>({ok:false,status:401,json:async()=>({error:"secret"})}));
  await assert.rejects(api.leagues(),/HTTP 401/);
});
