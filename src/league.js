// FanDuel conference winner prices from the Dec 2 recording (top five each)
const CONF={AFC:{BUF:195,JAX:470,CIN:480,KC:490,DEN:750},NFC:{SF:180,CHI:420,LAR:700,MIN:900,DET:1000}};
// ---------- bracket ----------
function bracketFor(R,bits){
  const M=[],champs={};let i=0;
  for(const c of ["AFC","NFC"]){const s=R.seeds[c],sd=t=>s.indexOf(t)+1;
    const play=(x,y,rd)=>{const hi=sd(x)<sd(y)?x:y,lo=hi==x?y:x;const w=bits[i]=="1"?lo:hi;M.push({c,rd,a:hi,b:lo,w,i});i++;return w};
    const wc=[play(s[1],s[6],"Wild card"),play(s[2],s[5],"Wild card"),play(s[3],s[4],"Wild card")];
    const rem=[s[0],...wc].sort((x,y)=>sd(x)-sd(y));
    const d1=play(rem[0],rem[3],"Divisional"),d2=play(rem[1],rem[2],"Divisional");
    champs[c]=play(d1,d2,"Conference")}
  const sb=bits[12]=="1"?champs.NFC:champs.AFC;M.push({c:"SB",rd:"Super Bowl",a:champs.AFC,b:champs.NFC,w:sb,i:12});
  return {M,champs,sb}}
function bracket(){
  const B=bracketFor(R,S.br);
  const mu=(m,showOdds)=>{const btn=(t,side)=>{const sd=m.c=="SB"?"":R.seeds[m.c].indexOf(t)+1;const odds=showOdds&&CONF[m.c]&&CONF[m.c][t]!=null?`<span class="o">${fo(CONF[m.c][t])}</span>`:"";
      return `<button class="${m.w==t?"w":""}" data-br="${m.i}" data-side="${side}" aria-pressed="${m.w==t}"><span class="sd">${sd}</span>${chip(t)}<span class="nmx">${nm(t)}</span>${odds}</button>`};
    return `<div class="mu">${btn(m.a,"0")}${btn(m.b,"1")}</div>`};
  for(const c of ["AFC","NFC"]){const ms=B.M.filter(m=>m.c==c);
    document.getElementById("br"+c).innerHTML=`<div class="rd"><h4>Wild card · ${nm(R.seeds[c][0])} on bye</h4>${ms.filter(m=>m.rd=="Wild card").map(m=>mu(m)).join("")}</div><div class="rd"><h4>Divisional</h4>${ms.filter(m=>m.rd=="Divisional").map(m=>mu(m)).join("")}</div><div class="rd"><h4>Conference title</h4>${mu(ms.find(m=>m.rd=="Conference"),true)}</div>`}
  document.getElementById("brSB").innerHTML=`<h4>Super Bowl</h4>${mu(B.M[12])}`;
  const cc=c=>{const w=B.champs[c],o=CONF[c][w],fav=Object.entries(CONF[c]).sort((a,b)=>imp(b[1])-imp(a[1]))[0];
    return `<div><span>${c} champion</span><b>${nm(w)}</b><small>${o!=null?`FanDuel ${fo(o)} · $10 → ${money(10*dec(o))}`:"FanDuel price not in the recording"}${w==fav[0]?" · also the book's favorite":` · book's favorite: ${nm(fav[0])} ${fo(fav[1])}`}</small></div>`};
  document.getElementById("champs").innerHTML=cc("AFC")+cc("NFC")+`<div><span>Super Bowl champion</span><b>${nm(B.sb)}</b><small>over ${nm(B.sb==B.champs.AFC?B.champs.NFC:B.champs.AFC)} · Super Bowl prices weren't in the recording</small></div>`;
}
// ---------- pick codes ----------
const B64="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function encode(p,br){const v=FUT.map(g=>{const x=p[g.id];return !x?0:x==g.a?1:x==g.h?2:3});let out="";for(let i=0;i<v.length;i+=3)out+=B64[(v[i]||0)*16+(v[i+1]||0)*4+(v[i+2]||0)];
  const bits=(br+"00000").slice(0,18);let b="";for(let i=0;i<18;i+=6)b+=B64[parseInt(bits.slice(i,i+6),2)];return `PM1.${out}.${b}`}
