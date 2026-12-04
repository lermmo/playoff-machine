// FanDuel conference winner prices from the Dec 2 recording (top five each). Replaced by live prices from /api/odds when available.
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
const isDec=i=>S.brt[i]=="1";
function brReady(i){if(i==12)return isDec(5)&&isDec(11);const b=i<6?0:6,k=i-b;if(k<3)return true;if(k<5)return isDec(b)&&isDec(b+1)&&isDec(b+2);return isDec(b+3)&&isDec(b+4)}
function brDownstream(i){if(i==12)return [];const b=i<6?0:6,k=i-b;return k<3?[b+3,b+4,b+5,12]:k<5?[b+5,12]:[12]}
const brDone=()=>S.brt.split("").filter(x=>x=="1").length;
function bracket(){
  const B=bracketFor(R,S.br);
  const mu=(m,odds)=>{if(!brReady(m.i))return `<div class="mu wait">${m.rd=="Super Bowl"?"Finish both conference titles first":m.rd=="Conference"?"Pick the divisional round first":"Pick all three wild card games first"}</div>`;
    const d=isDec(m.i);const btn=(t,side)=>{const sd=m.c=="SB"?(t==m.a?"AFC":"NFC"):R.seeds[m.c].indexOf(t)+1;const o=odds&&CONF[m.c]&&CONF[m.c][t]!=null?`<span class="o">${fo(CONF[m.c][t])}</span>`:"";
      return `<button class="${!d?"u":m.w==t?"w":"l"}" data-br="${m.i}" data-side="${side}" aria-pressed="${d&&m.w==t}"><span class="sd">${sd}</span>${chip(t)}<span class="nmx">${nm(t)}</span>${o}</button>`};
    return `<div class="mu">${btn(m.a,"0")}${btn(m.b,"1")}</div>`};
  const c=S.bconf,ms=B.M.filter(m=>m.c==c);
  document.querySelectorAll("[data-bconf]").forEach(b=>{const o=b.dataset.bconf=="AFC"?5:11;b.setAttribute("aria-pressed",b.dataset.bconf==c);b.innerHTML=b.dataset.bconf+(isDec(o)?" ✓":"")});
  document.getElementById("brConf").innerHTML=`<h4>Wild card <small>${nm(R.seeds[c][0])} rest this week</small></h4>${ms.filter(m=>m.rd=="Wild card").map(m=>mu(m)).join("")}<h4>Divisional</h4>${ms.filter(m=>m.rd=="Divisional").map(m=>mu(m)).join("")}<h4>${c} title <small>odds to win it</small></h4>${mu(ms.find(m=>m.rd=="Conference"),true)}`;
  document.getElementById("brSB").innerHTML=`<h4>Super Bowl</h4>${mu(B.M[12])}`;
  const k=brDone(),ch=document.getElementById("champ");
  if(isDec(12)){const lose=B.sb==B.champs.AFC?B.champs.NFC:B.champs.AFC;
    const px=c=>{const w=B.champs[c],o=CONF[c][w];return `${c}: <b>${nm(w)}</b> ${o!=null?`<span>${fo(o)}</span>`:`<span>(no price)</span>`}`};
    ch.innerHTML=`<span class="k">Your Super Bowl champ</span><div class="cw">${chip(B.sb)}<b>${nm(B.sb)}</b></div><p>over the ${nm(lose)}</p><p class="cpx">${px("AFC")}<br>${px("NFC")}</p>`}
  else ch.innerHTML=`<span class="k">Your Super Bowl champ</span><div class="cw"><b>?</b></div><p>${k?`${k} of 13 games picked. Keep going.`:"Tap who wins each game, starting with the wild card round."}</p><div class="dots">${S.brt.split("").map(x=>`<i class="${x=="1"?"on":""}"></i>`).join("")}</div>`;
  return B}
