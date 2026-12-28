"use strict";

// v0.6 – Districts, regional economy, procurement, and maritime activity.
// All figures are aggregated simulation estimates (no individual citizen agents).
const REGION_TYPES={
 housing:{name:"Kommunale utleieboliger",icon:"⌂",color:"#c1a788",base:5,cost:2100000,capacity:24,op:0,unit:"boliger"},
 cruise:{name:"Cruisekai",icon:"⚓",color:"#7aabba",base:65,cost:38000,capacity:2200,op:0,unit:"passasjerer/skip",coast:true},
 fishharbor:{name:"Fiskerihavn",icon:"⚓",color:"#6199a5",base:18,cost:45000,capacity:600,op:0,unit:"tonn/mnd.",coast:true},
 fishplant:{name:"Fiskeforedling",icon:"▤",color:"#9fb3ab",base:14,cost:28000,capacity:400,op:0,unit:"tonn/mnd."},
 cargoport:{name:"Godshavn",icon:"▧",color:"#879ba1",base:45,cost:11000,capacity:5000,op:0,unit:"tonn/mnd.",coast:true},
 airport:{name:"Regional flyplass",icon:"✈",color:"#9eabb7",base:170,cost:95000,capacity:1200,op:0,unit:"passasjerer/dag"}
};
Object.assign(TYPES,REGION_TYPES);
Object.assign(OPS_PROFILE,{housing:[.09,.066,.30,"welfare"],cruise:[.004,.071,.5,"traffic"],fishharbor:[.015,.068,.45,"economy"],fishplant:[.055,.071,.35,"economy"],cargoport:[.0018,.073,.5,"traffic"],airport:[.035,.081,.65,"traffic"]});
const PORT_TYPES=["cruise","fishharbor","fishplant","cargoport","airport"];
const REGION_LAYERS=[
 ["normal","Vanlig kart","Bygninger, veier og landskap"],["trust","Bydelstilfredshet","Rødt = misfornøyd, grønt = fornøyd"],["jobs","Arbeidsledighet","Rødt = mangel på tilgjengelige jobber"],["commute","Reisevei til jobb","Rødt = lang eller manglende forbindelse"],["transit","Kollektivdekning","Grønt = god tilgang til buss eller bane"],["housing","Boligpress","Rødt = boligmangel og høy husleie"],["schools","Skole og oppvekst","Grønt = god tilgjengelig kapasitet"],["traffic","Trafikkbelastning","Rødt = mye trafikk i forhold til kapasitet"],["utilities","Forsyning","Rødt = beregnet mangel på vann eller strøm"],["nature","Natur og nærmiljø","Grønt = mye grøntareal"],["tourism","Turisme","Blått = mange besøk og aktivitet"]
];
function regionalState(s=state){
 if(!s.region){
  const homes={};let total=0;
  for(let k=0;k<s.tiles.length;k++){let t=s.tiles[k];if(t.zone==="residential"&&t.level){const id=Math.floor((k%W)/SECTOR)+":"+Math.floor(Math.floor(k/W)/SECTOR);homes[id]=(homes[id]||0)+t.level;total+=t.level}}
  s.region={housingPerLevel:clamp(s.pop/Math.max(1,total)*1.08,30,4500),baseJobShares:Object.fromEntries(Object.entries(homes).map(([k,v])=>[k,v/Math.max(1,total)])),weights:{},history:{},last:{},news:[],requests:[],tenders:[],autoTender:"value",privateAuto:true,layer:"normal",lastStep:-1,seq:1};
 }
 return s.region
}
function regionWeight(id){return regionalState().weights[id]||1}
function housingLevel(a,s=state){return ["housing","studenthousing"].includes(a.type)?a.capacity*(a.type==="housing"?2.15:1)/regionalState(s).housingPerLevel:0}
function regionBaseShare(id,homes,total){const r=regionalState();return Object.keys(r.baseJobShares||{}).length?(r.baseJobShares[id]||0):homes/Math.max(1,total)}
let regionNetworkCache=null,regionSnapshotCache=null;
function invalidateRegion(){regionNetworkCache=null;regionSnapshotCache=null;serviceCache08.clear();emCache09.clear()}
function regionGraph(){
 if(regionNetworkCache?.state===state&&regionNetworkCache.month===state.month)return regionNetworkCache.value;
 const secs=SECTORS.filter(q=>state.progress.unlocked.includes(q.id)),ids=secs.map(q=>q.id),index=new Map(ids.map((id,i)=>[id,i])),N=ids.length;
 const byCell=new Int16Array(W*H).fill(-1),road=new Uint8Array(W*H),roads=Array(N).fill(0),homes=Array(N).fill(0),nearRoad=Array(N).fill(0),forest=Array(N).fill(0),land=Array(N).fill(0),transitHomes=Array(N).fill(0),roadQuality=Array(N).fill(0);
 const activeLinks=new Set(state.connections.filter(a=>a.active).map(a=>a.id)),distance=Array.from({length:N},(_,i)=>Array.from({length:N},(_,j)=>i===j?0:Infinity)),transit=distance.map(r=>r.slice()),edgeCount=distance.map(r=>r.map(()=>0));
 for(let k=0;k<W*H;k++){let x=k%W,y=Math.floor(k/W),i=index.get(sectorId(x,y));if(i===undefined)continue;byCell[k]=i;let t=state.tiles[k];
  if(t.terrain!=="water"){land[i]++;if(t.terrain==="forest"||(!t.asset&&!t.road&&!t.zone))forest[i]++}
  if(t.road&&t.road!=="pedestrian"&&(!["ferry","bridge","tunnel"].includes(t.road)||activeLinks.has(t.connection)||roadUsable(x,y))){road[k]=1;roads[i]++;roadQuality[i]+=t.road==="state"?2:t.road==="county"?1.5:1}
 }
 const nearStops=new Uint8Array(W*H);
 const served=new Set(state.routes.filter(r=>r.active&&state.month>=(r.openMonth||0)&&r.path?.length>1&&r.path.every(p=>road[cellKey(p)])).flatMap(r=>r.stops));
 const stops=state.stops.filter(s=>served.has(s.id)),stations=railState().lines.filter(l=>l.active&&l.status==="open"&&railStats(l).valid).flatMap(l=>l.stations);
 for(let s of [...stops,...stations])for(let y=Math.max(0,s.y-4);y<=Math.min(H-1,s.y+4);y++)for(let x=Math.max(0,s.x-4);x<=Math.min(W-1,s.x+4);x++)if(Math.abs(x-s.x)+Math.abs(y-s.y)<=4)nearStops[y*W+x]=1;
 for(let k=0;k<W*H;k++){let i=byCell[k];if(i<0)continue;let t=state.tiles[k];if(t.zone==="residential"&&t.level){homes[i]+=t.level;if(neighbors(k).some(n=>road[n]))nearRoad[i]+=t.level;if(nearStops[k])transitHomes[i]+=t.level}
  if(!road[k])continue;for(let n of [k%W<W-1?k+1:-1,k+W<W*H?k+W:-1])if(n>=0&&road[n]&&byCell[n]>=0&&byCell[n]!==i){let j=byCell[n];edgeCount[i][j]++;edgeCount[j][i]++}
 }
 // Component membership avoids treating two isolated road grids in a district as one connection.
 const comp=new Int32Array(W*H).fill(-1),components=Array.from({length:N},()=>new Map());let cid=0;
 for(let k=0;k<W*H;k++)if(road[k]&&comp[k]<0){let q=[k];comp[k]=cid;for(let h=0;h<q.length;h++){let p=q[h],i=byCell[p];components[i].set(cid,(components[i].get(cid)||0)+1);for(let n of neighbors(p))if(road[n]&&comp[n]<0){comp[n]=cid;q.push(n)}}cid++}
 const shared=(i,j)=>[...components[i].keys()].some(k=>components[j].has(k));
 for(let i=0;i<N;i++)for(let j=i+1;j<N;j++)if(edgeCount[i][j]&&shared(i,j)){let v=9+5/Math.min(4,edgeCount[i][j]);distance[i][j]=distance[j][i]=v}
 function transitLine(path,points,speed,wait){if(!path?.length||points.length<2)return;let poses=points.map(s=>({i:index.get(sectorId(s.x,s.y)),path:path.findIndex(p=>p.x===s.x&&p.y===s.y)})).filter(s=>s.i!==undefined&&s.path>=0);for(let a of poses)for(let b of poses)if(a.i!==b.i){let t=wait+Math.abs(a.path-b.path)*speed;transit[a.i][b.i]=Math.min(transit[a.i][b.i],t)}}
 for(let r of state.routes.filter(r=>r.active&&state.month>=(r.openMonth||0)&&r.path?.length>1&&r.stops.every(s=>served.has(s))&&r.path.every(p=>road[cellKey(p)])))transitLine(r.path,r.stops.map(id=>state.stops.find(s=>s.id===id)).filter(Boolean),r.express?.factor ? .32:.58,Math.max(4,24/Math.max(1,r.frequency)));
 for(let l of railState().lines.filter(l=>l.active&&l.status==="open"&&railStats(l).valid))transitLine(l.path,l.stations,l.type==="train"?.19:.32,Math.max(3,15/Math.max(1,l.frequency)));
 for(let k=0;k<N;k++)for(let i=0;i<N;i++)for(let j=0;j<N;j++){distance[i][j]=Math.min(distance[i][j],distance[i][k]+distance[k][j]);transit[i][j]=Math.min(transit[i][j],transit[i][k]+transit[k][j]+(i===k||j===k?0:3))}
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)if(i!==j&&!shared(i,j))distance[i][j]=Infinity;
 const value={secs,index,distance,transit,roads,roadQuality,homes,nearRoad,transitHomes,forest,land,byCell};
 regionNetworkCache={state,month:state.month,value};return value
}
// Matches workers first to jobs in their own district, then to reachable vacancies.
// Uses travel time (not straight-line distance); long journeys and disconnected islands reduce access.
function regionalLabor(m){
 let g=regionGraph(),list=m.districts,ds=new Map(list.map(d=>[d.id,d])),moves=[];
 for(let d of list){let i=g.index.get(d.id),coverage=g.homes[i]?g.transitHomes[i]/g.homes[i]:0;d.coverage=coverage;d.traffic=clamp((d.workers+d.jobs)/Math.max(500,g.roadQuality[i]*200)*(1-.35*coverage),0,3);d.local=Math.min(d.jobs,Math.round(d.workers*.975));d.incoming=0;d.outgoing=0;d.travelWork=0;d.travelWeighted=0;d.unemployed=d.workers-d.local;d.vacancies=Math.max(0,d.jobs-d.local);d.pendingWorkers=Math.max(0,Math.round(d.workers*.975)-d.local);d.destinations=[]}
 for(let a of list)for(let b of list)if(a!==b&&a.pendingWorkers&&b.vacancies){let i=g.index.get(a.id),j=g.index.get(b.id),roadTime=g.distance[i][j]*(1+Math.max(0,(a.traffic+b.traffic)/2-.65)*.32)+6,publicTime=g.transit[i][j]+6,minutes=Math.min(roadTime,publicTime);if(minutes<=65)moves.push({a,b,minutes,mode:publicTime<roadTime?"kollektiv":"vei"})}
 moves.sort((a,b)=>a.minutes-b.minutes);
 for(let {a,b,minutes,mode} of moves){let share=minutes>45?.55:minutes>30?.85:1,n=Math.min(Math.floor(a.pendingWorkers*share),b.vacancies);if(!n)continue;a.pendingWorkers-=n;a.unemployed-=n;a.outgoing+=n;b.incoming+=n;b.vacancies-=n;a.travelWeighted+=n*minutes;a.destinations.push({id:b.id,people:n,minutes:Math.round(minutes),mode})}
 for(let d of list){d.rate=d.workers?d.unemployed/d.workers:0;d.avgCommute=(d.local*7+d.travelWeighted)/Math.max(1,d.local+d.outgoing);d.accessibleJobs=d.jobs+list.filter(e=>e!==d&&Math.min(g.distance[g.index.get(d.id)][g.index.get(e.id)],g.transit[g.index.get(d.id)][g.index.get(e.id)])<50).reduce((n,e)=>n+e.jobs,0);d.destinations.sort((a,b)=>b.people-a.people)}
 // Retain city totals incl. minor rounding differences, and distinguish unavailable jobs.
 m.unemployed=Math.min(m.workforce,Math.max(Math.round(m.workforce*.025),list.reduce((n,d)=>n+d.unemployed,0)));m.rate=m.unemployed/Math.max(1,m.workforce);m.vacancies=Math.max(0,m.jobs-(m.workforce-m.unemployed));m.welfare=Math.round(m.unemployed*.30);m.cost=m.welfare*.0035;return m
}
function regionSnapshot(){
 if(regionSnapshotCache?.state===state&&regionSnapshotCache.month===state.month)return regionSnapshotCache.value;
 const r=regionalState(),g=regionGraph(),labor=laborMarket(),u=utilityStatus(),sea=maritimeForecast(),rows=[],assetGroups=new Map();
 for(let a of state.assets){let id=sectorId(a.x,a.y);if(!assetGroups.has(id))assetGroups.set(id,[]);assetGroups.get(id).push(a)}
 for(let sec of g.secs){let id=sec.id,i=g.index.get(id),l=labor.districts.find(d=>d.id===id)||{id,population:0,homes:0,workers:0,jobs:0,rate:0,coverage:0,traffic:0,local:0,outgoing:0,incoming:0,avgCommute:0,destinations:[],accessibleJobs:0},assets=assetGroups.get(id)||[],housing=assets.filter(a=>a.type==="housing").reduce((n,a)=>n+a.capacity,0),people=l.population||0,cap=g.homes[i]*r.housingPerLevel+housing*2.15+assets.filter(a=>a.type==="studenthousing").reduce((n,a)=>n+a.capacity,0),occupancy=people/Math.max(1,cap),value=clamp(occupancy*.8+.15+l.coverage*.17+l.jobs/Math.max(1,l.workers)*.09,.60,2.1);
  let prev=r.last[id],kids=clamp(.20+(1-l.coverage)*.015-(occupancy>1.1?.015:0),.15,.25),seniors=clamp(.17+(prev?.ageBias||0),.12,.30),youth=.09,adult=1-kids-seniors;
  const reachable=rows=>rows.reduce((n,{a,f})=>n+a.capacity*clamp(opQuality(a)/85,.2,1)*f,0);
  let service=[];for(let [did,as] of assetGroups){let j=g.index.get(did);if(j===undefined)continue;let time=i===j?0:Math.min(g.distance[i][j],g.transit[i][j]);if(time>30)continue;let f=i===j?1:time<=15?.35:.15;for(let a of as)service.push({a,f})}
  let c09=communityImpact09(id);let schoolNeed=people*.11,school=allocateDistrictService08("school",id,labor)+allocateDistrictService08("secondary",id,labor),kind=allocateDistrictService08("kind",id,labor),care=allocateDistrictService08("care",id,labor),leisure=["club","sports","culture","library","park"].reduce((n,t)=>n+allocateDistrictService08(t,id,labor),0)/10+c09.monthly/10;
  let schoolCoverage=people?clamp(school/Math.max(1,schoolNeed),0,1):0,kindCoverage=people?clamp(kind/Math.max(1,people*.043),0,1):0,careCoverage=people?clamp(care/Math.max(1,people*seniors*.045),0,1):0,leisureCoverage=people?clamp(leisure/Math.max(1,people*.018),0,1):0;
  const serviceScore=(schoolCoverage*.38+kindCoverage*.20+careCoverage*.20+leisureCoverage*.22)*100;
  const nature=clamp(g.forest[i]/Math.max(1,g.land[i])*100+assets.filter(a=>a.type==="park").length*8,0,100);
  const utilities=clamp((1-u.pressure)*100*(people&&g.homes[i]&&g.nearRoad[i]/g.homes[i]<.25?.65:1),0,100);
  const tourism=assets.filter(a=>BUSINESS[a.type]).reduce((n,a)=>n+(a.lastBusiness?.tourists||0),0)+sea.rows.filter(v=>sectorId(v.a.x,v.a.y)===id).reduce((n,v)=>n+v.visitors,0);
  const affordability=clamp(100-(value-0.7)*60,10,100),jobScore=clamp(100-l.rate*240,0,100),commuteScore=clamp(100-l.avgCommute*1.6-(!g.roads[i]&&people?35:0),0,100);
  let trust=clamp(state.satisfaction*.25+(serviceScore*.22*Math.min(1,people/750)+state.satisfaction*.22*(1-Math.min(1,people/750)))+jobScore*.20+commuteScore*.11+affordability*.08+utilities*.08+nature*.06+districtModifier(sec.x*SECTOR,sec.y*SECTOR)*20+c09.trust,0,100);
  let causes=[];if(people>=150){if(districtModifier(sec.x*SECTOR,sec.y*SECTOR)<-.05)causes.push("Pågående lokal hendelse påvirker nærmiljøet");if(l.rate>.08)causes.push("For få tilgjengelige arbeidsplasser");if(l.avgCommute>25||l.workers&&l.outgoing/l.workers>.35)causes.push("Mange må pendle til en annen bydel");if(l.coverage<.45)causes.push("For få holdeplasser eller aktive ruter");if(occupancy>.96)causes.push("Press i boligmarkedet");if(schoolCoverage<.7)causes.push("For få skoleplasser i nærområdet");if(kindCoverage<.7)causes.push("For få barnehageplasser");if(leisureCoverage<.6)causes.push("Mangler kultur- og fritidstilbud");if(utilities<85)causes.push("Forsyningsmangel");if(l.traffic>1.05)causes.push("Trafikkbelastning");if(!g.roads[i])causes.push("Mangler trafikkerbar veiforbindelse")}
  rows.push({...l,id,sec,name:state.districts[id]||sec.name,population:people,capacity:Math.round(cap),housing,occupancy,price:Math.round(36000*value/100)*100,rent:Math.round(10900*value/100)*100,kids:Math.round(people*kids),youth:Math.round(people*youth),adult:Math.max(0,Math.round(people*(adult-youth))),seniors:Math.round(people*seniors),school:Math.round(school),schoolNeed:Math.round(schoolNeed),schoolCoverage,kind,care,leisure,kindCoverage,careCoverage,leisureCoverage,serviceScore,utilities,nature,tourism,trust,causes,roads:g.roads[i],affordability,planned:state.buildingApplications.filter(a=>sectorId(a.x,a.y)===id&&a.type==="residential"&&["pending","review","approved"].includes(a.status)).length});
 }
 const value={rows,average:rows.reduce((n,d)=>n+d.population*d.trust,0)/Math.max(1,state.pop),labor};
 regionSnapshotCache={state,month:state.month,value};return value
}
function districtInsight(id){return regionSnapshot().rows.find(d=>d.id===id)}
function updateRegionalLife(){
 invalidateRegion();let r=regionalState(),snapshot=regionSnapshot();let old=r.last,news=[];
 for(let d of snapshot.rows){let p=old[d.id];if(!d.population)continue;let h=r.history[d.id]??=[];h.push({month:state.month,pop:d.population,trust:Math.round(d.trust),rate:d.rate,commute:d.avgCommute,price:d.price});if(h.length>36)h.shift();
  if(p&&d.population>300){let delta=d.population-p.pop;if(Math.abs(delta)>Math.max(40,p.pop*.035))news.push({priority:2,id:d.id,title:delta>0?"Flere flytter til "+d.name:"Innbyggertallet faller i "+d.name,text:(delta>0?"+":"")+fmt(delta)+" innbyggere siden forrige måned. Lokale forhold: "+(d.causes.slice(0,2).join(", ")||"god tilgang til tjenester og jobber")+".",kind:"Bydel"});
   if(d.trust<54&&p.trust>=54||d.trust<p.trust-7)news.push({priority:3,id:d.id,title:"Innbyggerne i "+d.name+" etterlyser tiltak",text:"Lokal tilfredshet er "+fmt(d.trust)+"/100. "+d.causes.slice(0,3).join(". ")+".",kind:"Bydel"});
   if(d.rate>.12&&p.rate<=.12)news.push({priority:3,id:d.id,title:"Jobbkrise i "+d.name,text:fmt(d.unemployed)+" jobbsøkere · "+dec(d.rate*100)+" % arbeidsledighet. Tilgjengelige jobber og transport kan begrense utflytting.",kind:"Arbeidsliv"});
  }
  r.weights[d.id]=clamp(regionWeight(d.id)+clamp((d.trust-60)*.0015-(d.occupancy>1?.012:0),-.04,.035),.45,1.6);
  r.last[d.id]={pop:d.population,trust:d.trust,rate:d.rate,price:d.price,commute:d.avgCommute};
 }
 for(let a of news.sort((a,b)=>b.priority-a.priority).slice(0,3))regionalNews(a.title,a.text,a.kind,a.id);
 invalidateRegion();invalidateCatchment();
}
function regionalNews(title,text,kind="Nytt",district=null){let r=regionalState();if(r.news.some(n=>n.title===title&&state.month-n.month<4))return;r.news.unshift({id:r.seq++,month:state.month,title,text,kind,district});r.news=r.news.slice(0,60)}
function currentRegionHtml(d,detail=false){if(!d)return "<p>Området er ikke åpnet.</p>";let p=regionalState().history[d.id]||[],prev=p.length>1?p.at(-2):null;
 let metric=(label,value,cls="")=>'<div><small>'+label+'</small><strong class="'+cls+'">'+value+'</strong></div>';
 let row=(label,value)=>'<div class="row"><span>'+label+'</span><b>'+value+'</b></div>';
 if(!detail)return '<div class="row"><b>'+esc(d.name)+'</b><span class="pill '+(d.trust>=65?"good":"warn")+'">'+(d.population?fmt(d.trust)+' / 100':'Ikke bebodd')+'</span></div><p class="sub">'+fmt(d.population)+' innbyggere · '+fmt(d.jobs)+' arbeidsplasser · '+(d.population?dec(d.rate*100)+' % ledige':'ingen boligbefolkning')+'</p>'+button("Bydelsinnsikt","district-insight","primary");
 return '<div class="business-stats">'+metric("Lokal tilfredshet",d.population?fmt(d.trust)+" / 100":"Ikke bebodd",d.trust>=65?"good":"warn")+metric("Innbyggere",fmt(d.population))+metric("Arbeidsledighet",dec(d.rate*100)+" %",d.rate>.09?"bad":"good")+metric("Arbeidsplasser",fmt(d.jobs))+metric("Reise til jobb",dec(d.avgCommute)+" min")+metric("Kollektivdekning",fmt(d.coverage*100)+" %")+metric("Beredskapsdekning",fmt(emCoverage09(d).score)+" %")+metric("Tiltaksbesøk / mnd.",fmt(communityImpact09(d.id).monthly))+'</div>'+(prev?'<p class="sub">Siden forrige registrering: '+(d.population-prev.pop>=0?"+":"")+fmt(d.population-prev.pop)+' innbyggere · '+(d.trust-prev.trust>=0?"+":"")+dec(d.trust-prev.trust)+' poeng tilfredshet</p>':'')+'<h3>Hva trenger bydelen?</h3>'+(d.causes.length?d.causes.map(s=>'<div class="history-item">'+esc(s)+'</div>').join(""):'<p class="notice">'+(d.population?"Ingen store lokale mangler registrert akkurat nå.":"Reguler boliger eller næring for å utvikle bydelen.")+'</p>')+'<h3>Arbeidsmarked og pendling</h3>'+row("Jobber i egen bydel",fmt(d.local))+row("Pendler ut",fmt(d.outgoing))+row("Pendler inn",fmt(d.incoming))+row("Ledige stillinger i bydelen",fmt(d.vacancies||0))+row("Jobber tilgjengelig innen ca. 50 min",fmt(d.accessibleJobs||0))+(d.destinations||[]).slice(0,6).map(p=>'<div class="grant-row"><div><b>'+esc(state.districts[p.id]||p.id)+'</b><p>'+fmt(p.people)+' pendlere · '+p.mode+'</p></div><b>'+p.minutes+' min</b></div>').join("")+'<h3>Boliger og demografi</h3>'+row("Beregnet boligkapasitet",fmt(d.capacity)+" personer")+row("Belegg",fmt(d.occupancy*100)+" %")+row("Beregnet boligpris per m²",fmt(d.price)+" kr")+row("Beregnet husleie / mnd.",fmt(d.rent)+" kr")+row("Kommunale utleieboliger",fmt(d.housing))+row("Barn",fmt(d.kids))+row("Ungdom",fmt(d.youth))+row("Voksne",fmt(d.adult))+row("Eldre",fmt(d.seniors))+row("Boligsøknader under behandling",fmt(d.planned))+'<h3>Tjenester</h3>'+row("Skolekapasitet (tilgjengelig)",fmt(d.school)+" / "+fmt(d.schoolNeed))+row("Barnehagedekning",fmt(d.kindCoverage*100)+" %")+row("Omsorgsdekning",fmt(d.careCoverage*100)+" %")+row("Fritids- og kulturdekning",fmt(d.leisureCoverage*100)+" %")+row("Forsyning",fmt(d.utilities)+" %")+row("Natur og grøntareal",fmt(d.nature)+" / 100")+row("Trafikk i forhold til kapasitet",fmt(d.traffic*100)+" %")+row("Turistbesøk (sist mnd./prognose)",fmt(d.tourism))+'<p class="sub">Tallene er spillanslag på bydelsnivå. Pendling følger sammenhengende veier og aktive kollektivruter, ikke individuelle biler. Tjenester bak beregnet reisetid kan deles mellom bydeler.</p>'
}
function districtDialog(id){let d=districtInsight(id);if(!d)return;modal(d.name,currentRegionHtml(d,true)+'<div class="actions">'+button("Vis i arbeidsplasskart","layer-jobs")+button("Vis i tilfredshetskart","layer-trust")+button("Gi bydelen nytt navn","rename-region")+button("Se private søknader","offers")+button("Utviklingsplan","distplan08-"+id)+button("Boligtilskudd","subsidy08-"+id)+button("Be om utbyggingsforslag","askoffer08-"+id)+'</div>'+districtOffersHtml08(id)+districtProjects09(id)+districtExtra10(d));hook(v=>{if(v==="rename-region"){renameDistrict(id);return}if(v==="offers"){closeModal();openPanel("companies");return}if(v.startsWith("layer-")){closeModal();regionalState().layer=v.slice(6);tab="map";tool="inspect";category=null;selected=null;let q=d.sec;pan={x:(W/2-q.x*SECTOR-SECTOR/2)*32*zoom,y:(H/2-q.y*SECTOR-SECTOR/2)*32*zoom};save();render()}},$("#modalBody"))}
function renderDistricts(){let d=regionSnapshot();$("#main").innerHTML='<section class="panel"><h2>Bydelsinnsikt</h2><p>Gjennomsnittlig lokal tilfredshet: <b>'+fmt(d.average)+' / 100</b></p>'+button("Velg kartlag","layers","primary")+'</section><div class="stack">'+d.rows.sort((a,b)=>b.population-a.population).map(q=>'<article class="card">'+currentRegionHtml(q,false).replace('data-action="district-insight"','data-action="district-'+q.id+'"')+'</article>').join("")+'</div>';hook(v=>{if(v==="layers"){layerDialog();return}districtDialog(v.slice(9))},$("#main"))}
function layerDialog(){let r=regionalState();modal("Kartlag",'<div class="stack">'+REGION_LAYERS.map(([id,name,desc])=>'<button class="layer-choice '+(id===r.layer?"primary":"")+'" data-action="'+id+'"><b>'+name+'</b><small>'+desc+'</small></button>').join("")+'</div><p class="sub">Trykk på et kartfelt og velg Bydelsinnsikt for alle nøkkeltallene.</p>');hook(v=>{r.layer=v;closeModal();tab="map";category=null;tool="inspect";selected=null;save();render()},$("#modalBody"))}
function refreshLayerLegend(){let id=regionalState().layer,l=REGION_LAYERS.find(a=>a[0]===id)||REGION_LAYERS[0];$("#layerLegend").hidden=id==="normal"||tab!=="map";$("#layerLegend").innerHTML='<b>'+l[1]+'</b><small>'+l[2]+'</small>';$("#layerToggle").classList.toggle("active",id!=="normal")}
function layerMetric(d,id){if(id==="waste"){let q=city10().waste.local[d.id]?.score??wasteForecast10().quality;return {score:q*100,label:fmt(q*100)+" %"}}if(id==="retail"){let q=retailDistrict10(d.id);return {score:q.score*100,label:fmt(q.score*100)+" % utvalg"}}if(id==="prices"){return {score:clamp(140-d.price/500,0,100),label:fmt(d.price)+" kr/m²"}}if(id==="landvalue"){let q=city10().land?.[d.id]||1;return {score:clamp(q*50,0,100),label:fmt(q*100)+" indeks"}}if(id==="emergency"){let v=emCoverage09(d);return {score:v.score,label:fmt(v.score)+" % dekning"}}if(id==="trust")return {score:d.trust,label:fmt(d.trust)+"/100"};if(id==="jobs")return {score:clamp(100-d.rate*250,0,100),label:dec(d.rate*100)+" % ledige"};if(id==="commute")return {score:clamp(100-d.avgCommute*2-(d.workers&&d.rate>.15?25:0),0,100),label:dec(d.avgCommute)+" min"};if(id==="transit")return {score:d.coverage*100,label:fmt(d.coverage*100)+" %"};if(id==="housing")return {score:clamp(150-d.occupancy*100,0,100),label:fmt(d.occupancy*100)+" % belegg"};if(id==="schools")return {score:d.schoolCoverage*100,label:fmt(d.schoolCoverage*100)+" %"};if(id==="traffic")return {score:clamp(125-d.traffic*80,0,100),label:fmt(d.traffic*100)+" %"};if(id==="utilities")return {score:d.utilities,label:fmt(d.utilities)+" %"};if(id==="nature")return {score:d.nature,label:fmt(d.nature)+" %"};return {score:clamp(d.tourism/100,0,100),label:fmt(d.tourism)+" besøk"}}
function drawRegionLayer(c,rect,cell,x1,y1,x2,y2){let id=regionalState().layer;if(!id||id==="normal")return;for(let d of regionSnapshot().rows){let x=d.sec.x*SECTOR,y=d.sec.y*SECTOR;if(x>x2||y>y2||x+SECTOR<x1||y+SECTOR<y1)continue;let m=layerMetric(d,id),hue=id==="tourism"?210:Math.round(m.score*1.25);let color=(!d.population&&["trust","jobs","commute","housing","schools","transit"].includes(id))?"#87918b55":"hsla("+hue+",76%,45%,0.50)";rect(x,y,SECTOR,SECTOR,color);c.strokeStyle="#fff8";c.lineWidth=.13;c.strokeRect(x+.04,y+.04,SECTOR-.08,SECTOR-.08);
 if(cell>=3.5&&cell<=22){c.textAlign="center";c.textBaseline="middle";c.font="bold "+clamp(11/cell,.48,1.5)+"px system-ui";c.lineWidth=.16;c.strokeStyle="#1e3938";c.strokeText(m.label,x+9,y+10.2);c.fillStyle="#fff";c.fillText(m.label,x+9,y+10.2)}
}}