function decode(code){const m=String(code||"").replace(/\s+/g,"").match(/^PM1\.([A-Za-z0-9_-]{31})\.([A-Za-z0-9_-]{3})$/);if(!m)return null;
  const v=[];for(const ch of m[1]){const n=B64.indexOf(ch);v.push(n>>4&3,n>>2&3,n&3)}const p={};FUT.forEach((g,i)=>{const x=v[i];if(x==1)p[g.id]=g.a;else if(x==2)p[g.id]=g.h;else if(x==3)p[g.id]="T"});
  let bits="";for(const ch of m[2])bits+=B64.indexOf(ch).toString(2).padStart(6,"0");return {p,br:bits.slice(0,13)}}
// ---------- league ----------
let DB=null,USER=null,ME={id:null,owner:false,canWrite:null},SEASONS=[],META={},LSTATE="loading",LMSG={},CMPA="me",CMPB="owner",CWK=13,RMQ=null,CACHE=new Map();
const LOCK=new Set(["BUF","SF"]);
function cleanP(src){const p={};if(src&&typeof src=="object")for(const g of FUT){const v=src[g.id];if(v===g.a||v===g.h||v==="T")p[g.id]=v}return p}
function cleanSeason(id,d){if(!d)return null;const nick=(typeof d.nick=="string"?d.nick:"").trim().slice(0,24)||"Someone";return {id,nick,p:cleanP(d.p),br:/^[01]{13}$/.test(d.br||"")?d.br:BR0,at:typeof d.at=="number"?d.at:0,code:!!d.code}}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function ownerSeason(){return SEASONS.find(s=>s.id==META.ownerId)}
function mySeason(){return ME.id?SEASONS.find(s=>s.id==ME.id):null}
function stand(p){const key=JSON.stringify(p)+"|"+JSON.stringify(RESULTS);if(CACHE.has(key))return CACHE.get(key);const r=N.standings(games(p));if(CACHE.size>200)CACHE.clear();CACHE.set(key,r);return r}
function groupLine(g){if(!SEASONS.length)return "";let a=0,h=0,t=0;for(const s of SEASONS){const v=s.p[g.id];if(v==g.a)a++;else if(v==g.h)h++;else if(v=="T")t++}const n=a+h+t;if(!n)return "";
  return `<div class="grp"><span>Group (${n}):</span><span>${g.a} ${a}</span><span class="gb" aria-hidden="true"><i style="width:${a/n*100}%;background:${T[g.a][1]}"></i><i style="width:${t/n*100}%;background:var(--mute)"></i><i style="width:${h/n*100}%;background:${T[g.h][1]}"></i></span><span>${h} ${g.h}</span></div>`}