function brTap(i,side){const arr=S.br.split(""),t=S.brt.split("");const changed=t[i]=="1"&&arr[i]!=side;arr[i]=side;t[i]="1";
  if(changed)for(const j of brDownstream(i)){t[j]="0";arr[j]="0"}
  S.br=arr.join("");S.brt=t.join("");bracket();bets();leagueRender();chrome();save();
  const B=bracketFor(R,S.br),o=S.bconf=="AFC"?5:11,other=S.bconf=="AFC"?"NFC":"AFC",oo=other=="AFC"?5:11;
  if(i==o&&!isDec(oo)){toast(`${nm(B.champs[S.bconf])} win the ${S.bconf}. Now the ${other}.`,false);setTimeout(()=>{S.bconf=other;bracket();save();document.getElementById("champ").scrollIntoView({behavior:"smooth"})},700)}
  else if(i==o&&isDec(oo)&&!isDec(12)){setTimeout(()=>document.getElementById("brSB").scrollIntoView({behavior:"smooth",block:"center"}),150)}
  else if(i==12){toast(`${nm(B.sb)} win it all. Next, see your bets.`,false);document.getElementById("champ").scrollIntoView({behavior:"smooth"})}}
// ---------- pick codes ----------
const B64="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function encode(p,br){const v=FUT.map(g=>{const x=p[g.id];return !x?0:x==g.a?1:x==g.h?2:3});let out="";for(let i=0;i<v.length;i+=3)out+=B64[(v[i]||0)*16+(v[i+1]||0)*4+(v[i+2]||0)];
  const bits=(br+"00000").slice(0,18);let b="";for(let i=0;i<18;i+=6)b+=B64[parseInt(bits.slice(i,i+6),2)];return `PM1.${out}.${b}`}
function decode(code){const m=String(code||"").replace(/\s+/g,"").match(/^PM1\.([A-Za-z0-9_-]{31})\.([A-Za-z0-9_-]{3})$/);if(!m)return null;
  const v=[];for(const ch of m[1]){const n=B64.indexOf(ch);v.push(n>>4&3,n>>2&3,n&3)}const p={};FUT.forEach((g,i)=>{const x=v[i];if(x==1)p[g.id]=g.a;else if(x==2)p[g.id]=g.h;else if(x==3)p[g.id]="T"});
  let bits="";for(const ch of m[2])bits+=B64.indexOf(ch).toString(2).padStart(6,"0");return {p,br:bits.slice(0,13)}}
// ---------- league ----------
let DB=null,USER=null,ME={id:null,owner:false,canWrite:null},SEASONS=[],META={},LSTATE="loading",LMSG={},CMPA="me",CMPB="owner",CWK=13,RMQ=null,CACHE=new Map(),RENAME=false,ALLSPLIT=false;
const LOCK=new Set(["BUF","SF"]);
function cleanP(src){const p={};if(src&&typeof src=="object")for(const g of FUT){const v=src[g.id];if(v===g.a||v===g.h||v==="T")p[g.id]=v}return p}
function cleanSeason(id,d){if(!d)return null;const nick=(typeof d.nick=="string"?d.nick:"").trim().slice(0,24)||"Someone";return {id,nick,p:cleanP(d.p),br:/^[01]{13}$/.test(d.br||"")?d.br:BR0,at:typeof d.at=="number"?d.at:0,code:!!d.code}}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function ownerSeason(){return SEASONS.find(s=>s.id==META.ownerId)}
function mySeason(){return ME.id?SEASONS.find(s=>s.id==ME.id):null}
function stand(p){const key=JSON.stringify(p)+"|"+JSON.stringify(RESULTS);if(CACHE.has(key))return CACHE.get(key);const r=N.standings(games(p));if(CACHE.size>200)CACHE.clear();CACHE.set(key,r);return r}
const fieldOf=R2=>new Set([...R2.seeds.AFC,...R2.seeds.NFC]);
function agreeLine(g,pick){if(!pick||!SEASONS.length)return "";const o=SEASONS.filter(s=>s.id!=ME.id&&s.p[g.id]);if(!o.length)return "";const k=o.filter(s=>s.p[g.id]==pick).length;
  const n=o.length,ag=o.filter(s=>s.p[g.id]==pick).map(s=>esc(s.nick));if(n<=3)return `<p class="agree">${!k?(n==1?`${esc(o[0].nick)} picked the other side`:"No friends agree"):k==1?`${ag[0]} agrees`:k==2?`${ag[0]} and ${ag[1]} agree`:`${ag.join(", ")} agree`}</p>`;const t=k==n?(n==1?"Your friend agrees":`All ${n} friends agree`):k==0?(n==1?"Your friend picked the other side":`None of ${n} friends agree`):`${k} of ${n} friends agree`;return `<p class="agree">${t}</p>`}