// Ports: actual passengers and fish/cargo throughput connect to local business demand.
function regionalAssetConfig(a){return a.regional??={fee:a.type==="cruise"?95:a.type==="fishharbor"?190:a.type==="cargoport"?75:a.type==="airport"?115:a.type==="housing"?9500:a.type==="studenthousing"?5200:24000,frequency:a.type==="cruise"?6:a.type==="airport"?12:30,open:true}}
function nearShore(cells){return cells.some(p=>neighbors(cellKey(p)).some(k=>state.tiles[k].terrain==="water"))}
function regionalSiteValid(a){let cells=assetCells(a);return (!TYPES[a.type]?.coast||nearShore(cells))&&(a.type!=="airport"||cells.length>=4)}
function roadAccess(a){let cells=assetCells(a);return cells.some(p=>neighbors(cellKey(p)).some(k=>{let q=point(k);return roadUsable(q.x,q.y)}))?1:.22}
let maritimeCache=null;
function invalidateMaritime(){maritimeCache=null}
function maritimeForecast(){
 if(maritimeCache?.state===state&&maritimeCache.month===state.month)return maritimeCache.value;
 let season=[.28,.30,.5,.72,.96,1.15,1.30,1.28,.95,.70,.39,.30][state.month%12],rows=[];
 const ports=state.assets.filter(a=>PORT_TYPES.includes(a.type)&&regionalAssetConfig(a).open),byType=t=>ports.filter(a=>a.type===t);
 let fishTotal=0,cargoTotal=0,visitors=0,arrivals=0;
 const mk=(a,volume,income,variable,visitor=0,call=0)=>{let row={a,volume:Math.round(volume),income,variable,visitors:Math.round(visitor),calls:Math.round(call)};rows.push(row);visitors+=row.visitors;arrivals+=row.calls;return row};
 for(let a of byType("fishharbor")){let c=regionalAssetConfig(a),v=Math.min(a.capacity,a.capacity*(.48+season*.45)*roadAccess(a)*clamp(opQuality(a)/85,.3,1.1)*Math.exp(-Math.max(0,c.fee-190)/650));fishTotal+=v;mk(a,v,v*c.fee/1e6,v*.000045)}
 const industry=state.tiles.reduce((n,t)=>n+(t.zone==="industry"?(t.level||0):0),0);
 let remainingCargo=state.pop*.012+industry*28+fishTotal*.6;
 for(let a of byType("cargoport")){let c=regionalAssetConfig(a),v=Math.min(a.capacity,remainingCargo)*roadAccess(a)*clamp(opQuality(a)/85,.2,1)*Math.exp(-Math.max(0,c.fee-75)/220);remainingCargo=Math.max(0,remainingCargo-v);cargoTotal+=v;mk(a,v,v*c.fee/1e6,v*.000025)}
 let fishAvailable=fishTotal+cargoTotal*.085;
 for(let a of byType("fishplant")){let c=regionalAssetConfig(a),v=Math.min(a.capacity,fishAvailable)*roadAccess(a)*clamp(opQuality(a)/85,.3,1);fishAvailable-=v;mk(a,v,v*c.fee/1e6,v*.014)}
 let appeal=state.assets.filter(a=>BUSINESS[a.type]&&a.business?.open!==false).reduce((n,a)=>n+Math.min(100,a.capacity/TYPES[a.type].capacity*BUSINESS[a.type].appeal),0);
 let remainingCruise=(state.pop*.07+appeal*60)*season;
 for(let a of byType("cruise")){let c=regionalAssetConfig(a),demand=remainingCruise*Math.exp(-Math.max(0,c.fee-95)/300)*(.7+.3*roadAccess(a)),pax=Math.min(a.capacity*c.frequency,demand)*clamp(opQuality(a)/85,.2,1);remainingCruise=Math.max(0,remainingCruise-pax);let calls=Math.min(c.frequency,Math.ceil(pax/Math.max(1,a.capacity*.78)));mk(a,pax,pax*c.fee/1e6,pax*.000022,pax*.87,calls)}
 let airportDemand=(state.pop*.16+appeal*35)*(.65+.35*season);
 for(let a of byType("airport")){let c=regionalAssetConfig(a),pax=Math.min(a.capacity*30,c.frequency*125*30,airportDemand)*roadAccess(a)*clamp(opQuality(a)/85,.2,1)*Math.exp(-Math.max(0,c.fee-115)/400);airportDemand=Math.max(0,airportDemand-pax);mk(a,pax,pax*c.fee/1e6,pax*.000043,pax*.37,Math.ceil(pax/120))}
 let value={rows,visitors,arrivals,fish:Math.round(fishTotal),processed:rows.filter(r=>r.a.type==="fishplant").reduce((n,r)=>n+r.volume,0),cargo:Math.round(cargoTotal),unprocessed:Math.max(0,Math.round(fishAvailable))};
 maritimeCache={state,month:state.month,value};return value
}
function regionalOperating(a,q){let c=regionalAssetConfig(a);
 if(a.type==="studenthousing"){let n=studentHousingOccupied(a);return {income:n*c.fee/1e6,extra:n*.00065,volume:n}}
 if(a.type==="housing"){let h=housingConfig08(a);if(h.mode==="sale")return {income:0,extra:0,volume:0};let d=regionalState(),ratio=clamp(.92-(c.fee-9500)/30000,.5,1),occupied=c.open?Math.round(Math.max(0,a.capacity-h.sold)*ratio):0;return {income:c.open?occupied*c.fee/1e6:0,extra:c.open?occupied*.0012:0,volume:occupied}}
 let r=maritimeForecast().rows.find(r=>r.a.id===a.id);return {income:r?.income||0,extra:r?.variable||0,volume:r?.volume||0}}