function bookIn(t){const m=MM[t];if(m&&m[0]!=null&&m[1]!=null){const a=imp(m[0]),b=imp(m[1]);return a/(a+b)}if(m&&m[0]!=null)return imp(m[0])/1.045;return LOCK.has(t)?.999:.002}
function boldness(R){let lg=0;const inP=new Set([...R.seeds.AFC,...R.seeds.NFC]);for(const t of N.ALL){const q=Math.min(.999,Math.max(.001,bookIn(t)));lg+=-Math.log10(inP.has(t)?q:1-q)}return lg}
function oneIn(lg){const x=Math.pow(10,lg);return x<1.05?"near certain":x<1000?`1 in ${Math.round(x)}`:x<1e6?`1 in ${(x/1e3).toFixed(x<1e4?1:0)}K`:x<1e9?`1 in ${(x/1e6).toFixed(1)}M`:`1 in ${(x/1e9).toFixed(1)}B`}
function upsets(p){return FUT.filter(g=>g.pa!=null&&p[g.id]&&p[g.id]!="T"&&p[g.id]!=g.fav).length}
function entries(){const list=SEASONS.map(s=>({...s,label:s.nick+(s.id==META.ownerId&&!/liam/i.test(s.nick)?" (Liam)":"")+(s.id==ME.id?" (you)":"")}));return list}
async function leagueInit(){
  const cu=window.claude&&typeof window.claude.use=="function";
  if(!cu){LSTATE="off";leagueRender();return}
  try{USER=await window.claude.use("user")}catch(e){USER=null}
  try{DB=await window.claude.use("db")}catch(e){DB=null}
  if(!DB){LSTATE="off";leagueRender();return}
  try{ME.id=USER?await USER.id():null}catch(e){}
  try{ME.owner=USER?((await USER.isOwner())??false):false}catch(e){}
  try{ME.canWrite=USER?await USER.can("data.write"):null}catch(e){}
  if(!ME.id)ME.canWrite=false;
  const timer=setTimeout(()=>{if(LSTATE=="loading"){LSTATE="slow";leagueRender()}},10000);
  DB.collection("seasons").onSnapshot(snap=>{SEASONS=snap.docs.filter(d=>d.exists).map(d=>cleanSeason(d.id,d.data())).filter(Boolean).sort((a,b)=>a.nick.localeCompare(b.nick));if(!snap.metadata.fromCache)clearTimeout(timer);LSTATE="ready";const me=mySeason();if(me&&!S.nick){S.nick=me.nick;save()}gamesView();leagueRender()},()=>{clearTimeout(timer);LSTATE="error";leagueRender()});
  DB.doc("league/results").onSnapshot(s=>{const d=s.exists?s.data():{};RESULTS=cleanP(d&&d.r);CACHE.clear();render()},()=>{});
  let wroteMeta=false;
  DB.doc("league/meta").onSnapshot(s=>{META=s.exists?(s.data()||{}):{};if(ME.owner&&ME.id&&META.ownerId!==ME.id&&!wroteMeta){wroteMeta=true;DB.doc("league/meta").set({ownerId:ME.id}).catch(()=>{})}leagueRender()},()=>{});
}
function setMsg(k,txt,cls){LMSG[k]={txt,cls};leagueRender()}
async function saveMine(){
  const nick=(document.getElementById("nick").value||"").trim().slice(0,24);if(!nick){setMsg("join","Add a name first so friends know whose season it is.","bad");return}
  S.nick=nick;save();if(!DB||!ME.id){setMsg("join","Couldn't reach the group board. Copy your code below and send it to Liam.","bad");return}
  setMsg("join","Saving…","");
  try{await DB.doc("seasons/"+ME.id).set({nick,p:{...S.p},br:S.br,at:Date.now()});setMsg("join","Saved. Your season is on the group board.","good")}
  catch(e){if(e&&e.code=="invalid_argument"){ME.canWrite=false;setMsg("join","That save didn't go through. Copy your code below and send it to Liam.","bad")}else if(e&&e.code=="quota_exceeded")setMsg("join","The group's storage is full. Tell Liam.","bad");else setMsg("join","Couldn't save just now. Try again in a moment.","bad")}}
async function addByCode(){const nick=(document.getElementById("cnick").value||"").trim().slice(0,24),dec=decode(document.getElementById("ccode").value);
  if(!nick){setMsg("add","Add the friend's name.","bad");return}if(!dec){setMsg("add","That code doesn't look right. It should start with PM1.","bad");return}
  const slug="c-"+nick.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40);
  try{await DB.doc("seasons/"+(slug.length>2?slug:"c-friend")).set({nick,p:dec.p,br:dec.br,at:Date.now(),code:true});setMsg("add",`Added ${nick}.`,"good");document.getElementById("ccode").value=""}catch(e){setMsg("add","Couldn't add that one. Try again.","bad")}}
async function setResult(gid,v){const next={...RESULTS};if(!v||next[gid]==v)delete next[gid];else next[gid]=v;RESULTS=next;CACHE.clear();render();
  RMQ=(RMQ||Promise.resolve()).then(()=>DB.doc("league/results").set({r:RESULTS})).catch(()=>setMsg("res","Couldn't save that result. Try again.","bad"))}