function bookIn(t){const m=MM[t];if(m&&m[0]!=null&&m[1]!=null){const a=imp(m[0]),b=imp(m[1]);return a/(a+b)}if(m&&m[0]!=null)return imp(m[0])/1.045;return LOCK.has(t)?.999:.002}
function boldness(R){let lg=0;const inP=fieldOf(R);for(const t of N.ALL){const q=Math.min(.999,Math.max(.001,bookIn(t)));lg+=-Math.log10(inP.has(t)?q:1-q)}return lg}
function oneIn(lg){const x=Math.pow(10,lg);return x<1.05?"near certain":x<1000?`1 in ${Math.round(x)}`:x<1e6?`1 in ${(x/1e3).toFixed(x<1e4?1:0)}K`:x<1e9?`1 in ${(x/1e6).toFixed(1)}M`:`1 in ${(x/1e9).toFixed(1)}B`}
const spice=(p,R2)=>boldness(R2)+upsets(p)/10;
function style(v){return v<SPICE[0]?["Mild","s-chalk"]:v<SPICE[1]?["Spicy","s-bold"]:["Wild","s-wild"]}
const SPICE=[3.5,7];
function upsets(p){return FUT.filter(g=>g.pa!=null&&p[g.id]&&p[g.id]!="T"&&p[g.id]!=g.fav).length}
function entries(){return SEASONS.map(s=>({...s,label:s.nick+(s.id==META.ownerId&&!/liam/i.test(s.nick)?" (Liam)":"")+(s.id==ME.id?" (you)":"")}))}
function finalsRank(){const finals=FUT.filter(g=>RESULTS[g.id]);if(!finals.length)return null;
  const rows=entries().map(s=>{let c=0,tot=0;for(const g of finals){if(s.p[g.id]){tot++;if(s.p[g.id]==RESULTS[g.id])c++}}return {s,c,tot}}).sort((a,b)=>b.c-a.c||a.tot-b.tot);rows.forEach(r=>{r.rk=rows.filter(x=>x.c>r.c).length+1;r.tie=rows.filter(x=>x.c==r.c).length>1});return {rows,finals}}
const ordn=n=>n+(n%100>10&&n%100<14?"th":["th","st","nd","rd"][n%10]||"th");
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
  DB.doc("league/results").onSnapshot(s=>{const d=s.exists?s.data():{};RESULTS=cleanP(d&&d.r);RLOADED=true;CACHE.clear();render()},()=>{});
  let wroteMeta=false;
  DB.doc("league/meta").onSnapshot(s=>{META=s.exists?(s.data()||{}):{};if(ME.owner&&ME.id&&META.ownerId!==ME.id&&!wroteMeta){wroteMeta=true;DB.doc("league/meta").set({ownerId:ME.id}).catch(()=>{})}leagueRender()},()=>{});
}
function setMsg(k,txt,cls){LMSG[k]={txt,cls};leagueRender()}
async function saveMine(){
  const el=document.getElementById("nick");const nick=((el?el.value:S.nick)||"").trim().slice(0,24);
  if(!nick){setMsg("join","Add your name first.","bad");const n=document.getElementById("nick");if(n)n.focus();return}
  if(!called()){setMsg("join","Make some picks first.","bad");return}
  S.nick=nick;save();if(!DB||!ME.id){setMsg("join","Can't reach the group right now. Copy your pick code below and send it to Liam.","bad");return}
  setMsg("join","Saving…","");
  try{await DB.doc("seasons/"+ME.id).set({nick,p:{...S.p},br:S.br,at:Date.now()});RENAME=false;LMSG.join=null;leagueRender();toast("Saved. You're on the board.",false);document.getElementById("join").scrollIntoView({block:"nearest",behavior:"smooth"})}
  catch(e){if(e&&e.code=="invalid_argument"){ME.canWrite=false;setMsg("join","That save didn't go through. Copy your pick code below and send it to Liam.","bad")}else if(e&&e.code=="quota_exceeded")setMsg("join","The group's storage is full. Tell Liam.","bad");else setMsg("join","Couldn't save. Try again in a moment.","bad")}}