function portDialog(a){let c=regionalAssetConfig(a),m=maritimeForecast().rows.find(r=>r.a.id===a.id),p=operatingReport(a),own=a.owner==="municipal",isHouse=["housing","studenthousing"].includes(a.type),label=a.type==="cruise"||a.type==="airport"?"Passasjerer":isHouse?"Utleide boliger":"Tonn";
 let count=isHouse?regionalOperating(a,{}).volume:m?.volume||0;
 modal(a.name,'<div class="business-stats"><div><small>'+label+' / mnd.</small><strong>'+fmt(count)+'</strong></div><div><small>Inntekt/mnd.</small><strong>'+kr(p.income)+'</strong></div><div><small>Utgifter/mnd.</small><strong>'+kr(p.costs)+'</strong></div><div><small>Resultat/mnd.</small><strong class="'+(p.net>=0?"good":"bad")+'">'+kr(p.net)+'</strong></div></div><div class="row"><span>Årsverk</span><b>'+fmt(p.staff)+'</b></div><div class="row"><span>Eier</span><b>'+esc(own?"Kommunen":a.privateOwner||"Privat")+'</b></div>'+(m?.visitors?'<div class="row"><span>Turister til kommunen</span><b>'+fmt(m.visitors)+'</b></div><div class="row"><span>'+(a.type==="cruise"?"Cruiseanløp":"Flyankomster")+'</span><b>'+fmt(m.calls)+'</b></div>':"")+'<div class="row"><span>Adkomst fra vei</span><b>'+(roadAccess(a)>.5?"God":"Utilstrekkelig")+'</b></div><p class="sub">Volum påvirkes av kapasitet, sesong, lokal etterspørsel, tilstand og takst.'+(a.type==="fishplant"?" Foredling krever fisk fra havn eller godsimport.":"")+'</p><div class="actions">'+(own?button("Endre drift og takster","configure","primary"):"")+(a.type==="housing"&&own?button("Selg / lei ut","housing08-"+a.id,"primary"):"")+button("Driftsregnskap","ops")+button("Eiendom","property")+(own?button("Utvid på kart","expand"):"")+'</div>');hook(v=>{if(v==="ops"){opDetail(a);return}if(v==="property"){assetDetailStandard(a);return}if(v==="expand"){expansionDialog(a);return}if(v==="configure")form("Drift – "+a.name,field(isHouse?"Husleie per måned (kr)":a.type==="fishplant"?"Salgspris per tonn (kr)":a.type==="cruise"||a.type==="airport"?"Avgift per passasjer (kr)":"Avgift per tonn (kr)","fee",c.fee,"number",0,100000)+(a.type==="cruise"||a.type==="airport"?field(a.type==="cruise"?"Maks cruiseanløp/mnd.":"Flyavganger per dag","frequency",c.frequency,"number",1,120):"")+check("Åpent for drift","open",c.open),"Lagre",f=>{c.fee=+f.get("fee");c.frequency=+(f.get("frequency")||c.frequency);c.open=f.has("open");invalidateMaritime();save();portDialog(a);render()})},$("#modalBody"))
}
function renderMaritime(){const m=maritimeForecast(),types=PORT_TYPES;$("#main").innerHTML='<section class="panel"><h2>Havn, fiskeri og flyplass</h2><div class="business-stats"><div><small>Reisende turister/mnd.</small><strong>'+fmt(m.visitors)+'</strong></div><div><small>Fisk landet (tonn)</small><strong>'+fmt(m.fish)+'</strong></div><div><small>Fisk foredlet (tonn)</small><strong>'+fmt(m.processed)+'</strong></div><div><small>Gods (tonn)</small><strong>'+fmt(m.cargo)+'</strong></div></div><p class="sub">Cruise og fly bringer faktiske turister inn i besøksprognosen. Fiskerihavnen gir råstoff til foredling, og godshavner kan supplere med import. Inntekter tilordnes anleggets eier.</p><div class="actions">'+types.map(t=>button("Bygg "+TYPES[t].name.toLowerCase(),"place-"+t)).join("")+'</div></section><section class="panel"><h2>Virksomheter</h2>'+state.assets.filter(a=>types.includes(a.type)).map(a=>{let p=operatingReport(a),m=maritimeForecast().rows.find(r=>r.a.id===a.id);return '<div class="grant-row"><div><b>'+esc(a.name)+'</b><p>'+fmt(m?.volume||0)+' '+(a.type==="cruise"||a.type==="airport"?"passasjerer":"tonn")+' / mnd. · '+money(p.net)+'</p></div>'+button("Drift","port-"+a.id)+'</div>'}).join("")+'</section>';hook(v=>v.startsWith("place-")?setTool("facility",v.slice(6)):portDialog(byId(+v.slice(5))),$("#main"))}
function recordMaritime(){let m=maritimeForecast(),r=regionalState();let old=r.lastSea||{visitors:0,fish:0,cargo:0};for(let v of m.rows)v.a.lastRegional={month:state.month,...v,a:undefined};if(m.visitors>500&&m.visitors>old.visitors*1.17)regionalNews("Reisende strømmer til "+state.name,fmt(m.visitors)+" turister kom med cruise og fly denne måneden. Dette gir etterspørsel hos restauranter, butikker og attraksjoner.","Turisme");if(m.fish>0&&m.processed===0&&state.month%6===0)regionalNews("Fiskerne ønsker lokal foredling",fmt(m.fish)+" tonn fisk landet i kommunen. En fiskeforedlingsbedrift kan skape flere arbeidsplasser og foredle råstoffet.","Næring");r.lastSea={visitors:m.visitors,fish:m.fish,cargo:m.cargo}}