let RMV=null;
function leagueClick(b){const d=b.dataset;
  if(d.ltab){S.ltab=d.ltab;save();leagueRender();return true}
  if(b.id=="savemine"){saveMine();return true}
  if(b.id=="copycode"){const c=encode(S.p,S.br);try{navigator.clipboard.writeText(c).then(()=>setMsg("code","Copied. Text it to Liam or a friend.","good"),()=>setMsg("code","Copy is blocked here. Press and hold the code to copy it.","bad"))}catch(e){setMsg("code","Copy is blocked here. Press and hold the code to copy it.","bad")}return true}
  if(b.id=="loadcode"){const dcd=decode(document.getElementById("lcode").value);if(!dcd){setMsg("code","That code doesn't look right. It should start with PM1.","bad");return true}push();S.p=dcd.p;S.br=dcd.br;render({toast:true});setMsg("code","Loaded into your sandbox. Undo brings yours back.","good");return true}
  if(b.id=="addcode"){addByCode();return true}
  if(d.loadseason){const s=SEASONS.find(x=>x.id==d.loadseason);if(s){push();S.p={...s.p};S.br=s.br;render({toast:true});toast(`Loaded <b>${esc(s.nick)}</b>'s season. Undo brings yours back.`)}return true}
  if(d.rm){if(RMV!==d.rm){RMV=d.rm;leagueRender();return true}DB.doc("seasons/"+d.rm).delete().catch(()=>{});RMV=null;return true}
  if(d.cwk){CWK=+d.cwk;leagueRender();return true}
  if(d.res){setResult(d.res,d.v);return true}
  return false}
document.addEventListener("change",e=>{const t=e.target;if(t.id=="cmpa"){CMPA=t.value;leagueRender()}else if(t.id=="cmpb"){CMPB=t.value;leagueRender()}});
function seasonById(id){if(id=="me")return {id:"me",nick:"Your sandbox",p:S.p,br:S.br,label:"Your sandbox"};if(id=="liamrec")return {id:"liamrec",nick:"Liam (recording)",p:MINE,br:BR0,label:"Liam's recording"};if(id=="owner"){const o=ownerSeason();return o?{...o,label:/liam/i.test(o.nick)?o.nick:o.nick+" (Liam)"}:{id:"liamrec",nick:"Liam (recording)",p:MINE,br:BR0,label:"Liam's recording"}}const s=SEASONS.find(x=>x.id==id);return s?{...s,label:s.nick}:null}
function leagueRender(){
  const st=document.getElementById("lstat");if(!st)return;
  const keep={};for(const id of ["lcode","cnick","ccode"]){const el=document.getElementById(id);if(el)keep[id]=el.value}
  leagueDraw();
  for(const [id,v] of Object.entries(keep)){const el=document.getElementById(id);if(el&&v)el.value=v}}