async function addByCode(){const nick=(document.getElementById("cnick").value||"").trim().slice(0,24),dec=decode(document.getElementById("ccode").value);
  if(!nick){setMsg("add","Add the friend's name.","bad");return}if(!dec){setMsg("add","That code doesn't look right. It starts with PM1.","bad");return}
  const slug="c-"+nick.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40);
  try{await DB.doc("seasons/"+(slug.length>2?slug:"c-friend")).set({nick,p:dec.p,br:dec.br,at:Date.now(),code:true});setMsg("add",`Added ${nick}.`,"good");document.getElementById("ccode").value="";document.getElementById("cnick").value=""}catch(e){setMsg("add","Couldn't add that one. Try again.","bad")}}
async function setResult(gid,v){const next={...RESULTS};if(!v||next[gid]==v)delete next[gid];else next[gid]=v;RESULTS=next;CACHE.clear();render();
  RMQ=(RMQ||Promise.resolve()).then(()=>DB.doc("league/results").set({r:RESULTS})).catch(()=>setMsg("res","Couldn't save that result. Try again.","bad"))}
function shareLink(){const u=new URL(location.origin+location.pathname);u.searchParams.set("code",encode(S.p,S.br));if(S.nick)u.searchParams.set("from",S.nick.slice(0,24));return u.toString()}
async function shareMine(){const url=shareLink(),text="My NFL season on Playoff Machine. Tap to load it:";
  if(navigator.share){try{await navigator.share({title:"Playoff Machine",text,url});return}catch(e){if(e&&e.name=="AbortError")return}}
  try{await navigator.clipboard.writeText(text+" "+url);toast("Link copied. Paste it in the group chat.",false)}catch(e){setMsg("code","Copy is blocked here. Press and hold the code to copy it.","bad");document.getElementById("codesBox").open=true}}
let RMV=null,LDV=null;
function leagueClick(b){const d=b.dataset;
  if(d.ltab){S.ltab=d.ltab;save();leagueRender();return true}
  if(b.id=="savemine"){saveMine();return true}
  if(b.id=="rename"){RENAME=true;leagueRender();const n=document.getElementById("nick");if(n)n.focus();return true}
  if(b.id=="share"){shareMine();return true}
  if(b.id=="allsplit"){ALLSPLIT=true;leagueRender();return true}
  if(b.id=="copycode"){const c=encode(S.p,S.br);try{navigator.clipboard.writeText(c).then(()=>setMsg("code","Copied.","good"),()=>setMsg("code","Copy is blocked here. Press and hold the code to copy it.","bad"))}catch(e){setMsg("code","Copy is blocked here. Press and hold the code to copy it.","bad")}return true}
  if(b.id=="loadcode"){const dcd=decode(document.getElementById("lcode").value);if(!dcd){setMsg("code","That code doesn't look right. It starts with PM1.","bad");return true}push();S.p=dcd.p;S.br=dcd.br;S.brt="1111111111111";document.getElementById("lcode").value="";render();toast("Loaded into your picks.");setMsg("code","Loaded. Undo brings yours back.","good");return true}
  if(b.id=="addcode"){addByCode();return true}
  if(d.cmpwith){S.ltab="cmp";CMPA="me";CMPB=d.cmpwith;ALLSPLIT=false;save();leagueRender();document.getElementById("ltabs").scrollIntoView({block:"start",behavior:"smooth"});return true}
  if(d.loadseason){const s=SEASONS.find(x=>x.id==d.loadseason);if(s&&LDV!==s.id){LDV=s.id;leagueRender();return true}LDV=null;if(s){push();S.p={...s.p};S.br=s.br;S.brt="1111111111111";render();toast(`Loaded ${esc(s.nick)}'s season.`)}return true}
  if(d.rm){if(RMV!==d.rm){RMV=d.rm;leagueRender();return true}DB.doc("seasons/"+d.rm).delete().catch(()=>{});RMV=null;return true}
  if(d.cwk){CWK=+d.cwk;leagueRender();return true}
  if(d.res!=null){setResult(d.res,d.v);return true}
  return false}