// Tender offers are immediately available. They use simulated contractors, no external data.
const CONTRACTORS=[{name:"Sørbygg Entreprenør AS",price:.89,time:1.12,quality:76,risk:.28},{name:"Fjordbygg Gruppen AS",price:1.10,time:.82,quality:94,risk:.07},{name:"Nordisk Byggpartner AS",price:1.0,time:.97,quality:87,risk:.14}];
function tenderOffers(a,estimate){return CONTRACTORS.map((c,i)=>({id:i,name:c.name,price:Math.round(estimate*c.price*100)/100,months:Math.max(2,Math.round(constructionDuration(a.type,a.capacity)*c.time)),quality:c.quality,risk:c.risk}))}
function chooseTender(offers,mode){return offers.slice().sort((a,b)=>mode==="cheap"?a.price-b.price:mode==="fast"?a.months-b.months:((b.quality-b.risk*30)/Math.max(1,b.price)) - ((a.quality-a.risk*30)/Math.max(1,a.price)))[0]}
function startTender(a,offer){if(!regionalSiteValid(a)||!assetCells(a).every(c=>siteAvailable(c.x,c.y,null,a.type))){toast("Tomten er ikke lenger tilgjengelig. Kystanlegg må ligge ved sjø, flyplass krever 4 ruter.");return false}if(!spend(offer.price))return false;
 let p=queuePublicAsset(a,offer.price);if(!p){state.cash+=offer.price;state.fiscal.used=Math.max(0,state.fiscal.used-offer.price);return false}
 p.tender={...offer,inspected:false,delay:0,award:state.month};p.due=state.month+offer.months;a.condition=Math.max(78,offer.quality+6);regionalState().tenders.unshift({...offer,contractor:offer.name,name:a.name,asset:a.id,project:p.id,month:state.month});regionalState().tenders=regionalState().tenders.slice(0,100);regionalNews("Kontrakt tildelt: "+a.name,offer.name+" vant anbudet til "+kr(offer.price)+". Planlagt ferdig "+date({month:p.due})+".","Bygg",sectorId(a.x,a.y));log("Anbud tildelt "+offer.name+": "+a.name+" · "+kr(offer.price));return p
}
function tenderDialog(a,estimate){let offers=tenderOffers(a,estimate);modal("Anbud – "+a.name,'<p>Tre entreprenører har gitt tilbud. Du velger nå; ingen ekstra ventetid før byggestart.</p>'+offers.map(o=>'<article class="card"><h3>'+o.name+'</h3><div class="row"><b>'+kr(o.price)+'</b><span class="pill">'+o.months+' mnd.</span></div><p>Forventet kvalitet '+o.quality+' % · risiko for forsinkelse '+fmt(o.risk*100)+' %</p>'+button("Velg tilbud","bid-"+o.id,"primary")+'</article>').join("")+button("Avbryt","abort"));hook(v=>{if(v==="abort"){closeModal();return}let offer=offers.find(o=>o.id===+v.slice(4));if(offer){rememberMap();if(startTender(a,offer)){closeModal();save();render();toast("Prosjektet har fått entreprenør.")}else undoSnapshot=null}},$("#modalBody"))}
function tenderUpdate(){for(let p of municipalProjects().filter(p=>p.status==="building"&&p.tender&&!p.tender.inspected&&state.month>=p.start+Math.max(1,Math.floor((p.due-p.start)/2)))){p.tender.inspected=true;if(rng()<p.tender.risk){let delay=Math.max(1,Math.min(3,Math.round(p.tender.months*.13)));p.due+=delay;p.tender.delay=delay;regionalNews("Forsinkelse ved "+p.asset.name,p.tender.name+" melder en forsinkelse på "+delay+" måneder. Kontraktsprisen er uendret.","Bygg",sectorId(p.asset.x,p.asset.y));log(p.asset.name+": forsinket "+delay+" mnd.")}}}
function tenderInfo(p){return p.tender?'<div class="row"><span>Entreprenør</span><b>'+esc(p.tender.name)+'</b></div><div class="row"><span>Kontraktspris</span><b>'+kr(p.tender.price)+'</b></div><div class="row"><span>Forsinkelse</span><b>'+p.tender.delay+' mnd.</b></div>':""}
function renderTenders(){let r=regionalState();$("#main").innerHTML='<section class="panel"><h2>Anbud og byggeprosjekter</h2><p>Ved manuell bygging kan du velge entreprenør direkte. Du kan også delegere konkurransen til administrasjonen.</p><div class="row"><span>Automatisk prioritet</span><b>'+({cheap:"Laveste pris",fast:"Raskeste bygging",value:"Best samlet verdi"}[r.autoTender])+'</b></div>'+button("Endre anbudsmandat","mandate","primary")+'</section>'+projectsPanel()+'<section class="panel"><h2>Tildelte kontrakter</h2>'+r.tenders.slice(0,25).map(t=>'<div class="grant-row"><div><b>'+esc(t.name)+'</b><p>'+esc(t.contractor||CONTRACTORS[t.id]?.name||"Entreprenør")+' · '+date({month:t.month})+'</p></div><b>'+kr(t.price)+'</b></div>').join("")+'</section>';hook(v=>{if(v==="mandate")form("Anbudsmandat",selectField("Automatisk valg","mode",[["value","Best samlet verdi"],["cheap","Laveste pris"],["fast","Raskeste bygging"]],r.autoTender),"Lagre",f=>{r.autoTender=f.get("mode");save();closeModal();render()})},$("#main"))}

// Private investors use their own capital; a planning permission is not a municipal expense.
function regionalReservedAt(x,y){return regionalState().requests.some(r=>r.x===x&&r.y===y&&r.status==="pending")}
function privateDecision(r,approve){
 if(r.status!=="pending")return false;
 if(!approve){r.status="denied";r.decided=state.month;regionalNews("Byggesøknad avslått",r.company+" fikk ikke tillatelse til "+r.name+".","Næring",sectorId(r.x,r.y));return true}
 r.status="processing";
 if(!siteAvailable(r.x,r.y)){r.status="blocked";return false}
 let a={id:state.nextId++,x:r.x,y:r.y,capacity:r.capacity,type:r.type,name:r.name,autoName:true,generated07:true,owner:"private",privateOwner:r.company,privateStrategy:r.strategy,condition:100,age:0,quality:"normal",maintenance:1,companyCash:Math.max(2,r.cost*.20)};
 let p=queuePublicAsset(a,r.cost);if(!p){r.status="blocked";return false}r.project=p.id;r.status="building";r.decided=state.month;
 regionalNews("Privat investering i "+districtName(r.x,r.y),r.company+" investerer "+kr(r.cost)+" i "+r.name+". Investeringen belastes ikke kommunekassen.","Næring",sectorId(r.x,r.y));return true
}
function regionalPrivateStep(){
 let r=regionalState(),m=regionSnapshot(),planning=state.admin.units.planning;
 for(let q of r.requests){if(q.status==="building"){let p=municipalProjects().find(p=>p.id===q.project);if(p?.status==="complete")q.status="opened";else if(p?.status==="blocked")q.status="blocked"}if(q.status==="pending"&&state.month-q.month>=1&&r.privateAuto&&planning?.auto&&state.autoApprove!==false)privateDecision(q,true)}
 // Actual private operating results do not affect the public account.
 for(let a of state.assets.filter(a=>a.owner==="private"&&(BUSINESS[a.type]||REGION_TYPES[a.type]))){
  if(a.bankrupt){if(BUSINESS[a.type]&&state.month%6===0&&rng()<.35){let d=COMMERCIAL_DIRECTORS[0],trial={...a,bankrupt:false,business:{...businessConfig(a),open:true},ops:{...recommendation(a),staff:Math.max(1,Math.round(recommendation(a).staff*.65)),budget:recommendation(a).budget}};let plan=optimizeVenue(trial,d,"profit",tourismForecast(),businessLocation(trial));if(plan?.after.net>.025){a.bankrupt=false;a.lossMonths=0;a.privateOwner=BUYERS[Math.floor(rng()*BUYERS.length)][0];a.companyCash=Math.max(2,buildCost(a.type,a.capacity)*.15);Object.assign(a.business,plan.current.business);Object.assign(a.ops,plan.current.ops);regionalNews(a.name+" gjenåpner",a.privateOwner+" har overtatt og finansiert ny drift. Arbeidsplasser vender tilbake.","Næring",sectorId(a.x,a.y))}}continue}let p=a.ops?.last?.month===state.month?a.ops.last:operatingReport(a);a.companyCash=(a.companyCash??Math.max(2,buildCost(a.type,a.capacity)*.18))+p.net;a.lossMonths=p.net<0?(a.lossMonths||0)+1:0;
  if(a.companyCash<0&&a.lossMonths>=6&&state.month>=(a.guaranteeUntil||0)){a.bankrupt=true;if(BUSINESS[a.type])businessConfig(a).open=false;else regionalAssetConfig(a).open=false;assetOps(a).staff=0;assetOps(a).budget=0;regionalNews(a.name+" stenger",a.privateOwner+" har ikke lenger likviditet etter flere måneder med tap. Arbeidsplassene forsvinner.","Næring",sectorId(a.x,a.y))}
 }
 if(r.requests.filter(x=>x.status==="pending").length>=5)return;
 let candidates=m.rows.filter(d=>d.population>=350||d.jobs>=300).sort((a,b)=>(b.gap||0)+b.population*.12-(a.gap||0)-a.population*.12);
 if(!candidates.length)return;
 let districts=candidates.slice(0,Math.min(5,candidates.length)),d=districts[Math.floor(rng()*districts.length)];
 let types=["restaurant","shopping","market","cinema","hotel","camping","conference","fishplant","bar"].filter(t=>TYPES[t]&&(t!=="fishplant"||maritimeForecast().unprocessed>=100)&&(t!=="bar"||state.assets.some(a=>a.type==="university"&&sectorId(a.x,a.y)===d.id)));
 let local=state.assets.filter(a=>sectorId(a.x,a.y)===d.id&&(BUSINESS[a.type]||REGION_TYPES[a.type]));
 let active=r.requests.filter(q=>["building","pending"].includes(q.status)&&sectorId(q.x,q.y)===d.id);
 let score=t=>{let n=local.filter(a=>a.type===t&&!a.bankrupt).length+active.filter(a=>a.type===t).length;let demand=t==="fishplant"?maritimeForecast().unprocessed/80:t==="hotel"||t==="camping"?d.tourism/800:d.population/5000;return demand/(1+n*1.8)+rng()*.85};
 let type=types.map(t=>[t,score(t)]).sort((a,b)=>b[1]-a[1])[0][0];
 if(local.length+active.length>Math.max(3,d.population/2500+d.tourism/2000))return;
 if(rng()>.75&&state.admin.units.economy.priority!=="extreme")return;
 let sites=[];for(let y=d.sec.y*SECTOR;y<(d.sec.y+1)*SECTOR;y++)for(let x=d.sec.x*SECTOR;x<(d.sec.x+1)*SECTOR;x++){if(!siteAvailable(x,y))continue;let t=tile(x,y);if(t.zone&&t.zone!=="commercial"&&!(type==="fishplant"&&t.zone==="industry"))continue;if(!neighbors(y*W+x).some(k=>state.tiles[k].road&&state.tiles[k].terrain!=="water"))continue;sites.push({x,y,score:(t.zone?3:0)+(t.terrain==="grass"?1:0)+rng()})}
 let s=sites.sort((a,b)=>b.score-a.score)[0];if(!s)return;let buyer=BUYERS[Math.floor(rng()*BUYERS.length)],capacity=Math.max(1,Math.round(TYPES[type].capacity*(.65+rng()*.55))),cost=buildCost(type,capacity);
 let q={id:r.seq++,x:s.x,y:s.y,type,name:autoBuildingName(s.x,s.y,type),company:buyer[0],strategy:buyer[1],capacity,cost,status:"pending",month:state.month};r.requests.unshift(q);r.requests=[...r.requests.filter(q=>["pending","building"].includes(q.status)),...r.requests.filter(q=>!["pending","building"].includes(q.status)).slice(0,100)];
 regionalNews("Ny privat byggesøknad",q.company+" ønsker å etablere "+q.name+" i "+d.name+" med egen finansiering.","Næring",d.id)
}
function renderCompanies(){let r=regionalState(),assets=state.assets.filter(a=>a.owner==="private"&&(BUSINESS[a.type]||REGION_TYPES[a.type])),pending=r.requests.filter(q=>q.status==="pending");$("#main").innerHTML='<section class="panel"><h2>Privat næringsliv</h2><div class="business-stats"><div><small>Private virksomheter</small><strong>'+fmt(assets.length)+'</strong></div><div><small>Arbeidsplasser</small><strong>'+fmt(assets.reduce((n,a)=>n+(a.bankrupt?0:assetOps(a).staff),0))+'</strong></div><div><small>Under bygging</small><strong>'+fmt(r.requests.filter(q=>q.status==="building").length)+'</strong></div><div><small>Stengt</small><strong>'+fmt(assets.filter(a=>a.bankrupt).length)+'</strong></div></div><p>Private aktører søker når de ser et marked. De betaler byggingen, leier inn ansatte og tilpasser driften selv.</p>'+button("Byggesøknader: "+(r.privateAuto?"delegert":"manuelt"),"policy","primary")+'</section><section class="panel"><h2>Søknader ('+pending.length+')</h2>'+(pending.map(q=>'<article class="card"><h3>'+esc(q.name)+'</h3><p>'+esc(q.company)+' · '+esc(districtName(q.x,q.y))+'</p><p>Privat investering '+kr(q.cost)+'</p><div class="actions">'+button("Godkjenn","yes-"+q.id,"primary")+button("Avslå","no-"+q.id,"danger")+'</div></article>').join("")||'<p class="sub">Ingen søknader venter nå.</p>')+'</section><section class="panel"><h2>Virksomheter</h2>'+assets.map(a=>{let p=operatingReport(a);return '<div class="grant-row"><div><b>'+esc(a.name)+'</b><p>'+esc(a.privateOwner||"Privat eier")+' · '+(a.bankrupt?"Stengt":fmt(p.staff)+" årsverk · "+money(p.net)+"/mnd.")+'</p><p>Privat likviditet: '+money(a.companyCash||0)+'</p></div>'+button("Innsyn","asset-"+a.id)+'</div>'}).join("")+'</section><section class="panel"><h2>Historikk</h2>'+r.requests.slice(0,20).map(q=>'<div class="history-item">'+esc(q.name)+' · '+({pending:"Venter",building:"Bygges",opened:"Åpnet",denied:"Avslått",blocked:"Blokkert"}[q.status]||q.status)+'<small> · '+date({month:q.month})+'</small></div>').join("")+'</section>';hook(v=>{if(v==="policy"){r.privateAuto=!r.privateAuto;save();render();return}if(v.startsWith("asset-")){assetDetail(byId(+v.slice(6)));return}let q=r.requests.find(q=>q.id===+v.split("-")[1]);if(q){privateDecision(q,v.startsWith("yes-"));save();render()}},$("#main"))}
function recordRegionalEconomy(b){if(b.net<0&&state.month%3===0)regionalNews("Kommunen går med underskudd","Månedens driftsresultat var "+kr(b.net)+". Investeringer, bemanning, inntekter og finansiering må ses i sammenheng.","Økonomi")}
function renderRegionalNews(){let r=regionalState();$("#main").innerHTML='<section class="panel"><h2>'+esc(state.name.replace(/ kommune$/i,""))+' Tidende</h2><p class="sub">Lokalavisen følger faktiske investeringer, arbeidsmarked, bydeler og næringsliv.</p></section>'+r.news.map(n=>'<article class="card"><div class="row"><small>'+esc(n.kind)+' · '+date({month:n.month})+'</small></div><h3>'+esc(n.title)+'</h3><p>'+esc(n.text)+'</p>'+(n.district?button("Se bydelen","district-"+n.district):"")+'</article>').join("")+'<section class="panel"><h2>Kommunens journal</h2>'+state.log.slice(0,25).map(l=>'<div class="history-item"><small>'+date({month:l.month})+'</small><br>'+esc(l.text)+'</div>').join("")+'</section>';hook(v=>districtDialog(v.slice(9)),$("#main"))}
function regionalFinancePanel(b){let base=b.net*12,proj=Array.from({length:4},(_,i)=>({year:2027+Math.floor(state.month/12)+i,net:base*(1+i*.012),cash:state.cash+base*(i+1)}));return '<section class="panel"><h2>Økonomisk utsikt</h2><p class="sub">En enkel fireårsprognose med dagens drift. Nye investeringer, vekst og prisendringer er ikke medregnet; ingen ekstra binding.</p>'+proj.map(p=>'<div class="row"><span>'+p.year+' · årsresultat</span><b class="'+(p.net>=0?"good":"bad")+'">'+kr(p.net)+'</b></div>').join("")+'<div class="row"><span>Privat investering vedtatt</span><b>'+kr(regionalState().requests.filter(q=>["building","opened"].includes(q.status)).reduce((n,q)=>n+q.cost,0))+'</b></div></section>'}
function regionalChallenges(){let d=regionSnapshot(),m=maritimeForecast(),r=regionalState();return [
 ["localtrust6","Bydeler som trives","Bebodde bydeler med minst 70 tilfredshet",d.rows.filter(x=>x.population>300&&x.trust>=70).length,6,100,15],
 ["localjobs4","Kort vei til arbeid","Bydeler med minst 70 % lokale jobber av arbeidsstyrken",d.rows.filter(x=>x.workers>100&&x.jobs>=x.workers*.7).length,4,90,13],
 ["localbus4","Grønn hverdag","Bydeler med minst 60 % kollektivdekning",d.rows.filter(x=>x.population>300&&x.coverage>=.6).length,4,90,14],
 ["private5","Næringsvekst","Åpnede private prosjekter",r.requests.filter(q=>q.status==="opened").length,5,80,12],
 ["private15","Et variert næringsliv","Åpnede private prosjekter",r.requests.filter(q=>q.status==="opened").length,15,130,20],
 ["contracts6","God innkjøpsstyring","Tildelte byggekontrakter",r.tenders.length,6,70,10],
 ["cruise3000","Cruiseturisme","Turister fra cruise/fly per måned",m.visitors,3000,110,17],
 ["fish500","Kystens arbeidsplasser","Fisk landet i tonn per måned",m.fish,500,90,14],
 ["fish300","Lokal verdiskaping","Fisk foredlet i tonn per måned",m.processed,300,110,17],
 ["cargo10000","Knute­punkt for handel","Gods i tonn per måned",m.cargo,10000,120,18],
 ["rent100","Boliger for alle","Kommunale utleieboliger",state.assets.filter(a=>a.type==="housing").reduce((n,a)=>n+a.capacity,0),100,80,12],
 ["campus1","Kunnskapsbyen","Åpne universiteter",state.assets.filter(a=>a.type==="university").length,1,110,18],
 ["students1000","Studentbyen","Studenter ved lokale universitet",state.assets.filter(a=>a.type==="university").reduce((n,a)=>n+studyEnrollment(a),0),1000,110,16],
 ["studenthomes200","Et hjem for studentene","Utleide studenthybler",state.assets.filter(a=>a.type==="studenthousing").reduce((n,a)=>n+studentHousingOccupied(a),0),200,90,14],
 ["practice100","Fra studier til arbeidsliv","Lokale praksisplasser",state.assets.filter(a=>a.type==="university").reduce((n,a)=>n+studyPlacements(a).reduce((m,p)=>m+p.placements,0),0),100,100,15],
 ["upper2000","Løft for videregående","Ferdige elevplasser i videregående",state.assets.filter(a=>a.type==="upper").reduce((n,a)=>n+a.capacity,0),2000,90,14],
 ["hubs4","Regionale knutepunkt","Åpne bussterminaler",state.assets.filter(a=>["terminal","busstation"].includes(a.type)).length,4,100,15],["express3","Reis langt, betal mindre","Ekspresslinjer i drift",state.routes.filter(r=>r.express&&transitStats(r).valid).length,3,110,16],["toll2","Samferdselsfinansiering","Godkjente bomringprosjekter",transportRegionalState().tollPlans.filter(p=>p.status==="approved").length,2,90,13]
]}