function leagueDraw(){const st=document.getElementById("lstat");
  const n=SEASONS.length;
  st.textContent=LSTATE=="off"?"The group board is offline right now. You can still pick, bracket and copy a code to send Liam.":LSTATE=="loading"?"Connecting to the group…":LSTATE=="slow"?"The group board can't be reached right now. Your picks still work; try again in a bit.":LSTATE=="error"?"The group board stopped responding. Reload the page to reconnect.":n?`${n} season${n==1?"":"s"} saved. Everyone sees the same board, live.`:"No seasons saved yet. Be the first.";
  const mine=mySeason();const unsaved=mine&&(JSON.stringify(mine.p)!==JSON.stringify(S.p)||mine.br!==S.br);
  {const m3=document.getElementById("mb3");if(m3)m3.textContent=unsaved?"· not saved":""}
  const canTry=LSTATE=="ready"&&ME.id&&ME.canWrite!==false;
  const m=k=>LMSG[k]?`<p class="msg ${LMSG[k].cls}">${esc(LMSG[k].txt)}</p>`:"";
  document.getElementById("join").innerHTML=`<h3>Save your season</h3><p>${canTry?(mine?(unsaved?"You've changed picks since you last saved.":"Your saved season matches your picks."):"Pick a name and save. Friends see your field, bracket and bets."):"Saving here needs edit access to this page. If you don't have it, copy your code and send it to Liam."}</p>
    <div class="frm"><label for="nick" style="position:absolute;left:-9999px">Your name</label><input id="nick" maxlength="24" placeholder="Your name" value="${esc(S.nick||"")}"><button class="gbtn pri" id="savemine" ${canTry?"":"disabled"}>${mine?"Update my season":"Save to the group"}</button></div>${m("join")}`;
  const code=encode(S.p,S.br);
  document.getElementById("codes").innerHTML=`<h3>Pick code</h3><p>Your whole season and bracket in one line. Send it to anyone, or load someone else's.</p><div class="frm"><span class="code" id="mycode">${code}</span><button class="gbtn" id="copycode">Copy</button></div><div class="frm"><label for="lcode" style="position:absolute;left:-9999px">Paste a code</label><input id="lcode" placeholder="Paste a PM1 code"><button class="gbtn" id="loadcode">Load</button></div>${m("code")}`;
  const tabs=[["board","Leaderboard"],["in","Who's in"],["champ","Champions"],["cmp","Compare"],["bold","Boldest"]];
  document.getElementById("ltabs").innerHTML=tabs.map(([k,l])=>`<button class="lt" data-ltab="${k}" aria-pressed="${S.ltab==k}">${l}</button>`).join("");
  const E=entries(),v=document.getElementById("lview");
  const need=`<p class="empty">Once friends save seasons (or Liam adds their codes), this fills in.</p>`;
  if(S.ltab=="board"){const finals=FUT.filter(g=>RESULTS[g.id]);
    if(!finals.length){v.innerHTML=`<h3>Leaderboard</h3><p class="empty">Scores start when real games finish. Liam logs each final, and every saved season gets a point for each game it called right.</p>${E.length?`<table><thead><tr><th>Who</th><th class="r">Games called</th><th class="r">Upset picks</th><th>Super Bowl pick</th></tr></thead><tbody>${E.map(s=>`<tr><td>${esc(s.label)}</td><td class="r">${Object.keys(s.p).length}/${FUT.length}</td><td class="r">${upsets(s.p)}</td><td>${(()=>{const b=bracketFor(stand(s.p),s.br);return chip(b.sb)+" "+nm(b.sb)})()}</td></tr>`).join("")}</tbody></table>`:need}`}
    else{const rows=E.map(s=>{let c=0,tot=0;for(const g of finals){if(s.p[g.id]){tot++;if(s.p[g.id]==RESULTS[g.id])c++}}return {s,c,tot}});
      const fp=finals.filter(g=>g.pa!=null);const fc=fp.filter(g=>g.fav==RESULTS[g.id]).length;
      rows.sort((a,b)=>b.c-a.c||a.tot-b.tot);
      v.innerHTML=`<h3>Leaderboard · ${finals.length} final${finals.length==1?"":"s"}</h3><table><thead><tr><th>#</th><th>Who</th><th class="r">Right</th><th class="r">Hit rate</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.s.label)}</td><td class="r"><b>${r.c}</b>/${r.tot}</td><td class="r">${r.tot?Math.round(r.c/r.tot*100)+"%":"—"}</td></tr>`).join("")}<tr><td></td><td style="color:var(--mute)">ESPN FPI favorites (benchmark)</td><td class="r">${fc}/${fp.length}</td><td class="r">${fp.length?Math.round(fc/fp.length*100)+"%":"—"}</td></tr></tbody></table>`}}
  else if(S.ltab=="in"){if(!E.length){v.innerHTML=`<h3>Who's in</h3>${need}`}else{const Rs=E.map(s=>stand(s.p));const cnt={};for(const R2 of Rs)for(const t of [...R2.seeds.AFC,...R2.seeds.NFC])cnt[t]=(cnt[t]||0)+1;
      const rows=N.ALL.map(t=>({t,g:(cnt[t]||0)/E.length,b:bookIn(t)})).filter(r=>r.g>0||r.b>.02).sort((a,b)=>b.g-a.g||b.b-a.b);
      v.innerHTML=`<h3>Who's in: the group vs FanDuel</h3><p class="empty">Share of saved seasons with each team in the playoffs, next to the book's fair chance.</p><div style="overflow-x:auto"><table><thead><tr><th>Team</th><th>Group</th><th class="r">Book</th><th class="r">Gap</th></tr></thead><tbody>${rows.map(r=>{const gap=Math.round((r.g-r.b)*100);return `<tr><td style="white-space:nowrap">${chip(r.t)} ${nm(r.t)}</td><td><span class="hb"><span class="b"><i style="width:${r.g*100}%"></i></span>${cnt[r.t]||0}/${E.length}</span></td><td class="r">${Math.round(r.b*100)}%</td><td class="r"><span class="dif ${gap>=10?"pos":gap<=-10?"neg":""}">${gap>0?"+":""}${gap}</span></td></tr>`}).join("")}</tbody></table></div><p class="empty">Big plus gaps: the group likes a team more than FanDuel does. Those are the playoff bets the group would take.</p>`}}
  else if(S.ltab=="champ"){if(!E.length){v.innerHTML=`<h3>Champions</h3>${need}`}else{const cnt={sb:{},AFC:{},NFC:{}};for(const s of E){const b=bracketFor(stand(s.p),s.br);cnt.sb[b.sb]=(cnt.sb[b.sb]||0)+1;cnt.AFC[b.champs.AFC]=(cnt.AFC[b.champs.AFC]||0)+1;cnt.NFC[b.champs.NFC]=(cnt.NFC[b.champs.NFC]||0)+1}
      const blk=(title,o,c)=>`<div><h4>${title}</h4>${Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([t,k])=>`<div class="hb" style="margin:6px 0">${chip(t)}<span style="min-width:7em">${nm(t)}${c&&CONF[c][t]!=null?` <small style="color:var(--mute)">${fo(CONF[c][t])}</small>`:""}</span><span class="b"><i style="width:${k/E.length*100}%"></i></span><b>${k}</b></div>`).join("")}</div>`;
      v.innerHTML=`<h3>Champions</h3><div class="cmp">${blk("Super Bowl winner",cnt.sb)}${blk("AFC champion",cnt.AFC,"AFC")}</div><div class="cmp">${blk("NFC champion",cnt.NFC,"NFC")}<div></div></div>`}}
  else if(S.ltab=="cmp"){const opts=[["me","Your sandbox"],["liamrec","Liam's recording"],...E.map(s=>[s.id,s.label])];const sel=(id,cur)=>`<select id="${id}">${opts.map(([k,l])=>`<option value="${esc(k)}" ${k==cur||(cur=="owner"&&k==(META.ownerId&&ownerSeason()?META.ownerId:"liamrec"))?"selected":""}>${esc(l)}</option>`).join("")}</select>`;
    const A=seasonById(CMPA),B=seasonById(CMPB);
    if(!A||!B){v.innerHTML=`<h3>Compare</h3><p class="empty">Pick two seasons.</p>`}else{const RA=stand(A.p),RB=stand(B.p);const fa=new Set([...RA.seeds.AFC,...RA.seeds.NFC]),fb=new Set([...RB.seeds.AFC,...RB.seeds.NFC]);
      const dis=FUT.filter(g=>!RESULTS[g.id]&&A.p[g.id]&&B.p[g.id]&&A.p[g.id]!=B.p[g.id]);const ba=bracketFor(RA,A.br),bb=bracketFor(RB,B.br);
      const col=(R2,other,lab)=>`<div><h4>${esc(lab)}</h4>${["AFC","NFC"].map(c=>`<ol>${R2.seeds[c].map(t=>`<li class="${other.has(t)?"":"d"}">${nm(t)} <small style="color:var(--mute)">${rec(R2.S[t])}</small></li>`).join("")}</ol>`).join('<div style="height:8px"></div>')}</div>`;
      v.innerHTML=`<h3>Compare two seasons</h3><div class="frm">${sel("cmpa",CMPA)}<span style="color:var(--mute)">vs</span>${sel("cmpb",CMPB)}</div>
      <p class="empty">They disagree on <b>${dis.length}</b> game${dis.length==1?"":"s"}. Super Bowl: ${nm(ba.sb)} vs ${nm(bb.sb)}. Red teams make one field but not the other.</p>
      <div class="cmp">${col(RA,fb,A.label)}${col(RB,fa,B.label)}</div>
      ${dis.length?`<h4 style="margin:14px 0 4px">Where they split</h4><div>${dis.slice(0,24).map(g=>`<span class="pill">Wk${g.w} ${g.a}–${g.h}: ${A.p[g.id]=="T"?"tie":A.p[g.id]} vs ${B.p[g.id]=="T"?"tie":B.p[g.id]}</span>`).join("")}${dis.length>24?`<span class="pill">+${dis.length-24} more</span>`:""}</div>`:""}
      ${B.id!="me"&&B.id?`<div class="frm"><button class="gbtn" data-loadseason="${esc(B.id)}" ${SEASONS.find(x=>x.id==B.id)?"":"hidden"}>Load ${esc(B.nick)}'s season into my sandbox</button></div>`:""}`}}
  else if(S.ltab=="bold"){const list=[{label:"Your sandbox",p:S.p},...E];
    const rows=list.map(s=>({s,b:boldness(stand(s.p)),u:upsets(s.p)})).sort((a,b)=>b.b-a.b);
    v.innerHTML=`<h3>Boldest season</h3><p class="empty">How likely FanDuel thinks each exact 14-team playoff field is, treating teams as independent. Rough, but it ranks who's swinging hardest. Upset picks count games picked against ESPN's FPI favorite.</p><table><thead><tr><th>#</th><th>Who</th><th class="r">Book odds of this field</th><th class="r">Upset picks</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.s.label)}</td><td class="r"><b>${oneIn(r.b)}</b></td><td class="r">${r.u}</td></tr>`).join("")}</tbody></table>`}
  // commissioner
  const cm=document.getElementById("commish");
  if(!(ME.owner&&LSTATE=="ready")){cm.innerHTML="";return}
  const gs=FUT.filter(g=>g.w==CWK);
  cm.innerHTML=`<div class="lcard"><h3>Commissioner tools (only you see these)</h3><p>Log real finals as games end; everyone's board locks those games and the leaderboard scores them. Add friends who can't save by pasting their code.</p>
  <div class="frm"><label for="cnick" style="position:absolute;left:-9999px">Friend's name</label><input id="cnick" maxlength="24" placeholder="Friend's name"><label for="ccode" style="position:absolute;left:-9999px">Friend's code</label><input id="ccode" placeholder="Their PM1 code"><button class="gbtn pri" id="addcode">Add to group</button></div>${m("add")}
  <h4 style="margin:16px 0 6px">Log finals</h4><div class="weeks">${[13,14,15,16,17,18].map(w=>{const k=FUT.filter(g=>g.w==w&&RESULTS[g.id]).length,t=FUT.filter(g=>g.w==w).length;return `<button class="wk" data-cwk="${w}" aria-pressed="${CWK==w}">Week ${w}<small>${k}/${t} final</small></button>`}).join("")}</div>
  <div class="cg">${gs.map(g=>{const r=RESULTS[g.id];return `<div class="cgm"><button class="${r==g.a?"on":""}" data-res="${g.id}" data-v="${g.a}">${g.a} won</button><button class="${r==g.h?"on":""}" data-res="${g.id}" data-v="${g.h}">${g.h} won</button><button class="${r=="T"?"on":""}" data-res="${g.id}" data-v="T">Tie</button><button data-res="${g.id}" data-v="" ${r?"":"disabled"}>Clear</button></div>`}).join("")}</div>${m("res")}
  <h4 style="margin:16px 0 6px">Saved seasons</h4>${SEASONS.length?SEASONS.map(s=>`<div class="frm" style="margin-top:4px"><span style="flex:1">${esc(s.nick)}${s.code?" · added by code":""}${s.id==META.ownerId?" · you":""}</span><button class="gbtn" data-rm="${esc(s.id)}">${RMV==s.id?"Tap again to remove":"Remove"}</button></div>`).join(""):`<p class="empty">None yet.</p>`}</div>`;
}

document.addEventListener("input",e=>{if(e.target.id=="nick"){S.nick=e.target.value.slice(0,24);save()}});
