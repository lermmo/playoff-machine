(function(){
// Stand-in for Claude's artifact storage, backed by /api/db on Vercel.
const q=new URLSearchParams(location.search);
if(q.get("key")){try{localStorage.setItem("pm-key",q.get("key"))}catch(e){}q.delete("key");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:"")+location.hash)}
const KEY=(()=>{try{return localStorage.getItem("pm-key")||""}catch(e){return""}})();
let UID=(()=>{try{let u=localStorage.getItem("pm-uid");if(!u){u="u"+Math.random().toString(36).slice(2,12);localStorage.setItem("pm-uid",u)}return u}catch(e){return"u"+Math.random().toString(36).slice(2,12)}})();
let OWNER=null,DOCS={},LOADED=false;const L=new Set();
const meta={fromCache:false,hasPendingWrites:false};
async function pull(){try{const r=await fetch("/api/db",{cache:"no-store"});if(!r.ok)throw 0;const j=await r.json();DOCS=j.docs||{};LOADED=true;for(const f of L)f()}catch(e){if(!LOADED)for(const f of L)f(true)}}
async function whoami(){if(OWNER!==null)return OWNER;if(!KEY)return OWNER=false;try{const r=await fetch("/api/db",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({op:"whoami",key:KEY})});OWNER=!!(await r.json()).owner}catch(e){OWNER=false}if(OWNER)UID="owner";return OWNER}
async function post(body){const r=await fetch("/api/db",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...body,uid:UID,key:KEY})});if(!r.ok){let j={};try{j=await r.json()}catch(e){}throw{code:j.error||"unavailable"}}}
let timer=null;function start(){if(timer)return;pull();timer=setInterval(()=>{if(!document.hidden)pull()},12000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)pull()})}
const snapDoc=p=>({id:p.split("/").pop(),exists:p in DOCS,data:()=>DOCS[p],metadata:meta});
function docRef(path){return{path,id:path.split("/").pop(),
 get:async()=>{await pull();return snapDoc(path)},
 set:async d=>{await post({op:"set",path,data:d});DOCS[path]=JSON.parse(JSON.stringify(d));for(const f of L)f();pull()},
 delete:async()=>{await post({op:"delete",path});delete DOCS[path];for(const f of L)f();pull()},
 onSnapshot:(next,err)=>{const f=bad=>{if(bad){err&&err({code:"unavailable"});return}next(snapDoc(path))};L.add(f);if(LOADED)setTimeout(f,0);start();return()=>L.delete(f)}}}
function colRef(path){const n=path.split("/").length+1;return{path,doc:id=>docRef(path+"/"+id),
 onSnapshot:(next,err)=>{const f=bad=>{if(bad){err&&err({code:"unavailable"});return}const docs=Object.keys(DOCS).filter(k=>k.startsWith(path+"/")&&k.split("/").length==n).map(snapDoc);next({docs,size:docs.length,empty:!docs.length,metadata:meta,docChanges:()=>[]})};L.add(f);if(LOADED)setTimeout(f,0);start();return()=>L.delete(f)}}}
const db={doc:docRef,collection:colRef};
const user={id:async()=>{await whoami();return UID},isOwner:whoami,can:async()=>true,canEdit:whoami};
window.claude={use:async n=>n=="db"?db:n=="user"?user:null};
})();