// v0.6 transport supplements — political approval for road tolls, delegated terminals and express contracts.
TYPES.busstation={name:"Bussterminal",icon:"▣",color:"#709aaa",base:11,cost:36000,capacity:160,op:0,unit:"avganger/dag"};
OPS_PROFILE.busstation=[.026,.068,.45,"traffic"];
function transportRegionalState(s=state){let r=regionalState(s);r.transport??={tollPlans:[],lastTollCheck:-99,lastTerminal:-99,lastExpress:-99,expressContracts:[],terminalAuto:true,expressAuto:true,tollAuto:true};return r.transport}
function tollForecastLegacy(t,count=null){
 if(!roadUsable(t.x,t.y))return {passages:0,revenue:0,cost:0,net:0};
 let group=count??state.tolls.filter(q=>q.status==="active"&&q.group&&q.group===t.group).length;
 let local=localCatchment(t.x,t.y,7),road=tile(t.x,t.y).road,capacity=road==="state"?1.4:road==="county"?1.18:1;
 let passages=Math.round(Math.max(0,(t.ringId||t.proposed?450+local.population*.20:3600+state.pop*.018)*capacity*Math.exp(-t.rate*.012))*30*(1+visitorBoost()*.12));
 let revenue=passages*t.rate*(1-.45*(t.ev||0)/100)*(t.hourRule&&group>1?.72:1)*(t.cap?Math.min(1,t.cap/45):1)/1e6,cost=.035+passages*.00000014;
 return {passages,revenue,cost,net:revenue-cost}
}
function tollPlanForecast(p,values=p){
 let stations=p.points.map(q=>tollForecast({...q,...values,proposed:true},p.points.length));return {stations,passes:stations.reduce((n,q)=>n+q.passages,0),income:stations.reduce((n,q)=>n+q.revenue,0),cost:stations.reduce((n,q)=>n+q.cost,0),net:stations.reduce((n,q)=>n+q.net,0),investment:p.points.length*1.5,trust:Math.min(6,values.rate/18+p.points.length*.25)}
}
function trafficTollProposal(force=false){
 let r=transportRegionalState(),u=state.admin.units.traffic;if(!r.tollAuto||!u.auto||u.priority==="savings"||r.tollPlans.some(p=>p.status==="proposal"))return null;
 if(!force&&state.month-r.lastTollCheck<8)return null;r.lastTollCheck=state.month;
 let g=regionSnapshot(),candidates=g.rows.filter(d=>d.population+d.jobs>=4500&&!r.tollPlans.some(p=>p.district===d.id&&(p.status==="approved"||p.status==="sent"||state.month-p.month<18)));
 candidates=candidates.sort((a,b)=>(b.population+b.jobs)*(1+b.traffic*.5)-(a.population+a.jobs)*(1+a.traffic*.5));
 for(let d of candidates){
  let gates=[],seen=new Set();for(let y=d.sec.y*SECTOR;y<(d.sec.y+1)*SECTOR;y++)for(let x=d.sec.x*SECTOR;x<(d.sec.x+1)*SECTOR;x++){if(!roadUsable(x,y)||tile(x,y).terrain==="water"||state.tolls.some(t=>t.x===x&&t.y===y&&t.status!=="denied"))continue;if(!neighbors(y*W+x).some(k=>{let b=point(k);return sectorId(b.x,b.y)!==d.id&&roadUsable(b.x,b.y)}))continue;let k=y*W+x;if(seen.has(k))continue;seen.add(k);gates.push({x,y,score:localCatchment(x,y,5).population+(tile(x,y).road==="state"?2500:tile(x,y).road==="county"?1500:0)})}
  let points=[];for(let p of gates.sort((a,b)=>b.score-a.score)){if(points.some(q=>Math.abs(q.x-p.x)+Math.abs(q.y-p.y)<3))continue;points.push({x:p.x,y:p.y});if(points.length>=8)break}
  if(points.length<1)continue;
  let localRoadCost=d.roads*.026,busCost=state.routes.filter(q=>q.active&&q.path.some(p=>sectorId(p.x,p.y)===d.id)).reduce((n,q)=>n+transitStats(q).cost*.5,0),investment=state.admin.history.filter(x=>x.unit==="traffic"&&state.month-x.month<12).reduce((n,x)=>n+x.cost,0);
  let p={id:state.nextId++,district:d.id,name:d.name+(points.length===1?" bomstasjon":" bomring"),points,rate:Math.round(clamp(12+(d.traffic||0)*8+d.population/14000,12,41)),rush:Math.round(clamp(18+(d.traffic||0)*10,20,55)),hourRule:true,cap:60,ev:50,status:"proposal",month:state.month,roadCost:localRoadCost,busCost,investmentNeed:investment,population:d.population,jobs:d.jobs};
  if(tollPlanForecast(p).net<.05)continue;r.tollPlans.unshift(p);regionalNews("Forslag om bomring i "+d.name,"Samferdsel foreslår "+points.length+" innfartsstasjoner. Saken må vedtas manuelt før det sendes søknad.","Samferdsel",d.id);log("Samferdsel: "+p.name+" venter på ditt vedtak.");return p
 }
 return null
}
function submitTollPlan(p){
 if(p.status!=="proposal")return false;
 if(!p.points.every(q=>roadUsable(q.x,q.y)&&!state.tolls.some(t=>t.x===q.x&&t.y===q.y&&t.status!=="denied"))){toast("En eller flere veier er endret. Avslå forslaget og be om ny vurdering.");return false}
 let cost=tollPlanForecast(p).investment;if(!spend(cost))return false;
 p.status="sent";p.sent=state.month;p.tollIds=[];
 for(let [i,q] of p.points.entries()){let id=state.nextId++;p.tollIds.push(id);state.tolls.push({id,...q,ringId:p.id,name:p.name+" "+(i+1),group:p.name,rate:p.rate,rush:p.rush??p.rate,hourRule:p.hourRule,cap:p.cap,ev:p.ev,status:"pending"})}
 state.permits.push({kind:"toll-ring",target:p.id,name:"Samlet søknad: "+p.name,status:"pending",due:state.month+3});
 regionalNews("Bomringssøknad sendt",p.name+" er vedtatt. Ingen inntekter før veimyndigheten har godkjent søknaden.","Samferdsel",p.district);return true
}
function completeTollRing(permit,success){
 let p=transportRegionalState().tollPlans.find(q=>q.id===permit.target);if(!p)return;
 success=success&&p.tollIds.every(id=>state.tolls.some(t=>t.id===id&&roadUsable(t.x,t.y)));p.status=permit.status=success?"approved":"denied";
 for(let t of state.tolls.filter(t=>t.ringId===p.id))t.status=success?"active":"denied";
 if(success){state.satisfaction=clamp(state.satisfaction-tollPlanForecast(p).trust,10,100);regionalNews(p.name+" åpnet","Samlet søknad godkjent. Forventet netto "+kr(tollPlanForecast(p).net)+"/mnd. Bomtakst påvirker transportkostnadene.","Samferdsel",p.district)}else regionalNews("Bomring avslått",p.name+" fikk ikke tillatelse. Ingen bominntekter starter.","Samferdsel",p.district);
}
function tollPlanDialog(p){let q=tollPlanForecast(p),d=state.districts[p.district]||p.district;modal(p.name,'<span class="pill warn">Krever ditt manuelle vedtak</span><p>'+fmt(p.population)+' innbyggere · '+fmt(p.jobs)+' arbeidsplasser i '+esc(d)+' · '+p.points.length+' foreslåtte innfartsstasjoner.</p><div class="business-stats"><div><small>Veidrift / mnd.</small><strong>'+kr(p.roadCost)+'</strong></div><div><small>Bussdrift / mnd. (andel)</small><strong>'+kr(p.busCost)+'</strong></div><div><small>Investering</small><strong>'+kr(q.investment)+'</strong></div><div><small>Netto bominntekt / mnd.</small><strong>'+kr(q.net)+'</strong></div></div><p>Samferdsel har gjennomført '+kr(p.investmentNeed)+' i tiltak siste 12 måneder. Beregnet '+fmt(q.passes)+' passeringer/mnd. Brutto '+kr(q.income)+' minus drift '+kr(q.cost)+'.</p><p>Takst '+p.rate+' kr · '+(p.hourRule?"Felles timesregel":"Individuell betaling")+' · '+p.ev+' % elbilrabatt. Mulig fall i tillit: ~'+dec(q.trust)+' poeng. Plasseringene er valgt på trafikkerbare innfartsveier i en travel bydel, ikke en garantert fullstendig fysisk ring.</p>'+p.points.map((a,i)=>'<div class="grant-row"><div><b>Stasjon '+(i+1)+'</b><p>Rute '+(a.x+1)+' / '+(a.y+1)+' · '+fmt(q.stations[i].passages)+' passeringer/mnd.</p></div>'+button("Vis på kart","point-"+i)+'</div>').join("")+'<div class="actions">'+button("Vedta og send samlet søknad","approve-ring","primary")+button("Endre takst og regler","edit-ring")+button("Avslå","deny-ring","danger")+'</div>');
 hook(v=>{if(v==="approve-ring"){if(submitTollPlan(p)){save();closeModal();render();toast("Søknaden er sendt til veimyndigheten.")}}else if(v==="deny-ring"){p.status="rejected";save();closeModal();render()}else if(v==="edit-ring"){form("Bomring – takster",field("Navn","name",p.name,"text")+field("Takst (kr)","rate",p.rate,"number",0,100)+field("Rushtid (kr)","rush",p.rush??p.rate,"number",0,150)+check("Felles timesregel","hourRule",p.hourRule)+field("Månedlig passeringstak (0 = ingen)","cap",p.cap,"number",0,200)+field("Elbilrabatt (%)","ev",p.ev,"number",0,100),"Lagre forslag",f=>{p.name=String(f.get("name"));p.rate=+f.get("rate");p.rush=+f.get("rush");p.hourRule=f.has("hourRule");p.cap=+f.get("cap");p.ev=+f.get("ev");save();tollPlanDialog(p)})}else if(v.startsWith("point-")){let q=p.points[+v.slice(6)];selected=q;tab="map";tool="inspect";pan={x:(W/2-q.x-.5)*matrix.cell,y:(H/2-q.y-.5)*matrix.cell};closeModal();render()}},$("#modalBody"))
}
function terminalRoad(a){let best=[];for(let c of assetCells(a))for(let k of neighbors(cellKey(c))){let q=point(k);if(roadUsable(q.x,q.y)&&tile(q.x,q.y).terrain!=="water")best.push(q)}return best.sort((a,b)=>(tile(b.x,b.y).road==="county"?1:0)-(tile(a.x,a.y).road==="county"?1:0))[0]}
function terminalDirector(force=false){
 let r=transportRegionalState(),u=state.admin.units.traffic;if(!r.terminalAuto||!u.auto||u.priority==="savings"||(!force&&state.month-r.lastTerminal<(growthMandate(u)?2:5)))return null;r.lastTerminal=state.month;
 let existing=[...state.assets,...municipalProjects().filter(p=>p.status==="building").map(p=>p.asset)].filter(a=>["terminal","busstation"].includes(a.type));
 let d=regionSnapshot().rows.filter(d=>d.population+d.jobs>=5500&&d.roads>3&&!existing.some(a=>sectorId(a.x,a.y)===d.id)).sort((a,b)=>b.population+b.jobs-a.population-a.jobs)[0];if(!d)return null;
 let sites=[];for(let y=d.sec.y*SECTOR;y<(d.sec.y+1)*SECTOR;y++)for(let x=d.sec.x*SECTOR;x<(d.sec.x+1)*SECTOR;x++){if(!siteAvailable(x,y)||!terminalRoad({x,y}))continue;let c=localCatchment(x,y,6),stops=state.stops.filter(t=>Math.abs(t.x-x)+Math.abs(t.y-y)<=3).length;sites.push({x,y,score:c.population+stops*650+(tile(x,y).terrain==="grass"?250:0)})}
 let p=sites.sort((a,b)=>b.score-a.score)[0];if(!p)return null;let capacity=Math.round(clamp((d.population+d.jobs)/180,100,360)),cost=buildCost("busstation",capacity);if(!affordableTransport(cost)||!unitSpend("traffic",cost))return null;
 let a={id:state.nextId++,x:p.x,y:p.y,type:"busstation",capacity,name:d.name+" bussterminal",owner:"municipal",condition:100,age:0,quality:"normal",maintenance:1,autoName:true};let project=queuePublicAsset(a,cost,"traffic");if(!project){state.cash+=cost;state.fiscal.used-=cost;u.spent-=cost;return null}
 adminLog("traffic","Bestilt "+a.name+" etter vurdering av innbyggere, arbeid og kollektivbehov. Entreprenør valgt ved anbud.",cost);regionalNews("Ny bussterminal i "+d.name,"Samferdsel investerer "+kr(cost)+" i et knutepunkt for buss og fremtidige ekspressruter.","Samferdsel",d.id);return project
}
const EXPRESS_BIDDERS=[{name:"Fjordbuss Ekspress AS",factor:.76,quality:83},{name:"Nordkyst Mobilitet AS",factor:.83,quality:94},{name:"Solvik Bussdrift AS",factor:.89,quality:90}];
function expressDirector(force=false){
 let t=transportRegionalState(),u=state.admin.units.traffic;if(!t.expressAuto||!u.auto||u.priority==="savings"||(!force&&state.month-t.lastExpress<3))return null;t.lastExpress=state.month;
 let hubs=state.assets.filter(a=>["terminal","busstation"].includes(a.type)&&terminalRoad(a)),choices=[];
 for(let i=0;i<hubs.length;i++)for(let j=i+1;j<hubs.length;j++){let a=hubs[i],b=hubs[j],idA=sectorId(a.x,a.y),idB=sectorId(b.x,b.y);if(idA===idB||state.routes.some(r=>r.express&&((r.express.a===a.id&&r.express.b===b.id)||(r.express.a===b.id&&r.express.b===a.id))))continue;let path=pathBetween(terminalRoad(a),terminalRoad(b));if(!path||path.length<16||path.length>150)continue;let popA=localCatchment(a.x,a.y,8).population,popB=localCatchment(b.x,b.y,8).population;if(popA+popB<7500)continue;choices.push({a,b,path,score:(popA+popB)/Math.sqrt(path.length),demand:popA+popB})}
 let q=choices.sort((a,b)=>b.score-a.score)[0];if(!q)return null;
 let mode=regionalState().autoTender,offers=EXPRESS_BIDDERS.map(a=>({...a,price:Math.round((1.8+q.path.length*.012)*a.factor*100)/100})),offer=offers.sort((a,b)=>mode==="cheap"?a.price-b.price:mode==="fast"?b.quality-a.quality:(b.quality/b.price-a.quality/a.price))[0];
 if(!affordableTransport(offer.price)||!unitSpend("traffic",offer.price))return null;
 let stopAt=p=>{let s=state.stops.find(s=>s.x===p.x&&s.y===p.y);if(!s){s={id:state.nextId++,...p,name:districtName(p.x,p.y)+" terminalstopp"};state.stops.push(s)}return s.id};
 let stops=[stopAt(q.path[0]),stopAt(q.path.at(-1))],fare=Math.max(8,Math.min(20,Math.round((state.routes.filter(r=>!r.express).reduce((n,r)=>n+r.fare,0)/Math.max(1,state.routes.filter(r=>!r.express).length)||26)*.75))),name="Ekspress: "+districtName(q.a.x,q.a.y)+" – "+districtName(q.b.x,q.b.y);
 let r={id:state.nextId++,name,stops,path:q.path,buses:Math.round(clamp(q.demand/15000,2,6)),frequency:5,fare,active:true,managedBy:"traffic",openMonth:state.month+1,express:{a:q.a.id,b:q.b.id,operator:offer.name,factor:offer.factor,quality:offer.quality,offers,award:state.month,mobilization:offer.price}};
 state.routes.push(r);t.expressContracts.unshift({route:r.id,name,operator:offer.name,month:state.month,price:offer.price,factor:offer.factor});t.expressContracts=t.expressContracts.slice(0,50);
 adminLog("traffic",name+": "+offer.name+" vant driftsanbud. Åpner om 1 måned; lavere billettpris og kontraktskostnad.",offer.price);regionalNews("Ekspressbuss på anbud",name+" får "+offer.name+" som operatør. Billetten koster "+fare+" kr. Beregnet drift er "+fmt((1-offer.factor)*100)+" % rimeligere enn tilsvarende ordinær linje.","Samferdsel",sectorId(q.a.x,q.a.y));return r
}
function transportRegionalStep(force=false){invalidateRegion();invalidateCatchment();let p=trafficTollProposal(force);let t=terminalDirector(force),e=expressDirector(force);return !!(p||t||e)}
function transportRegionalPanel(){let t=transportRegionalState(),plans=t.tollPlans,terminals=state.assets.filter(a=>["terminal","busstation"].includes(a.type)),pending=municipalProjects().filter(p=>p.status==="building"&&p.asset.type==="busstation"),express=state.routes.filter(r=>r.express);
 return '<section class="panel"><h2>Bomringforslag</h2><p>Direktøren ser etter travle innfartsveier og samferdselskostnader. Ingen bomringssøknad kan sendes uten ditt vedtak.</p>'+plans.filter(p=>p.status==="proposal").map(p=>'<div class="grant-row"><div><b>'+esc(p.name)+'</b><p>'+p.points.length+' stasjoner · beregnet '+kr(tollPlanForecast(p).net)+'/mnd netto</p><span class="pill warn">Avventer vedtak</span></div>'+button("Behandle","ringplan-"+p.id,"primary")+'</div>').join("")+(plans.some(p=>p.status==="proposal")?"":'<p class="sub">Ingen nye forslag nå.</p>')+plans.filter(p=>["sent","approved","denied"].includes(p.status)).slice(0,8).map(p=>'<div class="row"><span>'+esc(p.name)+'</span><b>'+({sent:"Søknad sendt",approved:"Godkjent",denied:"Avslått"}[p.status])+'</b></div>').join("")+'<div class="actions">'+button("Be direktøren vurdere","transport-review")+button("Mandat","transport-policy")+'</div></section><section class="panel"><h2>Bussterminaler og ekspressbuss</h2><p>Direktøren bygger terminaler etter lokalt behov, og konkurranseutsetter lange linjer mellom knutepunkt. Billetter og driftskostnader er lavere enn sammenlignbare ordinære ruter i modellen.</p>'+terminals.map(a=>'<div class="grant-row"><div><b>'+esc(a.name)+'</b><p>'+a.capacity+' avganger/dag</p></div>'+button("Drift","hub-"+a.id)+'</div>').join("")+pending.map(p=>'<div class="grant-row"><div><b>'+esc(p.asset.name)+'</b><p>Åpner '+date({month:p.due})+' · '+esc(p.tender?.name||"Byggeprosjekt")+'</p></div>'+button("Prosjekt","hubproj-"+p.id)+'</div>').join("")+express.map(r=>{let p=transitStats(r);return '<div class="grant-row"><div><b>'+esc(r.name)+'</b><p>'+esc(r.express.operator)+' · '+r.fare+' kr · '+(r.openMonth>state.month?"Åpner "+date({month:r.openMonth}):fmt(p.riders)+' reiser/mnd.')+'</p></div>'+button("Kontrakt","express-"+r.id)+'</div>'}).join("")+(express.length?"":'<p class="sub">Ingen ekspressruter ennå. Minst to åpne terminaler med sammenhengende vei og reisegrunnlag kreves.</p>')+'</section>'
}
function transportRegionalAction(v){
 if(v==="transport-review"){if(transportRegionalStep(true))toast("Direktøren har foreslått eller startet nye tiltak.");else toast("Ingen nye tiltak med tilstrekkelig behov eller disponible midler.");save();render();return true}
 if(v==="transport-policy"){let t=transportRegionalState();form("Samferdsel – mandat",check("Foreslå bomringer (alltid manuell godkjenning)","toll",t.tollAuto)+check("Bygg bussterminaler automatisk","hubs",t.terminalAuto)+check("Konkurranseutsett ekspressruter automatisk","express",t.expressAuto),"Vedta",f=>{t.tollAuto=f.has("toll");t.terminalAuto=f.has("hubs");t.expressAuto=f.has("express");transportRegionalStep(true);save();closeModal();render()});return true}
 if(v.startsWith("ringplan-")){let p=transportRegionalState().tollPlans.find(p=>p.id===+v.slice(9));if(p)tollPlanDialog(p);return true}
 if(v.startsWith("hub-")){assetDetail(byId(+v.slice(4)));return true}
 if(v.startsWith("hubproj-")){let p=municipalProjects().find(p=>p.id===+v.slice(8));if(p)publicProjectDialog(p);return true}
 if(v.startsWith("express-")){let r=state.routes.find(r=>r.id===+v.slice(8));if(!r)return true;let p=transitStats(r);modal(r.name,'<p>Operatør: <b>'+esc(r.express.operator)+'</b> · Billettpris '+r.fare+' kr · '+(r.openMonth>state.month?"Åpner "+date({month:r.openMonth}):"I drift")+'</p><div class="business-stats"><div><small>Reiser/mnd.</small><strong>'+fmt(p.riders)+'</strong></div><div><small>Inntekt</small><strong>'+kr(p.revenue)+'</strong></div><div><small>Drift</small><strong>'+kr(p.cost)+'</strong></div><div><small>Netto</small><strong>'+kr(p.net)+'</strong></div></div><h3>Tilbud i anbudskonkurransen</h3>'+r.express.offers.map(o=>'<div class="row"><span>'+esc(o.name)+'</span><b>'+kr(o.price)+' oppstart · '+fmt(o.factor*100)+' % av referansedrift</b></div>').join("")+'<p class="sub">Entreprenøren står for driften. Oppstart betales av etatens ramme, ordinær bussdrift og billettinntekter føres i regnskapet.</p>');return true}return false
}