document.addEventListener("change",e=>{const t=e.target;if(t.id=="cmpa"){CMPA=t.value;ALLSPLIT=false;leagueRender()}else if(t.id=="cmpb"){CMPB=t.value;ALLSPLIT=false;leagueRender()}});
function seasonById(id){if(id=="me")return {id:"me",nick:"You",p:S.p,br:S.br,label:"You"};if(id=="liamrec")return {id:"liamrec",nick:"Liam's original",p:MINE,br:BR0,label:"Liam's original"};if(id=="owner"){const o=ownerSeason();return o&&o.id!=ME.id?{...o,label:o.nick}:{id:"liamrec",nick:"Liam's original",p:MINE,br:BR0,label:"Liam's original"}}const s=SEASONS.find(x=>x.id==id);return s?{...s,label:s.id==ME.id?s.nick+" (saved)":s.nick}:null}
function leagueRender(){
  const st=document.getElementById("lstat");if(!st)return;
  const keep={};for(const id of ["lcode","cnick","ccode","nick"]){const el=document.getElementById(id);if(el)keep[id]=el.value}
  const ae=document.activeElement,aid=ae&&ae.id,sel=ae&&ae.selectionStart!=null?[ae.selectionStart,ae.selectionEnd]:null;
  leagueDraw();
  for(const [id,v] of Object.entries(keep)){const el=document.getElementById(id);if(el&&v)el.value=v}
  if(aid&&document.activeElement!==document.getElementById(aid)){const el=document.getElementById(aid);if(el&&/INPUT|SELECT/.test(el.tagName)){el.focus();if(sel&&el.setSelectionRange)try{el.setSelectionRange(sel[0],sel[1])}catch(e){}}}
  chrome()}
