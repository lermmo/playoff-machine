// NFL standings + tiebreakers. Works in browser (window.NFL) and node (module.exports).
(function(root){
const DIVS={"AFC East":["BUF","MIA","NE","NYJ"],"AFC North":["BAL","CIN","CLE","PIT"],"AFC South":["HOU","IND","JAX","TEN"],"AFC West":["DEN","KC","LAC","LV"],"NFC East":["DAL","NYG","PHI","WSH"],"NFC North":["CHI","DET","GB","MIN"],"NFC South":["ATL","CAR","NO","TB"],"NFC West":["ARI","LAR","SEA","SF"]};
const DIV={},CONF={};for(const [d,ts] of Object.entries(DIVS))for(const t of ts){DIV[t]=d;CONF[t]=d.slice(0,3)}
const ALL=Object.keys(DIV);

// games: [{a,h,r}] where r = winner abbr, "T" for tie, or null (undecided). Undecided games are ignored.
function build(games){
  const S={};for(const t of ALL)S[t]={t,w:0,l:0,tie:0,dw:0,dl:0,dt:0,cw:0,cl:0,ct:0,res:[],pd:0};
  for(const g of games){if(!g.r)continue;
    for(const [me,op] of [[g.a,g.h],[g.h,g.a]]){const s=S[me];const o=g.r=="T"?"t":g.r==me?"w":"l";
      if(o=="w")s.w++;else if(o=="l")s.l++;else s.tie++;
      if(DIV[me]==DIV[op]){if(o=="w")s.dw++;else if(o=="l")s.dl++;else s.dt++}
      if(CONF[me]==CONF[op]){if(o=="w")s.cw++;else if(o=="l")s.cl++;else s.ct++}
      s.res.push({op,o});
      if(g.as!=null){s.pd+=(me==g.a?g.as-g.hs:g.hs-g.as)}}}
  for(const t of ALL){const s=S[t];s.pct=pct(s.w,s.l,s.tie);s.dpct=pct(s.dw,s.dl,s.dt);s.cpct=pct(s.cw,s.cl,s.ct)}
  for(const t of ALL){const s=S[t];let vw=0,vg=0,ow=0,og=0;
    for(const r of s.res){const o=S[r.op];const n=o.w+o.l+o.tie,ww=o.w+o.tie/2;ow+=ww;og+=n;if(r.o=="w"){vw+=ww;vg+=n}else if(r.o=="t"){vw+=ww/2;vg+=n/2}}
    s.sov=vg?vw/vg:0;s.sos=og?ow/og:0}
  return S}
function pct(w,l,t){const n=w+l+t;return n?(w+t/2)/n:0}
function recVs(S,t,opps){let w=0,l=0,ti=0,n=0;for(const r of S[t].res)if(opps.includes(r.op)){n++;if(r.o=="w")w++;else if(r.o=="l")l++;else ti++}return {p:pct(w,l,ti),n,w,l,ti}}
function commonOpps(S,group){let sets=group.map(t=>new Set(S[t].res.map(r=>r.op)));let c=[...sets[0]].filter(o=>sets.every(s=>s.has(o))&&!group.includes(o));return c}
const EPS=1e-9;
function keepMax(group,f){const v=group.map(f),m=Math.max(...v);return group.filter((t,i)=>v[i]>m-EPS)}

// returns {team, why}
function breakTie(S,group,mode){
  if(group.length==1)return {team:group[0],why:null};
  const two=group.length==2;
  const steps=[];
  if(mode=="div"){
    steps.push(["head-to-head",g=>recVs(S,g[0],g).n?keepMax(g,t=>recVs(S,t,g.filter(x=>x!=t)).p):g]);
    steps.push(["division record",g=>keepMax(g,t=>S[t].dpct)]);
    steps.push(["common games",g=>{const c=commonOpps(S,g);return keepMax(g,t=>recVs(S,t,c).p)}]);
    steps.push(["conference record",g=>keepMax(g,t=>S[t].cpct)]);
  }else{
    steps.push(["head-to-head",g=>{
      if(two){const r=recVs(S,g[0],[g[1]]);if(!r.n)return g;return keepMax(g,t=>recVs(S,t,g.filter(x=>x!=t)).p)}
      for(const t of g){const others=g.filter(x=>x!=t);if(others.every(o=>{const r=recVs(S,t,[o]);return r.n&&r.w==r.n}))return [t]}
      for(const t of g){const others=g.filter(x=>x!=t);if(others.every(o=>{const r=recVs(S,t,[o]);return r.n&&r.l==r.n}))return others}
      return g}]);
    steps.push(["conference record",g=>keepMax(g,t=>S[t].cpct)]);
    steps.push(["common games",g=>{const c=commonOpps(S,g);const ok=g.every(t=>recVs(S,t,c).n>=4);return ok?keepMax(g,t=>recVs(S,t,c).p):g}]);
  }
  steps.push(["strength of victory",g=>keepMax(g,t=>S[t].sov)]);
  steps.push(["strength of schedule",g=>keepMax(g,t=>S[t].sos)]);
  steps.push(["coin flip",g=>{const k=keepMax(g,t=>S[t].pd);return [k.sort()[0]]}]);
  for(const [name,f] of steps){const k=f(group);
    if(k.length==1)return {team:k[0],why:name};
    if(k.length<group.length){const r=breakTie(S,k,mode);return {team:r.team,why:r.why||name}}}
  return {team:group.sort()[0],why:"coin flip"}}

// order a list of teams; mode div = all same division, wc = mixed
function order(S,teams,mode,notes){
  const out=[];let rest=[...teams];
  while(rest.length){
    const best=Math.max(...rest.map(t=>S[t].pct));
    let tied=rest.filter(t=>S[t].pct>best-EPS);
    let pick,why=null;
    if(tied.length==1)pick=tied[0];
    else if(mode=="div"){const r=breakTie(S,tied,"div");pick=r.team;why=r.why}
    else{
      // reduce to best club per division first
      const reps=[],byD={};for(const t of tied)(byD[DIV[t]]=byD[DIV[t]]||[]).push(t);
      for(const ts of Object.values(byD)){if(ts.length==1)reps.push(ts[0]);else{const r=order(S,ts,"div",null)[0];reps.push(r)}}
      if(reps.length==1){pick=reps[0];why="division tiebreak"}else{const r=breakTie(S,reps,"wc");pick=r.team;why=r.why}
    }
    if(notes&&why)notes[pick]={why,over:tied.filter(t=>t!=pick)};
    out.push(pick);rest=rest.filter(t=>t!=pick)}
  return out}

function standings(games){
  const S=build(games),seeds={},divOrder={},notes={};
  for(const [d,ts] of Object.entries(DIVS)){const n={};divOrder[d]=order(S,ts,"div",n);for(const k in n)notes[k]=Object.assign({ctx:"div"},n[k])}
  for(const c of ["AFC","NFC"]){
    const winners=Object.keys(DIVS).filter(d=>d.startsWith(c)).map(d=>divOrder[d][0]);
    const n1={};const top=order(S,winners,"wc",n1);
    const others=ALL.filter(t=>CONF[t]==c&&!winners.includes(t));
    const n2={};const wc=order(S,others,"wc",n2);
    for(const k in n1)notes[k+"_seed"]=Object.assign({ctx:"seed"},n1[k]);
    for(const k in n2)notes[k+"_wc"]=Object.assign({ctx:"wc"},n2[k]);
    seeds[c]=[...top,...wc.slice(0,3)];
    seeds[c+"_rest"]=wc.slice(3);
  }
  return {S,seeds,divOrder,notes}}

const api={DIVS,DIV,CONF,ALL,build,standings,pct};
if(typeof module!="undefined")module.exports=api;else root.NFL=api;
})(typeof window!="undefined"?window:globalThis);