function finishTerminalStop(a){let q=terminalRoad(a);if(!q)return null;let s=state.stops.find(s=>s.x===q.x&&s.y===q.y);if(!s){s={id:state.nextId++,...q,name:a.name};state.stops.push(s)}return s}

// v0.7 — identitet, samordning, utdanning og campus.
Object.assign(TYPES,{
 university:{name:"Universitet",icon:"🎓",color:"#b199ce",base:220,cost:370000,capacity:1000,op:0,unit:"studieplasser",stateOwned:true},
 studenthousing:{name:"Studentboliger",icon:"⌂",color:"#c7ad88",base:8,cost:850000,capacity:80,op:0,unit:"hybler"},
 bar:{name:"Studentkafé og bar",icon:"☕",color:"#c78c9b",base:2,cost:55000,capacity:70,op:0,unit:"sitteplasser",business:"bar"}
});
REGION_TYPES.studenthousing=TYPES.studenthousing;
OPS_PROFILE.university=[1/14,.085,.28,"welfare"];
OPS_PROFILE.studenthousing=[1/75,.068,.35,"welfare"];
BUSINESS.bar={...BUSINESS.restaurant,price:95,reference:95,variable:28,staff:5,appeal:4};
const YOUTH_NAMES=["Gnist","Frisonen","Puls","Lykta","Mellomrommet","Verkstedet","Utsikten","Neon","Loftet","Horisont","Kuben","Sidelinja","Fyrlyset","FriFlyt","Magneten","Kompasset","Havna","Krysspunkt","Lun","Vega","Skråplanet","EkkoLab","Bakgården","Stjernestøv","Signal","Bølgen","Kollektivet","Studio Nova","Grønn Sone","Tind","Fabel","Lavvoen","Sving","Moloen","Sporet","Fyrtårnet"];
const PLACE_NAMES=["Furulund","Bjørkeholt","Eikeli","Solenga","Lyngbakken","Varden","Myrgløtt","Høydedraget","Elvebredden","Kysttun","Sjøgløtt","Hasselåsen","Granstien","Rosenhagen","Skoglia","Fjellro","Vårheim","Engvoll","Strandly","Måkeberget","Fossli","Kvernvollen","Kveldssol","Bekkedalen","Ravnekollen","Lindetun","Stjernevik","Vestervang","Østervoll","Nordlys","Solsiden","Vikengen","Havblikk","Bergkrystallen","Dalsro","Bøkeskogen","Knausen","Løvenga","Røsslyng","Mellomenga"];
function districtLabel(s,x,y){return s.districts?.[sectorId(x,y)]||SECTORS.find(d=>d.id===sectorId(x,y))?.name||"Solvik"}
function generatedOld(a,s){
 if(!a||a.autoName===false||!TYPES[a.type])return false;
 if(a.generated07)return true;
 const name=String(a.name||""),base=districtLabel(s,a.x,a.y)+" "+TYPES[a.type].name.toLowerCase();
 return name===base||name.startsWith(base+" ")&&/^\d+$/.test(name.slice(base.length+1))||(a.autoName!==false&&a.owner==="county"&&name===TYPES[a.type].name);
}
function uniqueBuildingName(s,x,y,type,id=null,used=null){
 const d=TYPES[type],district=districtLabel(s,x,y),tag=d.name.toLowerCase();
 const taken=used||new Set([...s.assets,...(s.projects||[]).filter(p=>p.status==="building"&&p.target!==id).map(p=>p.asset),...(s.permits||[]).filter(p=>p.status==="pending").map(p=>({id:p.target,name:p.facilityName})),...(s.region?.requests||[]).filter(p=>p.status==="pending")].filter(a=>a.id!==id).map(a=>String(a.name||"").toLowerCase()));
 const pool=type==="club"?YOUTH_NAMES:PLACE_NAMES,offset=((x*31+y*17+type.length*13)%pool.length+pool.length)%pool.length;
 const options=type==="club"?Array.from({length:pool.length},(_,i)=>pool[(i+offset)%pool.length]+" – "+district):[district+" "+tag,...Array.from({length:pool.length},(_,i)=>pool[(i+offset)%pool.length]+" "+tag+" – "+district)];
 for(let name of options)if(!taken.has(name.toLowerCase()))return name;
 for(let i=0;i<pool.length;i++)for(let j=0;j<PLACE_NAMES.length;j++){let name=pool[i]+" "+PLACE_NAMES[j]+" "+tag+" – "+district;if(!taken.has(name.toLowerCase()))return name}
 return district+" "+PLACE_NAMES[offset]+" "+String.fromCharCode(65+x%26)+String.fromCharCode(65+y%26)+" "+tag;
}
const GROUPABLE=new Set(["school","secondary","kind","care","club","sports","culture","library"]);
function serviceSpacing(type){return ({club:7,library:9,school:9,secondary:11,upper:15,museum:12,university:20,care:7,kind:5,sports:7,culture:9,water:7,sewer:7,energy:7})[type]||5}
function cellDistance(a,b){return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))}
function sameServiceNearby(type,x,y){const pt={x,y};return state.assets.some(a=>a.type===type&&assetCells(a).some(c=>cellDistance(c,pt)<serviceSpacing(type)))||municipalProjects().some(p=>p.status==="building"&&p.asset.type===type&&assetCells(p.asset).some(c=>cellDistance(c,pt)<serviceSpacing(type)))||state.permits.some(p=>p.status==="pending"&&p.kind==="facility"&&p.type===type&&cellDistance(p,pt)<serviceSpacing(type))}
function migrateCivic07(s){
 if(s.civic07)return;
 const generated=new Set(s.assets.filter(a=>generatedOld(a,s)).map(a=>a.id)),used=new Set(s.assets.filter(a=>!generated.has(a.id)).map(a=>a.name.toLowerCase()));let renamed=0,merged=0;
 for(let a of s.assets){if(!generated.has(a.id))continue;let name=uniqueBuildingName(s,a.x,a.y,a.type,a.id,used);if(name!==a.name)renamed++;a.name=name;a.autoName=true;a.generated07=true;used.add(name.toLowerCase())}
 for(let p of s.projects||[]){if(p.status==="building"&&!p.target&&generatedOld(p.asset,s)){p.asset.name=uniqueBuildingName(s,p.asset.x,p.asset.y,p.asset.type,p.asset.id,used);p.asset.generated07=true;p.asset.autoName=true;used.add(p.asset.name.toLowerCase())}}
 // Administrative consolidation only: keep every physical site and preserve capacity, staff and budgets.
 const busy=new Set((s.projects||[]).filter(p=>p.status==="building").map(p=>p.target).filter(Boolean));
 for(const l of s.market?.listings||[])if(["listed","open","bidding","active"].includes(l.status))busy.add(l.asset);
 for(const e of s.events||[])if(!e.resolved&&e.asset)busy.add(e.asset);
 const removed=new Set();
 for(const a of s.assets){
  if(removed.has(a.id)||!generated.has(a.id)||!GROUPABLE.has(a.type)||a.owner!=="municipal"||busy.has(a.id)||a.ops?.auto===false)continue;
  for(const b of s.assets){
   if(a.id===b.id||removed.has(b.id)||!generated.has(b.id)||b.owner!==a.owner||b.type!==a.type||busy.has(b.id)||b.ops?.auto===false||sectorId(a.x,a.y)!==sectorId(b.x,b.y)||cellDistance(a,b)>2)continue;
   let cells=[...assetCells(a),...assetCells(b)];if(cells.length>6||!cells.every(c=>[a.id,b.id].includes(s.tiles[c.y*W+c.x].asset)))continue;
   const ao=a.ops||{...recommendation(a),auto:true},bo=b.ops||{...recommendation(b),auto:true},total=a.capacity+b.capacity;
   a.branches??=[{name:a.name,x:a.x,y:a.y,capacity:a.capacity}];a.branches.push(...(b.branches||[{name:b.name,x:b.x,y:b.y,capacity:b.capacity}]));
   a.condition=(a.condition*a.capacity+b.condition*b.capacity)/total;a.age=Math.max(a.age,b.age);a.capacity=total;a.footprint=cells;a.ops={staff:ao.staff+bo.staff,budget:ao.budget+bo.budget,auto:true,last:null};
   for(let c of cells)s.tiles[c.y*W+c.x].asset=a.id;
   removed.add(b.id);merged++;
  }
 }
 s.assets=s.assets.filter(a=>!removed.has(a.id));for(let p of s.projects||[])if(p.status==="building"&&p.target){let a=s.assets.find(a=>a.id===p.target);if(a)p.asset.name=a.name}
 s.civic07={renamed,merged,month:s.month};if(renamed||merged){s.log.unshift({month:s.month,text:"v0.7: "+renamed+" genererte byggnavn fornyet; "+merged+" nærliggende tilbud samordnet som avdelinger. Kapasitet, tomter og vedtatte driftsressurser beholdt."});s.log=s.log.slice(0,100)}
}
function planCapacityUpgrade(a,extra,unit,external=false){
 if(!a||extra<1||a.owner!=="municipal"&&!external||municipalProjects().some(p=>["building","paused"].includes(p.status)&&p.target===a.id)||activeListing(a))return false;
 const d=TYPES[a.type],max=d.capacity*Math.max(3,assetCells(a).length*3);extra=Math.floor(Math.min(extra,max-a.capacity));if(extra<Math.max(1,Math.round(d.capacity*.12)))return false;
 const fullCost=Math.max(1,buildCost(a.type,extra,a.quality)-d.base*.65),cost=external?fullCost*.18:fullCost;
 if(!unitSpend(unit,cost))return false;
 municipalProjects().push({id:state.nextId++,target:a.id,kind:"capacity",asset:{...a,capacity:a.capacity+extra},cells:[],cost,unit,external,status:"building",start:state.month,due:state.month+constructionDuration(a.type,extra)});
 adminLog(unit,"Utvider "+a.name+" med "+fmt(extra)+" "+d.unit+" (ingen ny dublett).",cost);return true;
}
function preferCapacity(type,need,unit){
 if(!GROUPABLE.has(type)&&!["water","energy","sewer","upper"].includes(type))return false;
 const d=TYPES[type],p=SERVICE_TYPES[type],extra=Math.max(Math.round(d.capacity*.25),Math.min(d.capacity,Math.ceil(p?need/p[1]:need)));
 // Expand where the existing offering actually has demand; don't enlarge an empty facility.
 const candidates=state.assets.filter(a=>a.type===type&&a.owner==="municipal"&&a.ops?.auto!==false&&a.capacity<d.capacity*Math.max(3,assetCells(a).length*3)&&!municipalProjects().some(p=>p.status==="building"&&p.target===a.id)).map(a=>({a,local:localCatchment(a.x,a.y,6).population/Math.max(1,a.capacity)})).sort((a,b)=>b.local-a.local);
 for(let {a,local} of candidates)if((local>Math.max(3,1/(SERVICE_TYPES[type]?.[0]||.1)*.55)||["water","energy","sewer"].includes(type))&&planCapacityUpgrade(a,extra,unit))return true;
 return false;
}