const bars=(o,tot,c)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([t,k])=>`<div class="hb">${chip(t)}<span class="hn">${nm(t)}${c&&CONF[c][t]!=null?` <small>${fo(CONF[c][t])}</small>`:""}</span><span class="b"><i style="width:${k/tot*100}%"></i></span><b>${k}</b></div>`).join("");
function leagueDraw(){const st=document.getElementById("lstat");
  const n=SEASONS.length;
  st.textContent=LSTATE=="off"?"The group board is offline. Your picks still work.":LSTATE=="loading"?"Connecting to the group…":LSTATE=="slow"?"Can't reach the group right now. Your picks still work.":LSTATE=="error"?"Lost the group. Reload to reconnect.":n?`${n} season${n==1?"":"s"} saved. Everyone sees the same board.`:"No seasons saved yet. Be the first.";
  const mine=mySeason();const unsaved=mine&&(JSON.stringify(mine.p)!==JSON.stringify(S.p)||mine.br!==S.br);
  const canTry=LSTATE=="ready"&&ME.id&&ME.canWrite!==false;
  const m=k=>LMSG[k]&&LMSG[k].txt?`<p class="msg ${LMSG[k].cls}">${esc(LMSG[k].txt)}</p>`:"";
  const E=entries();const myR=R,myB=bracketFor(myR,S.br),myF=fieldOf(myR);
  const nameRow=`<div class="frm"><label for="nick" class="sr">Your name</label><input id="nick" maxlength="24" placeholder="Your name" autocomplete="nickname" value="${esc(S.nick||"")}"><button class="gbtn pri" id="savemine" ${canTry?"":"disabled"}>${mine?"Save":"Save my season"}</button></div>`;
  const J=document.getElementById("join");
  if(!mine){J.className="lcard";J.innerHTML=`<h3>Save your season</h3><p>${canTry?"Add your name so friends know it's yours.":"Saving isn't available here. Copy your pick code below and send it to Liam."}</p>${nameRow}${m("join")}`}
  else{const others=E.filter(s=>s.id!=ME.id);const fr=finalsRank();
    let rank="Scoring starts when real games finish.";if(fr){const r=fr.rows.find(r=>r.s.id==ME.id);if(r)rank=`${r.tie?"Tied for ":""}${ordn(r.rk)} of ${fr.rows.length} after ${fr.finals.length} final${fr.finals.length==1?"":"s"}`}
    let like=null;for(const s of others){let k=0;for(const g of FUT)if(S.p[g.id]&&s.p[g.id]==S.p[g.id])k++;if(!like||k>like.k)like={s,k}}
    const oF=others.map(s=>fieldOf(stand(s.p)));const only=others.length?[...myF].filter(t=>!oF.some(f=>f.has(t))):[];
    const bold=[...myF].sort((a,b)=>bookIn(a)-bookIn(b))[0];
    const lose=myB.sb==myB.champs.AFC?myB.champs.NFC:myB.champs.AFC;
    J.className="lcard done";
    J.innerHTML=`<p class="dk">✓ You're on the board</p><h3>${esc(mine.nick)}</h3><p>${rank}</p>
    <div class="dgrid"><div><span>Your champ</span>${isDec(12)?`<b>${chip(myB.sb)} ${nm(myB.sb)}</b><small>over the ${nm(lose)}</small>`:`<b>Not picked</b><small><button class="lnkb inl" data-step="bracket">Play the bracket</button></small>`}</div>
    ${others.length>=2?`<div><span>Most like you</span>${like?`<b>${esc(like.s.nick)}</b><small>${like.k} of ${FUT.length} picks the same</small>`:`<b>No one yet</b><small>Send the link to the group</small>`}</div>`:""}
    <div class="wide">${only.length?`<span>Only you have</span><b>${only.slice(0,3).map(nm).join(", ")} in</b><small>No one else has them in the playoffs</small>`:bookIn(bold)<.5?`<span>Your boldest call</span><b>${nm(bold)} in</b><small>FanDuel gives them ${Math.max(1,Math.round(bookIn(bold)*100))}%</small>`:`<span>Upset picks</span><b>${upsets(S.p)} of ${FUT.length}</b><small>Games you picked against the favorite</small>`}</div></div>
    ${unsaved?`<p class="warn">You changed picks since saving.</p><div class="frm"><button class="gbtn pri" id="savemine">Update my season</button></div>`:""}
    ${RENAME?nameRow:""}${m("join")}
    <div class="frm">${like?`<button class="gbtn" data-cmpwith="${esc(like.s.id)}">Compare with ${esc(like.s.nick)}</button>`:""}<button class="gbtn" id="share">Share my season</button>${RENAME?"":`<button class="lnkb" id="rename">Change name</button>`}</div>`}
  const code=encode(S.p,S.br);
  document.getElementById("codes").innerHTML=`<p>Your whole season in one line. Send it to anyone, or paste a friend's.</p><div class="frm"><span class="code" id="mycode">${code}</span><button class="gbtn" id="copycode">Copy</button></div><div class="frm"><label for="lcode" class="sr">Paste a code</label><input id="lcode" placeholder="Paste a PM1 code"><button class="gbtn" id="loadcode">Load</button></div>${m("code")}`;
  const tabs=[["board","Leaderboard"],["picks","Group picks"],["cmp","Compare"]];
  if(!tabs.some(t=>t[0]==S.ltab))S.ltab="board";
  document.getElementById("ltabs").innerHTML=tabs.map(([k,l])=>`<button class="lt" data-ltab="${k}" aria-pressed="${S.ltab==k}">${l}</button>`).join("");
  const v=document.getElementById("lview");
  const need=`<p class="empty">Fills in once friends save.</p>`;
  if(S.ltab=="board"){const fr=finalsRank();
    if(!fr){v.innerHTML=E.length?`<table><thead><tr><th>Who</th><th class="r">Picked</th><th>Champ</th><th class="r">Spice</th></tr></thead><tbody>${E.map(s=>{const R2=stand(s.p),b=bracketFor(R2,s.br),[sl,sc]=style(spice(s.p,R2));return `<tr><td>${esc(s.label)}</td><td class="r">${Object.keys(s.p).length}/${FUT.length}</td><td>${chip(b.sb)}</td><td class="r"><span class="sty ${sc}">${sl}</span></td></tr>`}).join("")}</tbody></table><p class="empty">Scores start when real games finish. Spice: how far your field strays from FanDuel's odds, plus how many underdogs you picked.</p>`:need}
    else{const fp=fr.finals.filter(g=>g.pa!=null),fc=fp.filter(g=>g.fav==RESULTS[g.id]).length;
      v.innerHTML=`<p class="empty">${fr.finals.length} real final${fr.finals.length==1?"":"s"} so far. One point per game called right.</p><table><thead><tr><th>#</th><th>Who</th><th class="r">Right</th><th class="r">Hit</th></tr></thead><tbody>${fr.rows.map(r=>`<tr class="${r.s.id==ME.id?"me":""}"><td>${r.rk}</td><td>${esc(r.s.label)}</td><td class="r"><b>${r.c}</b>/${r.tot}</td><td class="r">${r.tot?Math.round(r.c/r.tot*100)+"%":"-"}</td></tr>`).join("")}<tr class="bench"><td></td><td>ESPN favorites</td><td class="r">${fc}/${fp.length}</td><td class="r">${fp.length?Math.round(fc/fp.length*100)+"%":"-"}</td></tr></tbody></table>`}}
  else if(S.ltab=="picks"){if(!E.length){v.innerHTML=need}else{const cnt={sb:{},AFC:{},NFC:{}},inc={};for(const s of E){const R2=stand(s.p),b=bracketFor(R2,s.br);cnt.sb[b.sb]=(cnt.sb[b.sb]||0)+1;cnt.AFC[b.champs.AFC]=(cnt.AFC[b.champs.AFC]||0)+1;cnt.NFC[b.champs.NFC]=(cnt.NFC[b.champs.NFC]||0)+1;for(const t of fieldOf(R2))inc[t]=(inc[t]||0)+1}
      const rows=N.ALL.map(t=>({t,g:(inc[t]||0)/E.length,b:bookIn(t)})).filter(r=>r.g>0||r.b>.02).sort((a,b)=>b.g-a.g||b.b-a.b);
      v.innerHTML=`<h4>Super Bowl champ</h4>${bars(cnt.sb,E.length)}<div class="cmp2"><div><h4>AFC champ</h4>${bars(cnt.AFC,E.length,"AFC")}</div><div><h4>NFC champ</h4>${bars(cnt.NFC,E.length,"NFC")}</div></div>
      <h4>Who makes the playoffs</h4><p class="empty">How many friends have each team in, next to FanDuel's odds.</p>
      <table><thead><tr><th>Team</th><th class="r">Friends</th><th class="r">FanDuel</th></tr></thead><tbody>${rows.map(r=>{const gap=Math.round((r.g-r.b)*100);return `<tr><td class="nw">${chip(r.t)} ${nm(r.t)}</td><td class="r"><b>${inc[r.t]||0} of ${E.length}</b></td><td class="r">${Math.round(r.b*100)}%</td></tr>`}).join("")}</tbody></table>`}}
  else if(S.ltab=="cmp"){const opts=[["me","You"],["liamrec","Liam's original"],...E.map(s=>[s.id,s.id==ME.id?s.nick+" (your saved)":s.label])];
    const ownDef=ownerSeason()&&ownerSeason().id!=ME.id?META.ownerId:(E.find(s=>s.id!=ME.id)||{id:"liamrec"}).id;
    if(CMPB=="owner")CMPB=ownDef;
    const sel=(id,cur)=>`<select id="${id}" aria-label="${id=="cmpa"?"First season":"Second season"}">${opts.map(([k,l])=>`<option value="${esc(k)}" ${k==cur?"selected":""}>${esc(l)}</option>`).join("")}</select>`;
    const A=seasonById(CMPA),B=seasonById(CMPB);
    if(!A||!B){v.innerHTML=`<div class="frm">${sel("cmpa",CMPA)}${sel("cmpb",CMPB)}</div><p class="empty">Pick two seasons.</p>`}else{const RA=stand(A.p),RB=stand(B.p),fa=fieldOf(RA),fb=fieldOf(RB);
      const dis=FUT.filter(g=>!RESULTS[g.id]&&(A.p[g.id]||B.p[g.id])&&A.p[g.id]!=B.p[g.id]);const ba=bracketFor(RA,A.br),bb=bracketFor(RB,B.br);
      const an=A.id=="me"?"You":A.nick,bn=B.id=="me"?"You":B.nick;
      const oa=[...fa].filter(t=>!fb.has(t)),ob=[...fb].filter(t=>!fa.has(t));
      const pk=(s,g)=>{const x=s.p[g.id];return !x?`<span class="nopk">none</span>`:x=="T"?"tie":chip(x)};
      const seedT=c=>`<table class="ctab"><thead><tr><th>${c}</th><th>${esc(an)}</th><th>${esc(bn)}</th></tr></thead><tbody>${[0,1,2,3,4,5,6].map(i=>{const x=RA.seeds[c][i],y=RB.seeds[c][i];return `<tr class="${x==y?"":"df"}"><td>${i+1}</td><td class="${fb.has(x)?"":"only"}">${chip(x)} <small>${rec(RA.S[x])}</small></td><td class="${fa.has(y)?"":"only"}">${chip(y)} <small>${rec(RB.S[y])}</small></td></tr>`}).join("")}</tbody></table>`;
      v.innerHTML=`<div class="frm cmpsel">${sel("cmpa",CMPA)}<span>vs</span>${sel("cmpb",CMPB)}</div>
      <p class="csum">${dis.length?`Different picks on <b>${dis.length}</b> game${dis.length==1?"":"s"}.`:"Same picks on every game."} Super Bowl: <b>${nm(ba.sb)}</b> vs <b>${nm(bb.sb)}</b>.</p>
      ${oa.length?`<div class="cdiff"><div><span class="cl2">Only ${esc(an)}</span>${oa.map(chip).join(" ")}</div><div><span class="cl2">Only ${esc(bn)}</span>${ob.map(chip).join(" ")}</div></div>`:`<p class="empty">Same 14 playoff teams.</p>`}
      ${dis.length?`<h4>Where you split</h4><table class="splits"><thead><tr><th>Game</th><th>${esc(an)}</th><th>${esc(bn)}</th></tr></thead><tbody>${dis.slice(0,ALLSPLIT?999:10).map(g=>`<tr><td>Wk ${g.w} ${g.a} at ${g.h}</td><td>${pk(A,g)}</td><td>${pk(B,g)}</td></tr>`).join("")}</tbody></table>${dis.length>10&&!ALLSPLIT?`<div class="frm"><button class="gbtn" id="allsplit">Show all ${dis.length}</button></div>`:""}`:""}
      <h4>Playoff seeds</h4><div class="cmp2">${seedT("AFC")}${seedT("NFC")}</div>
      ${SEASONS.find(x=>x.id==B.id)&&B.id!=ME.id?`<div class="frm"><button class="gbtn" data-loadseason="${esc(B.id)}">${LDV==B.id?"Tap again. This replaces your picks.":`Load ${esc(B.nick)}'s picks into mine`}</button></div>`:""}`}}
  // commissioner
  const box=document.getElementById("commishBox"),cm=document.getElementById("commish");
  if(!(ME.owner&&LSTATE=="ready")){box.hidden=true;cm.innerHTML="";return}
  box.hidden=false;const nf=FUT.filter(g=>RESULTS[g.id]).length;document.getElementById("cmsum").textContent=`${nf} final${nf==1?"":"s"} logged`;
  const gs=FUT.filter(g=>g.w==CWK);
  cm.innerHTML=`<h4>Log finals</h4><p>Finals log themselves from ESPN. Tap one to fix it. A result locks the game for everyone and scores the leaderboard.</p><div class="weeks cweeks">${[13,14,15,16,17,18].map(w=>{const k=FUT.filter(g=>g.w==w&&RESULTS[g.id]).length,t=FUT.filter(g=>g.w==w).length;return `<button class="wk${k==t?" done":""}" data-cwk="${w}" aria-pressed="${CWK==w}">Wk ${w}<small>${k}/${t}</small></button>`}).join("")}</div>
  <div class="cg">${gs.map(g=>{const r=RESULTS[g.id];return `<div class="cgm"><button class="${r==g.a?"on":""}" data-res="${g.id}" data-v="${g.a}" aria-pressed="${r==g.a}">${g.a} won</button><button class="${r==g.h?"on":""}" data-res="${g.id}" data-v="${g.h}" aria-pressed="${r==g.h}">${g.h} won</button><button class="${r=="T"?"on":""}" data-res="${g.id}" data-v="T" aria-pressed="${r=="T"}">Tie</button></div>`}).join("")}</div>${m("res")}
  <h4>Add a friend by code</h4><div class="frm"><label for="cnick" class="sr">Friend's name</label><input id="cnick" maxlength="24" placeholder="Friend's name"><label for="ccode" class="sr">Friend's code</label><input id="ccode" placeholder="Their PM1 code"><button class="gbtn pri" id="addcode">Add</button></div>${m("add")}
  <h4>Saved seasons</h4>${SEASONS.length?SEASONS.map(s=>`<div class="srow"><span>${esc(s.nick)}${s.code?" <small>by code</small>":""}${s.id==META.ownerId?" <small>you</small>":""}</span><button class="gbtn" data-rm="${esc(s.id)}">${RMV==s.id?"Tap again to remove":"Remove"}</button></div>`).join(""):`<p class="empty">None yet.</p>`}`;
}
document.addEventListener("input",e=>{if(e.target.id=="nick"){S.nick=e.target.value.slice(0,24);save()}});