const STUDY_FIELDS=[["health","Helse og omsorg"],["education","Pedagogikk og oppvekst"],["tech","Teknologi og IT"],["business","Økonomi og ledelse"],["culture","Kultur, reiseliv og samfunn"]];
function educationState(s=state){return s.education??={campuses:[],requests:[],history:[],autoUpper:true,autoHousing:true,lastUpper:-999,lastHousing:-999}}
function campusAt(x,y,s=state){return educationState(s).campuses.find(c=>c.status!=="cancelled"&&c.cells.some(p=>p.x===x&&p.y===y))}
function campusAllows(x,y,type){let c=campusAt(x,y);if(!c)return type!=="studenthousing";if(c.x===x&&c.y===y)return type==="university";let z=c.zones?.[y*W+x];if(z==="green"||z==="research"||z==="university")return false;if(z==="road")return ["road","busstop"].includes(type);return ["studenthousing","road","busstop"].includes(type)}
function campusLand(x,y){let cells=[];for(let yy=Math.max(0,y-3);yy<=Math.min(H-1,y+3);yy++)for(let xx=Math.max(0,x-3);xx<=Math.min(W-1,x+3);xx++){let t=tile(xx,yy);if(isOpen(xx,yy)&&!t.zone&&!t.asset&&!t.road&&siteAvailable(xx,yy))cells.push({x:xx,y:yy})}return cells}
function studyEnrollment(a){return Math.round(Math.min(a.capacity,Math.max(0,state.pop*.035*(tech08("research")?1.05:1))*a.capacity/Math.max(a.capacity,state.assets.filter(b=>b.type==="university").reduce((n,b)=>n+b.capacity,0)))*clamp(opQuality(a)/90,.45,1)*(roadAccess(a)>.5?1:.70))}
function campusUniversity(c){return state.assets.find(a=>a.type==="university"&&a.campusId===c.id)}
function campusHousing(c){return state.assets.filter(a=>a.type==="studenthousing"&&(a.campusId===c.id||campusAt(a.x,a.y)?.id===c.id))}
function studentHousingOccupied(a){
 let c=educationState().campuses.find(c=>c.id===a.campusId)||campusAt(a.x,a.y),u=c&&campusUniversity(c);if(!u||!regionalAssetConfig(a).open)return 0;
 let houses=campusHousing(c).filter(h=>regionalAssetConfig(h).open).sort((a,b)=>a.id-b.id),demand=studyEnrollment(u)*.68,remaining=demand;
 for(let h of houses){let n=Math.max(0,Math.min(h.capacity,Math.floor(remaining*clamp(1-(regionalAssetConfig(h).fee-5200)/17000,.25,1))));if(h.id===a.id)return n;remaining-=n}return 0
}
function studentDemand(a){let weight=({bar:1.6,restaurant:.5,cinema:.36,shopping:.48,market:.42,culture:.2})[a.type]||0;if(!weight)return 0;
 return state.assets.filter(u=>u.type==="university"&&cellDistance(u,a)<=10).reduce((n,u)=>n+studyEnrollment(u)*weight*(1-cellDistance(u,a)/11),0)}
function studyPlacements(a){let students=studyEnrollment(a),fields=a.programs||["education","health","tech"],near=state.assets.filter(b=>cellDistance(a,b)<=12&&b.id!==a.id);let types={health:["care"],education:["school","secondary","kind","club"],tech:["energy","water","sewer","fishplant"],business:["shopping","market","hotel","conference"],culture:["club","museum","cinema","culture","amusement","bar"]};
 return fields.map(f=>({field:f,students:Math.floor(students/fields.length),placements:Math.min(Math.floor(students/fields.length*.22),Math.floor(near.filter(b=>types[f]?.includes(b.type)&&!b.bankrupt).reduce((n,b)=>n+assetOps(b).staff,0)*.18))}))}
function requestUniversity(x,y,cap,name){
 if(state.pop<20000||campusAt(x,y)||tile(x,y).zone||!siteAvailable(x,y)||state.assets.some(a=>a.type==="university"&&cellDistance(a,{x,y})<20))return false;
 const cells=campusLand(x,y);if(cells.length<6||!cells.some(p=>neighbors(cellKey(p)).some(k=>state.tiles[k].road&&state.tiles[k].road!=="pedestrian")))return false;
 const cost=buildCost("university",cap)*.18;if(!spend(cost))return false;
 const e=educationState(),c={id:state.nextId++,x,y,name,cells,status:"application",created:state.month};
 e.campuses.push(c);e.requests.push({id:state.nextId++,kind:"new",campus:c.id,name,capacity:cap,cost,status:"pending",due:state.month+4});log("Søknad om statlig universitet sendt: "+name);return true;
}
function requestStudyExpansion(a,field,extra){
 let e=educationState(),c=e.campuses.find(c=>c.id===a.campusId);if(!c||e.requests.some(r=>r.campus===c.id&&["pending","building"].includes(r.status))||municipalProjects().some(p=>p.status==="building"&&p.target===a.id))return false;
 let cost=Math.max(1,buildCost("university",extra)-TYPES.university.base*.65)*.18;if(!spend(cost))return false;
 for(let r of e.requests.filter(r=>r.campus===c.id&&r.status==="proposal"))r.status="approved";e.requests.push({id:state.nextId++,kind:"expand",campus:c.id,name:a.name,field,capacity:extra,cost,status:"pending",due:state.month+3});log("Søknad om flere studieplasser ved "+a.name);return true
}
function campusAccess(c,a){
 if(roadAccess(a)>.5||!state.admin.units.traffic.auto||state.admin.units.traffic.priority==="savings")return false;
 let available=new Set(c.cells.filter(p=>siteAvailable(p.x,p.y,null,"road")).map(cellKey)),goal=new Set(neighbors(cellKey(a)).filter(k=>available.has(k))),q=[],prev=new Map();
 for(let k of available)if(neighbors(k).some(n=>{let p=point(n);return roadUsable(p.x,p.y)})){q.push(k);prev.set(k,-1)}
 let path=null;for(let i=0;i<q.length;i++){let k=q[i];if(goal.has(k)){path=[];for(let n=k;n!==-1;n=prev.get(n))path.push(n);break}for(let n of neighbors(k))if(available.has(n)&&!prev.has(n)){prev.set(n,k);q.push(n)}}
 if(!path?.length||!unitSpend("traffic",path.length*.85))return false;
 for(let k of path){let t=state.tiles[k];t.road="municipal";t.terrain="grass";t.roadOrigin="campus";t.roadBuilt=state.month}
 adminLog("traffic","Sikret veiadkomst til "+a.name,path.length*.85);invalidateRegion();return true
}
function educationStep(only=false){
 const e=educationState(),u=state.admin.units.welfare;
 for(let r of e.requests){let c=e.campuses.find(c=>c.id===r.campus);if(!c)continue;
  if(r.status==="building"){let p=municipalProjects().find(p=>p.id===r.project);if(p?.status==="complete"){r.status="opened";c.status="open";let a=campusUniversity(c);if(a&&r.field){a.programs??=["education","health","tech"];if(!a.programs.includes(r.field))a.programs.push(r.field)}regionalNews(r.kind==="new"?a.name+" åpner":"Nytt studietilbud ved "+a.name,fmt(a.capacity)+" studieplasser. Studenter gir lokal etterspørsel og praksisbehov.","Utdanning",sectorId(c.x,c.y))}else if(p?.status==="blocked"||p?.status==="cancelled"){r.status="blocked";if(r.kind==="new")c.status="cancelled"}}
  if(r.status!=="pending"||r.due>state.month)continue;
  let p=null;
  if(r.kind==="new"){
   let a={id:state.nextId++,type:"university",owner:"state",name:r.name,x:c.x,y:c.y,capacity:r.capacity,condition:100,age:0,quality:"normal",maintenance:1,campusId:c.id,programs:["education","health","tech"]};
   p=queuePublicAsset(a,r.cost);if(p)c.status="building";
  }else{let a=campusUniversity(c);if(a){p={id:state.nextId++,target:a.id,kind:"capacity",asset:{...a,capacity:a.capacity+r.capacity},cells:[],cost:r.cost,external:true,status:"building",start:state.month,due:state.month+constructionDuration(a.type,r.capacity)};municipalProjects().push(p)}}
  if(p){r.status="building";r.project=p.id;log(r.name+": statlig samarbeid godkjent, ferdig "+date({month:p.due})+".")}else{r.status="blocked";state.cash+=r.cost;state.fiscal.used=Math.max(0,state.fiscal.used-r.cost);if(r.kind==="new")c.status="cancelled"}
 }
 for(let c of e.campuses.filter(c=>c.status==="open")){
  let a=campusUniversity(c);if(!a||state.month-(c.lastProposal??c.created)<12||studyEnrollment(a)<a.capacity*.86||e.requests.some(r=>r.campus===c.id&&["pending","building","proposal"].includes(r.status)))continue;
  let field=STUDY_FIELDS.find(f=>!(a.programs||[]).includes(f[0]))?.[0]||STUDY_FIELDS[Math.floor(rng()*STUDY_FIELDS.length)][0];
  let extra=Math.min(600,Math.max(150,Math.round(a.capacity*.25/50)*50)),cost=Math.max(1,buildCost("university",extra)-TYPES.university.base*.65)*.18;
  e.requests.push({id:state.nextId++,kind:"proposal",campus:c.id,name:"Studieutvidelse – "+a.name,field,capacity:extra,cost,status:"proposal",month:state.month});c.lastProposal=state.month;
  regionalNews(a.name+" ønsker flere studieplasser",STUDY_FIELDS.find(f=>f[0]===field)[1]+": forslag om "+fmt(extra)+" plasser. Behandles under Utdanning og campus.","Utdanning",sectorId(c.x,c.y));
 }
 if(!u?.auto||u.priority==="savings")return;
 if(e.autoUpper&&(only||state.month-e.lastUpper>=4)){
  e.lastUpper=state.month;const need=state.pop*SERVICE_TYPES.upper[0],existing=state.assets.filter(a=>a.type==="upper"),pending=municipalProjects().filter(p=>p.status==="building"&&p.asset.type==="upper"),waiting=state.permits.filter(p=>["facility","facility-extension"].includes(p.kind)&&p.type==="upper"&&p.status==="pending");
  let cap=existing.reduce((n,a)=>n+a.capacity,0)+pending.reduce((n,p)=>n+p.asset.capacity-(p.target?byId(p.target)?.capacity||0:0),0)+waiting.reduce((n,p)=>n+p.capacity,0);
  if(cap<need*.92&&!waiting.length){let choices=existing.filter(a=>a.owner==="county"&&a.capacity<2000).sort((a,b)=>localCatchment(b.x,b.y,8).population/b.capacity-localCatchment(a.x,a.y,8).population/a.capacity);let a=choices.find(a=>!municipalProjects().some(p=>p.status==="building"&&p.target===a.id)&&!state.permits.some(p=>p.status==="pending"&&p.target===a.id));
   if(a&&localCatchment(a.x,a.y,8).population>a.capacity*14){let extra=Math.min(550,2000-a.capacity),cost=Math.max(1,buildCost("upper",extra)-TYPES.upper.base*.65)*.18;if(unitSpend("welfare",cost)){state.permits.push({kind:"facility-extension",type:"upper",target:a.id,x:a.x,y:a.y,capacity:extra,contribution:cost,automatic:true,paidYear:Math.floor(state.month/12),status:"pending",due:state.month+3,name:"Utvidelse av "+a.name});adminLog("welfare","Søker fylket om "+extra+" flere elevplasser ved "+a.name,cost)}}
   else{let best=null;for(let k=0;k<state.tiles.length;k++){let t=state.tiles[k],pt=point(k);if(t.zone||t.asset||t.road||!neighbors(k).some(j=>state.tiles[j].road&&state.tiles[j].road!=="pedestrian")||!siteAvailable(pt.x,pt.y)||sameServiceNearby("upper",pt.x,pt.y))continue;let score=localCatchment(pt.x,pt.y,7).population;if(!best||score>best.score)best={...pt,score}}
    if(best&&best.score>=1000){let capacity=Math.min(1200,Math.max(550,Math.ceil((need-cap)/100)*100)),cost=buildCost("upper",capacity)*.18;if(unitSpend("welfare",cost)){state.permits.push({kind:"facility",type:"upper",x:best.x,y:best.y,capacity,contribution:cost,name:"Fylkessamarbeid – "+districtName(best.x,best.y),facilityName:autoBuildingName(best.x,best.y,"upper"),status:"pending",due:state.month+3,automatic:true,paidYear:Math.floor(state.month/12)});adminLog("welfare","Søker fylket om videregående skole med "+fmt(capacity)+" plasser",cost)}}}
  }
 }
 if(e.autoHousing&&(only||state.month-e.lastHousing>=2)){
  e.lastHousing=state.month;for(let c of e.campuses.filter(c=>c.status==="open")){let a=campusUniversity(c);if(!a)continue;campusAccess(c,a);let cap=campusHousing(c).reduce((n,h)=>n+h.capacity,0)+municipalProjects().filter(p=>p.status==="building"&&p.asset.type==="studenthousing"&&p.asset.campusId===c.id).reduce((n,p)=>n+p.asset.capacity-(p.target?byId(p.target)?.capacity||0:0),0);
   let goal=(city08().campusGoals[c.id]??65)/100;if(cap>=studyEnrollment(a)*goal)continue;let expandable=campusHousing(c).find(h=>h.owner==="municipal"&&h.capacity<240&&!municipalProjects().some(p=>["building","paused"].includes(p.status)&&p.target===h.id));if(expandable&&planCapacityUpgrade(expandable,Math.min(160,Math.ceil(studyEnrollment(a)*goal-cap)),"welfare"))continue;
   let site=c.cells.find(p=>siteAvailable(p.x,p.y,null,"studenthousing")&&neighbors(cellKey(p)).some(k=>state.tiles[k].road)&&!(p.x===c.x&&p.y===c.y));
   // Short access street inside protected campus, charged to traffic.
   if(!site&&state.admin.units.traffic.auto&&state.admin.units.traffic.priority!=="savings"){let road=c.cells.find(p=>siteAvailable(p.x,p.y,null,"road")&&neighbors(cellKey(p)).some(k=>state.tiles[k].road)&&neighbors(cellKey(p)).some(k=>{let q=point(k);return campusAt(q.x,q.y)?.id===c.id&&siteAvailable(q.x,q.y,null,"studenthousing")}));if(road&&unitSpend("traffic",.85)){let t=tile(road.x,road.y);t.road="municipal";t.terrain="grass";t.roadOrigin="campus";adminLog("traffic","Ny campusgate ved "+a.name,.85)}}
   if(site){let capacity=Math.min(160,Math.max(40,Math.ceil((studyEnrollment(a)*goal-cap)/20)*20)),cost=buildCost("studenthousing",capacity);if(unitSpend("welfare",cost)){let h={id:state.nextId++,...site,type:"studenthousing",campusId:c.id,capacity,owner:"municipal",name:autoBuildingName(site.x,site.y,"studenthousing"),autoName:true,generated07:true,age:0,condition:100,quality:"normal",maintenance:1};queuePublicAsset(h,cost,"welfare");adminLog("welfare","Bygger "+capacity+" studenthybler ved "+a.name,cost)}}
  }
 }
}
function educationPanel(){
 let e=educationState(),upper=state.assets.filter(a=>a.type==="upper"),students=state.assets.filter(a=>a.type==="university").reduce((n,a)=>n+studyEnrollment(a),0),houses=state.assets.filter(a=>a.type==="studenthousing");
 $("#main").innerHTML='<section class="panel"><h2>Utdanning og campus</h2><div class="row"><span>Videregående elevplasser</span><b>'+fmt(upper.reduce((n,a)=>n+a.capacity,0))+' / '+fmt(state.pop*SERVICE_TYPES.upper[0])+'</b></div><div class="row"><span>Universitetsstudenter</span><b>'+fmt(students)+'</b></div><div class="row"><span>Utleide studenthybler</span><b>'+fmt(houses.reduce((n,a)=>n+studentHousingOccupied(a),0))+' / '+fmt(houses.reduce((n,a)=>n+a.capacity,0))+'</b></div><p>Fylket finansierer videregående og staten universitet. Kommunen bidrar med tomt, medfinansiering, infrastruktur og studentboliger. Tallene er simulerte.</p><div class="actions">'+button("Planlegg universitet","university","primary")+button("Mandat for utdanning","edu-mandate")+button("Plasser studentboliger","studenthousing")+'</div></section><section class="panel"><h3>Campusområder</h3>'+(e.campuses.filter(c=>c.status!=="cancelled").map(c=>{let a=campusUniversity(c);return '<div class="grant-row"><div><b>'+esc(c.name)+'</b><p>'+c.cells.length+' reserverte ruter · '+(a?fmt(studyEnrollment(a))+" studenter":"Planlagt")+'</p></div>'+button(a?"Åpne campus":"Vis på kart",a?"campus-"+a.id:"loc-"+c.id)+'</div>'}).join("")||'<p class="sub">Ingen campus planlagt. Velg en uregulert tomt ved et eksisterende veinett med minst seks ledige landruter i nærheten.</p>')+'</section><section class="panel"><h3>Søknader og samarbeid</h3>'+[...e.requests,...state.permits.filter(p=>["facility","facility-extension"].includes(p.kind)&&p.type==="upper")].slice(-30).reverse().map(r=>'<div class="grant-row"><div><b>'+esc(r.name)+'</b><p>'+({proposal:"Ønske – krever vedtak",pending:"Til behandling",building:"Under bygging",opened:"Åpnet",approved:"Godkjent",denied:"Avslått",blocked:"Blokkert"}[r.status]||r.status)+'</p></div>'+kr(r.cost||r.contribution||0)+'</div>').join("")+'</section>';
 hook(v=>{if(v==="university"||v==="studenthousing"){setTool("facility",v);return}if(v==="edu-mandate"){form("Mandat for utdanning",check("Søk fylket om flere videregående plasser automatisk","upper",e.autoUpper)+check("Bygg studentboliger ved behov automatisk","homes",e.autoHousing),"Vedta",f=>{e.autoUpper=f.has("upper");e.autoHousing=f.has("homes");educationStep(true);save();closeModal();render()});return}if(v.startsWith("campus-"))educationCampusDialog(byId(+v.slice(7)));if(v.startsWith("loc-")){let c=e.campuses.find(c=>c.id===+v.slice(4));if(c)locateCampus(c)}},$("#main"))
}
function locateCampus(a){selected={x:a.x,y:a.y};tab="map";tool="inspect";pan={x:(W/2-a.x-.5)*matrix.cell,y:(H/2-a.y-.5)*matrix.cell};closeModal();render()}
function educationCampusDialog(a){
 if(!a)return;let c=educationState().campuses.find(c=>c.id===a.campusId),proposal=educationState().requests.find(r=>r.campus===c?.id&&r.status==="proposal"),students=studyEnrollment(a),houses=c?campusHousing(c):[],placements=studyPlacements(a),sum=placements.reduce((n,p)=>n+p.placements,0);
 modal(a.name,'<span class="pill">Statlig universitet</span><div class="row"><span>Studenter / kapasitet</span><b>'+fmt(students)+' / '+fmt(a.capacity)+'</b></div><div class="row"><span>Praksisplasser i nærområdet</span><b>'+fmt(sum)+'</b></div><div class="row"><span>Utleide studenthybler</span><b>'+fmt(houses.reduce((n,h)=>n+studentHousingOccupied(h),0))+' / '+fmt(houses.reduce((n,h)=>n+h.capacity,0))+'</b></div><h3>Studieretninger</h3>'+placements.map(p=>'<div class="row"><span>'+esc(STUDY_FIELDS.find(f=>f[0]===p.field)?.[1]||p.field)+'</span><b>'+fmt(p.students)+' stud. · '+fmt(p.placements)+' praksis</b></div>').join("")+(proposal?'<section class="panel"><h3>Universitetets ønske</h3><p>'+esc(STUDY_FIELDS.find(f=>f[0]===proposal.field)[1])+' · '+fmt(proposal.capacity)+' nye studieplasser · kommunal andel '+kr(proposal.cost)+'</p><div class="actions">'+button("Støtt søknaden","approve-study","primary")+button("Avslå","deny-study")+'</div></section>':"")+'<p class="sub">Studentene øker etterspørselen ved butikker, kinoer, restauranter og studentbarer i nærheten. Praksisplasser avhenger av faktiske ansatte i relevante virksomheter. Campusarealet er reservert mot vanlig utbygging.</p><div class="actions">'+button("Campusplan og boligbehov","campus-plan08","primary")+button("Søk om fag og studieplasser","studies")+button("Vis på kart","locate")+button("Eiendomsinformasjon","property")+'</div>');
 hook(v=>{if(v==="campus-plan08"){campusMore08(a);return}if(v==="approve-study"&&proposal){if(!requestStudyExpansion(a,proposal.field,proposal.capacity)){toast("Ikke nok midler eller pågående søknad.");return}proposal.status="approved";save();educationCampusDialog(a);render();return}if(v==="deny-study"&&proposal){proposal.status="denied";save();educationCampusDialog(a);render();return}if(v==="locate")locateCampus(a);if(v==="property")assetDetailStandard(a);if(v==="studies"){form("Samarbeidsforslag – "+a.name,selectField("Studieretning","field",STUDY_FIELDS,"business")+field("Ekstra studieplasser","extra",300,"number",100,3000,50)+'<p>Kommunen medfinansierer 18 % av beregnet investering. Staten eier og drifter universitetet. Behandling og byggeperiode tar tid.</p>',"Send søknad",f=>{if(!requestStudyExpansion(a,String(f.get("field")),+f.get("extra"))){toast("Sjekk fri ramme og pågående søknader.");return}save();closeModal();render();toast("Søknad sendt til staten.")})}},$("#modalBody"))
}

function cleanupRoadFurniture(removeStopId=null){
 let oldParking=state.parking.length,oldStops=state.stops.length;
 state.parking=state.parking.filter(p=>tile(p.x,p.y)?.road==="municipal");
 // Terminal stops may be placed on the bus-station footprint itself.
 state.stops=state.stops.filter(s=>s.id!==removeStopId&&roadUsable(s.x,s.y));
 const ids=new Set(state.stops.map(s=>s.id));let rerouted=0,interrupted=0;
 for(let r of state.routes){let prev=r.stops.length;r.stops=r.stops.filter(id=>ids.has(id));let invalid=prev!==r.stops.length||r.interrupted||!r.path?.length||r.path.some(p=>!roadUsable(p.x,p.y));if(!invalid||r.interrupted&&prev===r.stops.length&&r.stops.length<2)continue;
  let path=r.stops.length>=2?routePath(r.stops):null;
  if(path?.length>=2){r.path=path;r.interrupted=false;rerouted++}else{if(!r.interrupted)interrupted++;r.path=[];r.interrupted=true}
 }
 const removed=oldParking-state.parking.length+oldStops-state.stops.length;if(removed||rerouted||interrupted){invalidateRegion();invalidateCatchment();if(removed||interrupted)log("Samferdsel: "+(oldParking-state.parking.length)+" parkeringsfelt og "+(oldStops-state.stops.length)+" holdeplasser fjernet; "+rerouted+" ruter omlagt, "+interrupted+" uten sammenhengende trasé.")}
 return {removed,rerouted,interrupted}
}

function tollForecast(t,count=null){return tollStats08(t,count)}
