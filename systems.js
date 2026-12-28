"use strict";
function sectorId(x,y){return Math.floor(x/SECTOR)+":"+Math.floor(y/SECTOR)}
function isOpen(x,y,s=state){return s.progress.unlocked.includes(sectorId(x,y))}
function legacyValid(s){return s&&s.schema===1&&s.tiles?.length===OLDW*OLDH&&Array.isArray(s.assets)&&Array.isArray(s.permits)&&Array.isArray(s.parking)&&Array.isArray(s.tolls)}
function generateTile(x,y){
 const coast=46+Math.round(4*Math.sin((y-8)/8))+Math.round(2*Math.sin(y/3.7)), southern=48-Math.max(0,x-36)*.5;
 const islands=(Math.hypot((x-58)/6,(y-15)/8)<1)||(Math.hypot((x-62)/7,(y-34)/10)<1)||(Math.hypot((x-52)/4,(y-44)/5)<1);
 let water=(x>coast||y>southern)&&!islands;
 if(x>=72||y>=54){
  const western=x<Math.max(12,43+8*Math.sin(y/12)-.07*(y-54));
  const eastern=x>88+12*Math.sin(y/16)+5*Math.sin(y/4);
  const southern=y>97+9*Math.sin(x/16)&&x<86+9*Math.sin(y/9);
  const archipelago=[[76,36,10,12],[64,70,12,10],[84,79,8,9],[105,57,9,10],[59,95,9,7],[79,105,12,9],[149,14,9,9]];
  water=!(western||eastern||southern||archipelago.some(([cx,cy,rx,ry])=>Math.hypot((x-cx)/rx,(y-cy)/ry)<1));
 }
 const v=rand(x,y);
 return {terrain:water?"water":(Math.sin(x*.19+y*.13)+Math.sin(y*.22-x*.09)+v*.8>1.02?"forest":"grass"),road:null,zone:null,level:0,asset:null};
}
function migrate(s){
 if(!legacyValid(s))return s;
 const original=s.tiles;let tiles=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)tiles.push(generateTile(x,y));
 for(let y=0;y<OLDH;y++)for(let x=0;x<OLDW;x++)tiles[(y+OFFSET_Y)*W+x+OFFSET_X]=original[y*OLDW+x];
 s.tiles=tiles;
 function shift(a){if(Number.isFinite(a.x)&&Number.isFinite(a.y)){a.x+=OFFSET_X;a.y+=OFFSET_Y}}
 for(const list of [s.assets,s.tolls,s.parking,s.permits])for(const a of list){shift(a);if(Array.isArray(a.points))for(const p of a.points)shift(p)}
 s.schema=2;s.stops=[];s.routes=[];s.tourism={history:[],last:null};s.effects=[];s.economyHistory=[];
 s.progress={xp:0,coins:6,unlocked:["1:0","2:0","1:1","2:1"],claimed:[],quarter:Math.floor(s.month/3),quarterClaimed:[],base:{roads:s.tiles.filter(t=>t.road).length,zones:s.tiles.filter(t=>t.zone).length,pop:s.pop,assets:s.assets.length},quarterBase:{road:s.tiles.filter(t=>t.road).length,zone:s.tiles.filter(t=>t.zone).length,asset:s.assets.length},elections:s.lastElection?.won?1:0,serviceCases:0};
 s.migration={last:0,reasons:[],history:[],quality:65};
 return s;
}
function level(s=state){return 1+Math.floor(s.progress.xp/100)}
function works(a){return ART.filter(x=>(a.business?.exhibit||[]).includes(x.id))}
function films(a){return FILMS.filter(x=>(a.business?.films||[]).includes(x.id))}
function businessConfig(a){const b=BUSINESS[a.type];if(!b)return null;return a.business||(a.business={price:b.price,staff:b.staff,marketing:.03,days:b.days,shows:4,collection:[],exhibit:[],films:["f0","f1"],quality:70,open:true})}
function venueAppeal(a){const b=BUSINESS[a.type],c=businessConfig(a);if(!c?.open)return 0;let appeal=b.appeal*(a.condition/100)*(c.quality/90)*(.65+.35*opQuality(a)/100);
 if(a.type==="museum")appeal=appeal*.35+works(a).reduce((n,v)=>n+v.appeal,0)*.8;
 if(a.type==="cinema")appeal=appeal*.45+films(a).reduce((n,v)=>n+v.appeal,0)/Math.max(1,films(a).length)*.17;
 return Math.max(0,appeal+parkStats(a).appeal)*(1+Math.min(.6,c.marketing*3));
}
function transitStatsLegacy(r){
 const valid=!r.interrupted&&r.path?.length>=2&&r.path.every(p=>roadUsable(p.x,p.y))&&r.stops.length>=2;
 if(!valid||!r.active||state.month<(r.openMonth||0))return {riders:0,revenue:0,cost:0,net:0,valid:false};
 let distance=r.path.length,cap=r.buses*46*Math.max(1,Math.min(12,Math.floor(115/Math.max(5,distance))))*30;
 let coverage=r.stops.length*380+distance*115, appeal=Math.exp(-r.fare/85)*(1+Math.min(1,r.frequency/10)),demand=state.pop*.027*coverage/1000*appeal;
 if(r.express){let a=byId(r.express.a),b=byId(r.express.b);if(a&&b)demand=(localCatchment(a.x,a.y,8).population+localCatchment(b.x,b.y,8).population)*.34*appeal*(r.express.quality/90);}
 demand*=1+Math.max(0,visitorBoost())*.75;demand=Math.max(0,demand-Math.min(demand*.72,railRelief(r)*.55));let riders=Math.round(Math.min(cap,demand)),revenue=riders*r.fare/1e6,cost=(r.buses*.105+distance*.003*r.frequency/6)*(r.express?.factor||1);
 return {riders,revenue,cost,net:revenue-cost,valid:true,cap,demand:Math.round(demand),unmet:Math.max(0,Math.round(demand-cap))};
}
function tourismForecast(){
 let month=state.month%12,season=[.65,.65,.75,.9,1.2,1.55,1.85,1.55,1.05,.82,.66,.82][month];
 let venues=state.assets.filter(a=>BUSINESS[a.type]),appeal=venues.reduce((n,a)=>n+venueAppeal(a),0);
 let beds=venues.filter(a=>["hotel","camping","marina"].includes(a.type)&&businessConfig(a).open).reduce((n,a)=>n+a.capacity,0);
 let buses=state.routes.reduce((n,r)=>n+transitStats(r).riders,0)+railTotals().riders;
 let eff=visitorBoost();
 let maritime=maritimeForecast();let visitors=maritime.visitors+Math.round(Math.max(0,(state.pop*.025+appeal*58+beds*7+Math.sqrt(buses)*14)*season*(.58+state.satisfaction/125)*(1+eff)*(tech08("tourism")?1.05:1)*Math.max(.75,1-city10().waste.tourTax*.012)*marketFactor10()));
 return {visitors,nights:Math.round(Math.min(Math.max(0,visitors-maritime.rows.filter(r=>r.a.type==="cruise").reduce((n,r)=>n+r.visitors*.88,0))*1.22,beds*30*.84)),spend:visitors*650/1e6,appeal,beds,season};
}
function venueForecast(a,tour=tourismForecast(),loc=businessLocation(a)){
 let conf=businessConfig(a),b=BUSINESS[a.type],o=assetOps(a),q=opResources(a,o.staff,o.budget);if(!conf?.open){let salary=o.staff*.047;return {visits:0,gross:0,cost:salary+.035,salary,net:-salary-.035,capacity:0,fill:0,tourists:0}};
 let programs=a.type==="museum"?works(a).length:a.type==="cinema"?films(a).length:1;
 let rides=parkStats(a),appeal=venueAppeal(a),days=conf.days,cap=(a.capacity+rides.capacity)*days*(a.type==="cinema"?conf.shows:a.type==="restaurant"?2.2:1);
 let tourismShare=["hotel","camping","marina"].includes(a.type)?.48:a.type==="museum"||a.type==="aquarium"||a.type==="amusement"?.16:.055;
 let base=["hotel","camping","marina"].includes(a.type)?state.pop*.005:state.pop*.022;
 let localRates={bar:.65,museum:.045,cinema:.16,hotel:.015,restaurant:.42,shopping:.45,aquarium:.05,amusement:.075,camping:.009,conference:.035,marina:.008,market:.28};let localDemand=(loc.population*(localRates[a.type]||.1)+state.pop*appeal/22000)*(conf.days/30)*(conf.quality/80)*loc.access*(loc.linked?1.15:1)/Math.sqrt(1+loc.competition*.6);
 localDemand+=studentDemand(a)*loc.access;let touristDemand=tour.visitors*tourismShare*(.45+appeal/65)*loc.tourFactor;
 let priceFactor=Math.exp(-.65*(conf.price/Math.max(1,b.reference)-.85));let service=.65+.35*q.quality/100;
 let demand=(localDemand+touristDemand)*marketFactor10()*Math.max(.25,1+districtModifier(a.x,a.y))*priceFactor*service*(a.condition/100)*(programs?1:.1);
 let throughput={museum:55,cinema:70,hotel:8,restaurant:22,shopping:45,aquarium:42,amusement:25,camping:20,conference:30,marina:15,market:45},staffCapacity=(o.staff+rides.staff)*(throughput[a.type]||30)*days;let visits=Math.round(clamp(demand,0,Math.min(cap,staffCapacity))),gross=visits*conf.price/1e6;
 let salary=(o.staff+rides.staff)*.047, fixed=Math.max(.035,q.supply*.42), cost=salary+Math.min(conf.marketing,Math.max(0,o.budget/12-salary-fixed))+fixed+rides.upkeep+visits*b.variable/1e6;
 if(a.type==="cinema"){let f=films(a);cost+=f.reduce((n,v)=>n+v.fee,0)+gross*f.reduce((n,v)=>n+v.share,0)/Math.max(1,f.length)}
 let baseReport={visits,gross,cost,salary,net:gross-cost,capacity:cap,staffCapacity,fill:cap?visits/cap:0,tourists:Math.round(visits*touristDemand/Math.max(1,touristDemand+localDemand))};return a.type==="shopping"?mallForecast10(a,baseReport,tour):baseReport;
}
function businessSummary(){let t=tourismForecast(),rows=state.assets.filter(a=>BUSINESS[a.type]).map(a=>({a,...venueForecast(a,t)}));return {tour:t,rows,gross:rows.reduce((n,v)=>n+v.gross,0),cost:rows.reduce((n,v)=>n+v.cost,0),net:rows.reduce((n,v)=>n+v.net,0)}}
// Service pressure is tied to delivered capacity, not the size of the starting town.
function cityServiceCapacity(){
 const specs=[["school",.30],["secondary",.12],["kind",.20],["care",.18],["club",.05],["sports",.04],["culture",.04],["library",.07]];
 let groups=new Map(specs.map(([t])=>[t,{capacity:0,quality:0}]));
 for(let a of state.assets){let g=groups.get(a.type);if(!g)continue;let cap=Math.max(0,a.capacity)*SERVICE_TYPES[a.type][1],quality=opQuality(a);g.capacity+=cap*Math.min(1,quality/85);g.quality+=cap*Math.min(1,quality/85)*quality}
 let details=specs.map(([type,weight])=>{let g=groups.get(type),need=state.pop*SERVICE_TYPES[type][0],ratio=clamp(g.capacity/Math.max(1,need),0,1),quality=g.capacity?g.quality/g.capacity:0;return {type,weight,need,capacity:g.capacity,ratio,quality}});
 let coverage=details.reduce((n,d)=>n+d.ratio*d.weight,0),quality=details.reduce((n,d)=>n+d.quality*d.weight,0);
 return {score:clamp(coverage*65+quality*.35,0,100),coverage,quality,details};
}
function cityQuality(b=null){
 let services=cityServiceCapacity(),service=services.score;
 let labor=laborMarket(),employment=clamp(96-labor.rate*205,12,94);
 let bus=state.routes.reduce((n,r)=>n+transitStats(r).riders,0),rail=railTotals().riders;
 let tollRevenue=b?b.income.find(x=>x[0]==="Bompenger")?.[1]||0:state.tolls.filter(a=>a.status==="active").reduce((n,a)=>n+tollForecast(a).revenue,0);
 // Simulated toll revenue per resident, not the sum of all toll station rates.
 let tollPerResident=tollRevenue*1e6/Math.max(1,state.pop),tollPenalty=clamp(tollPerResident/25,0,22);
 let mobility=clamp(59+Math.min(36,(bus+rail)/Math.max(1,state.pop)*3.2)-tollPenalty,15,95);
 let taxPenalty=Math.max(0,state.tax-11.5)*4,debtPenalty=state.cash<0?12:0;
 let utilities=utilityStatus(),utilityPenalty=utilities.pressure*22,regionAverage=regionSnapshot().average;
 let score=clamp(state.satisfaction*.43+service*.25+employment*.19+mobility*.13-taxPenalty-debtPenalty-utilityPenalty,0,100);
 score=clamp(score*.82+regionAverage*.18,0,100);
 let reasons=[];if(state.satisfaction<54)reasons.push("lav tillit til kommunen");if(service<65)reasons.push("mangelfull tjenestekapasitet eller tjenestekvalitet");if(labor.rate>.07)reasons.push("arbeidsledighet og for få arbeidsplasser");if(mobility<49)reasons.push("svak tilgjengelighet og høye transportkostnader");if(taxPenalty>6)reasons.push("høye skatter");if(debtPenalty)reasons.push("økonomiske problemer");if(utilities.pressure>.06)reasons.push("mangel på strøm, vann eller avløp");
 return {score,service,employment,mobility,reasons,services,taxPenalty,debtPenalty,utilityPenalty,tollPerResident,tollPenalty,regionAverage};
}
// A proportional backlog penalty; a large town is not punished merely for owning more buildings.
function monthlyEstateTrust(){
 let assets=state.assets.filter(a=>a.owner==="municipal"),weight=0,bad=0,poor=0;
 for(let a of assets){let w=estateCritical(a)?2:(BUSINESS[a.type]?0.8:1);weight+=w;if(a.condition<40){poor++;bad+=w*(.4+.6*clamp((40-a.condition)/25,0,1))}}
 let ratio=bad/Math.max(1,weight),penalty=1.2*ratio;
 return {poor,total:assets.length,ratio,penalty,policy:state.maintenance>=.9?.04:-.3};
}
function trustHistory(s=state){s.trustReport??={history:[],last:null};return s.trustReport}
function trustNumber(n){return (n>0?"+":"")+dec(n)}
function trustPanel(){
 let q=cityQuality(),m=monthlyEstateTrust(),r=trustHistory().last,h=trustHistory().history;
 const row=(label,value)=>'<div class="row"><span>'+label+'</span><b>'+value+'</b></div>';
 return '<section class="panel"><h2>Hvorfor endres tilliten?</h2><div class="business-stats"><div><small>Tillit nå</small><strong>'+dec(state.satisfaction)+' %</strong></div><div><small>Beregnet attraktivitet</small><strong>'+dec(q.score)+' / 100</strong></div><div><small>Siste spillmåned</small><strong class="'+(r&&r.end<r.start?"bad":"good")+'">'+(r?trustNumber(r.end-r.start)+' pp':"Ingen måling")+'</strong></div></div>'+(r?'<h3>Regnskap for '+date({month:r.month})+'</h3>'+row("Tillit ved månedens start",dec(r.start)+" %")+row("Tjenester, arbeid, transport og skatt",trustNumber(r.qualityDelta)+" pp")+row("Dårlig bygningstilstand",trustNumber(r.estateDelta)+" pp")+row("Vedlikeholdsnivå og boligvekst",trustNumber(r.policyDelta)+" pp")+row("Vedtak, byggeprosjekter og avrunding",trustNumber(r.otherDelta)+" pp")+row("Tillit ved månedens slutt",dec(r.end)+" %")+'<p class="sub">Registrert ved månedsskiftet. Vedtak du fatter etterpå kan endre den nåværende tilliten.</p>':"<p>Første måling kommer neste spillmåned.</p>")+
 '<h3>Nåværende påvirkning</h3>'+row("Tjenestekvalitet og kapasitet",dec(q.service)+" / 100")+row("Arbeidsmarked",dec(q.employment)+" / 100")+row("Transport",dec(q.mobility)+" / 100")+row("Lokal tilfredshet",dec(q.regionAverage)+" / 100")+row("Skattebelastning i attraktivitet",dec(q.taxPenalty)+" poeng")+row("Bompengeinntekt per innbygger/mnd.",fmt(q.tollPerResident)+" kr")+row("Forsyningsmangel",dec(q.utilityPenalty)+" poeng")+row("Bygg under 40 % tilstand",m.poor+" / "+m.total)+row("Nåværende vedlikeholdstrekk / mnd.",trustNumber(-m.penalty)+" pp")+
 '<h3>Faktisk tjenestekapasitet</h3>'+q.services.details.map(d=>row(esc(TYPES[d.type].name),fmt(d.capacity)+" / "+fmt(d.need)+' <span class="'+(d.ratio<.8?"bad":"good")+'">('+fmt(d.ratio*100)+' %)</span>')).join("")+'<p class="sub">Tallene sammenligner ferdigstilte tilbud med dagens behov. Skatt og bompenger påvirker attraktiviteten, ikke et fast trekk per stasjon. Tjenestemanglene påvirker tilliten gradvis.</p>'+
 (h.length>1?'<h3>Historikk</h3>'+h.slice(-6).reverse().map(v=>row(date({month:v.month}),dec(v.end)+" % · "+trustNumber(v.end-v.start)+" pp")).join(""):"")+'</section>';
}
function recordMonth(b,grow){
 const biz=businessSummary(),q=cityQuality(b),natural=Math.round(state.pop*.00015);
 let migration=Math.round(state.pop*(q.score-57)*.00065);if(migration>0){let capacity=Math.max(0,regionSnapshot().rows.reduce((n,d)=>n+d.capacity,0)-state.pop);migration=Math.min(migration,Math.max(0,capacity-grow))}
 let jobDepartures=updateLabor(laborMarket());migration-=jobDepartures;let room=Math.max(0,regionSnapshot().rows.reduce((n,d)=>n+d.capacity,0)-state.pop);grow=Math.min(grow,room);state.pop=Math.max(100,state.pop+natural+grow+migration);
 state.migration={last:migration,reasons:q.reasons.length?q.reasons:(migration<0?["kommunen er mindre attraktiv enn nabokommunene"]:[]),quality:q.score,history:[...state.migration.history,{month:state.month,value:migration}].slice(-36)};
 if(migration< -Math.max(10,state.pop*.0007)&&state.month%2===0){log("Nå flytter folk fra kommunen! Netto utflytting: "+fmt(-migration)+". Årsaker: "+state.migration.reasons.join(", ")+".");}
 const trustBefore=state.satisfaction;state.satisfaction=clamp(state.satisfaction+(q.score-state.satisfaction)*.055,10,100);const qualityDelta=state.satisfaction-trustBefore;
 state.tourism.last={month:state.month,...biz.tour,gross:biz.gross,cost:biz.cost,net:biz.net};
 state.tourism.history.push(state.tourism.last);state.tourism.history=state.tourism.history.slice(-36);
 for(const row of biz.rows){row.a.lastBusiness={month:state.month,visits:row.visits,gross:row.gross,cost:row.cost,net:row.net,tourists:row.tourists,fill:row.fill};}
 const transit=state.routes.map(r=>({r,...transitStats(r)}));for(const row of transit)row.r.last={riders:row.riders,revenue:row.revenue,cost:row.cost,net:row.net};
 state.effects=state.effects.filter(e=>e.until>state.month);
 if(Math.floor(state.month/3)!==state.progress.quarter){state.progress.quarter=Math.floor(state.month/3);state.progress.quarterClaimed=[];state.progress.quarterBase={road:state.tiles.filter(t=>t.road).length,zone:state.tiles.filter(t=>t.zone).length,asset:state.assets.length,routes:state.routes.filter(r=>transitStats(r).valid).length,stops:state.stops.length,cases:state.progress.serviceCases,grants:state.applications.filter(a=>a.status==="approved").length,pop:state.pop,land:state.progress.unlocked.length}}
 return {qualityDelta};
}
function campaignMetrics(){const p=state.progress,biz=businessSummary(),q=cityQuality();return {
 roads:Math.max(0,state.tiles.filter(t=>t.road).length-p.base.roads),
 zones:Math.max(0,state.tiles.filter(t=>t.zone).length-p.base.zones),
 venues:state.assets.filter(a=>BUSINESS[a.type]).length,
 visitors:biz.tour.visitors,profit:Math.max(0,biz.net),programs:state.assets.filter(a=>a.type==="museum"&&works(a).length>=3||a.type==="cinema"&&films(a).length>=3).length,
 stops:state.stops.length,routes:state.routes.filter(r=>transitStats(r).valid).length,grants:state.applications.filter(a=>a.status==="approved").length,trust:state.satisfaction,cases:p.serviceCases,land:p.unlocked.length-4,elections:p.elections,months:state.month,quality:q.score
}}
function challenges(){
 let v=campaignMetrics(),base=[
 ["road","Bygg ditt eget veinett","Nye veiruter",v.roads,12,35,5],
 ["zone","Nye bydeler","Nye regulerte ruter",v.zones,25,45,6],
 ["business","Et sentrum med liv","Virksomheter",v.venues,3,50,7],
 ["culture","Kulturhovedstad","Museum/kino med minst tre verk/filmer",v.programs,2,65,8],
 ["tourism","Reisemål","Turister per måned i prognosen",v.visitors,6500,70,9],
 ["cash","Lønnsomt næringsliv","Månedlig driftsresultat, mill. kr",v.profit,1.1,65,7],
 ["bus","Kollektivløftet","Aktive bussruter",v.routes,2,55,7],
 ["stop","Hele byen skal med","Holdeplasser",v.stops,6,30,5],
 ["grants","Statlig samarbeid","Innvilgede tilskudd",v.grants,4,60,8],
 ["trust","En attraktiv kommune","Innbyggertillit (%)",v.trust,78,55,7],
 ["quality","Kommunen folk vil bo i","Attraktivitetsindeks",v.quality,75,55,7],
 ["cases","Ansvarlig ledelse","Behandlede saker",v.cases,6,35,5],
 ["expand","Storby i vekst","Nye områder",v.land,2,60,8],
 ["win","Demokratiets prøve","Vunne valg",v.elections,1,100,14],
 ["tenure","Et tiår med utvikling","Måneder spilt",v.months,120,100,14]
 ];
 base.push(...extendedChallenges(v));let p=state.progress;let quarterly=[
 ["qroad","Kvartalsoppdrag: infrastruktur","Nye veiruter i perioden",state.tiles.filter(t=>t.road).length-p.quarterBase.road,5,25,4],
 ["qzone","Kvartalsoppdrag: arealplan","Nye regulerte ruter i perioden",state.tiles.filter(t=>t.zone).length-p.quarterBase.zone,8,25,4],
 ["qasset","Kvartalsoppdrag: investering","Nye bygninger i perioden",state.assets.length-p.quarterBase.asset,1,25,4],
 ["qbus","Kvartalsoppdrag: kollektivløft","Nye aktive bussruter",v.routes-(p.quarterBase.routes??v.routes),1,30,5],
 ["qstops","Kvartalsoppdrag: holdeplasser","Nye stopp",v.stops-(p.quarterBase.stops??v.stops),3,25,4],
 ["qcases","Kvartalsoppdrag: kommunestyret","Nye behandlede saker",v.cases-(p.quarterBase.cases??v.cases),2,25,4],
 ["qgrant","Kvartalsoppdrag: samarbeid","Nye tilskudd",v.grants-(p.quarterBase.grants??v.grants),1,30,5],
 ["qpop","Kvartalsoppdrag: tilflytting","Netto vekst i innbyggere",state.pop-(p.quarterBase.pop??state.pop),250,30,5],
 ["qland","Kvartalsoppdrag: ny bydel","Nye områder",p.unlocked.length-(p.quarterBase.land??p.unlocked.length),1,35,5]
 ];
 return [...challenges10(),...extraChallenges08(),...base.map(a=>({id:a[0],title:a[1],unit:a[2],n:a[3],target:a[4],xp:a[5],coins:a[6],done:p.claimed.includes(a[0]),quarter:false})),...quarterly.map(a=>({id:a[0],title:a[1],unit:a[2],n:a[3],target:a[4],xp:a[5],coins:a[6],done:p.quarterClaimed.includes(a[0]),quarter:true}))];
}
function claimChallenge(id){let c=challenges().find(c=>c.id===id);if(!c||c.done||c.n<c.target)return false;let old=level();state.progress[c.quarter?"quarterClaimed":"claimed"].push(c.id);state.progress.xp+=c.xp;state.progress.coins+=c.coins;log("Oppdrag fullført: "+c.title+". +"+c.coins+" bycoins.");save();render();toast(level()>old?"Nytt nivå "+level()+"! +"+c.coins+" bycoins":"Oppdrag fullført! +"+c.coins+" bycoins");return true}
function adjacentSector(s){return SECTORS.some(q=>state.progress.unlocked.includes(q.id)&&Math.abs(q.x-s.x)+Math.abs(q.y-s.y)===1)}
function unlockSector(id){let s=SECTORS.find(x=>x.id===id);if(!s||state.progress.unlocked.includes(id)||!adjacentSector(s))return false;let t=landTerms08(s);if(state.progress.coins<t.coins||level()<t.required||!spend(t.price))return false;state.progress.coins-=t.coins;state.progress.unlocked.push(id);state.progress.xp+=20;log((state.districts[s.id]||s.name)+" åpnet for utbygging.");save();render();toast((state.districts[s.id]||s.name)+" er nå tilgjengelig!");return true}
function landDialog(id){
 let s=SECTORS.find(x=>x.id===id);if(!s)return;let t=landTerms08(s);
 modal(state.districts[s.id]||s.name,'<p>Dette området kan kjøpes med bycoins og kommunale midler. Bycoins tjenes kun gjennom oppdrag og valg.</p><div class="row"><span>Bycoins</span><b>' +t.coins+' / '+state.progress.coins+'</b></div><div class="row"><span>Kommunal investering</span><b>' +kr(t.price)+'</b></div><div class="row"><span>Nivåkrav</span><b>'+t.required+' / '+level()+'</b></div><div class="actions">'+button("Kjøp område","landbuy","primary")+'</div>'+(adjacentSector(s)?"":'<p class="notice">Du må eie et tilstøtende område først.</p>'));
 hook(()=>{if(unlockSector(id)){closeModal();selected=null;render()}else toast("Trenger riktig nivå, bycoins, midler og et tilstøtende område.")},$("#modalBody"));
}
function renderChallenges(){
 let p=state.progress,cs=challenges(),pct=p.xp%100;$("#main").innerHTML='<section class="panel"><div class="row"><div><h2>Nivå '+level()+'</h2><small>'+p.xp+' XP totalt</small></div><div class="coin-big">◈ '+p.coins+' bycoins</div></div>'+button("Bruk bycoins","tech08","primary")+'<div class="bar"><i style="width:'+pct+'%"></i></div><p class="sub">'+(100-pct)+' XP til neste nivå. Vinn valg eller fullfør oppdrag for å tjene bycoins.</p></section><div class="section-heading" style="margin-top:14px"><h2>Utfordringer</h2></div><div class="stack">'+cs.filter(c=>!c.done).sort((a,b)=>(b.n>=b.target)-(a.n>=a.target)||Number(b.quarter)-Number(a.quarter)||b.n/b.target-a.n/a.target).map(c=>'<article class="card"><div class="row"><h3>'+c.title+'</h3><span class="pill">'+(c.quarter?"Kvartal":"Milepæl")+'</span></div><p>'+c.unit+' · '+dec(Math.max(0,c.n))+' / '+dec(c.target)+'</p><div class="bar"><i style="width:'+clamp(c.n/c.target*100,0,100)+'%"></i></div><div class="row"><b>+'+c.xp+' XP · ◈ '+c.coins+'</b><button data-action="claim-'+c.id+'" class="primary" '+(c.n>=c.target?"":"disabled")+'>Hent belønning</button></div></article>').join("")+'</div><section class="panel" style="margin-top:14px"><h2>Utvid kommunen</h2><div class="sector-grid">'+SECTORS.map(q=>'<button data-action="land-'+q.id+'" '+' class="'+(p.unlocked.includes(q.id)?"owned":adjacentSector(q)?"":"locked")+'"><b>'+esc(state.districts[q.id]||q.name)+'</b><small>'+(p.unlocked.includes(q.id)?"Åpent område":"Lv. "+landTerms08(q).required+" · ◈ "+landTerms08(q).coins+" · "+kr(landTerms08(q).price))+'</small></button>').join("")+'</div><p class="sub" style="margin-top:8px">Trykk på et låst område på selve kartet for å kjøpe det.</p></section>';
 hook(v=>{if(v.startsWith("claim-"))claimChallenge(v.slice(6));else{let id=v.slice(5);if(state.progress.unlocked.includes(id))renameDistrict(id);else landDialog(id)}},$("#main"));
}
function newScenarioEvent(kind){
 let data={
 protest:["Demonstrasjon skaper skader i gågata","En demonstrasjon i sentrum har utviklet seg til en urolig situasjon. Benker, blomsterbed og butikkfasader er skadet. Handelsstanden krever handling.",[{label:"Reparer og inviter innbyggere til dialog",cost:2.8,trust:3,impact:0},{label:"Rehabiliter gågaten med nytt utstyr",cost:9,trust:2,impact:.12},{label:"Avvent og la gårdeiere håndtere skadene",cost:0,trust:-5,impact:-.18}]],
 decline:["Nå flytter folk fra kommunen","Innbyggere vurderer å flytte på grunn av kommunens utvikling. Tjenester, arbeidsplasser og tillit må prioriteres.",[{label:"Sett av 12 mill. til et tjenesteløft",cost:12,trust:5,impact:.03},{label:"Etabler et næringsfond på 8 mill.",cost:8,trust:3,impact:.08},{label:"Avvent. Gjennomfør budsjett som vedtatt",cost:0,trust:-4,impact:-.09}]],
 employer:["Stor arbeidsgiver vurderer å flytte","En viktig bedrift vurderer nabokommunen. Ledelsen ønsker bedre infrastruktur og forutsigbare rammer.",[{label:"Invester i næringsområdet",cost:18,trust:3,impact:.08},{label:"Tilby samarbeid og 5 mill. i omstilling",cost:5,trust:1,impact:.01},{label:"Avslå. Bedriften flytter",cost:0,trust:-5,impact:-.15,pop:-180}]],
 festival:["Festivalarrangør søker støtte","En større kulturfestival kan flyttes til kommunen. Arrangøren trenger lokaler, vakthold og kommunal støtte.",[{label:"Sats på stor festival",cost:7,trust:3,impact:.35},{label:"Støtt en mindre lokal festival",cost:2,trust:2,impact:.14},{label:"Takk nei",cost:0,trust:-1,impact:0}]],
 tourists:["Lav turistsesong","Hoteller og attraksjoner melder om færre bestillinger enn forventet. Lokale virksomheter ber om hjelp.",[{label:"Markedsfør regionen",cost:3,trust:1,impact:.24},{label:"Støtt kulturarrangementer",cost:5,trust:2,impact:.19},{label:"La markedet tilpasse seg",cost:0,trust:-2,impact:-.15}]],
 strike:["Kollektivstreik","Et kollektivselskap har avlyst avganger. Pendlere og ungdom kommer ikke fram.",[{label:"Kjøp midlertidige bussavganger",cost:3,trust:2,impact:.04},{label:"Gi gratis parkering og skyss i perioden",cost:1.5,trust:1,impact:.02},{label:"Avvent partenes forhandlinger",cost:0,trust:-4,impact:-.09}]],
 flood:["Flom rammer en bydel","Kraftig nedbør har skapt problemer i lavtliggende områder. Kommunen må sikre veier, lokaler og innbyggere.",[{label:"Full flomsikring og opprydding",cost:16,trust:4,impact:.02},{label:"Akutte tiltak og reparasjon",cost:5,trust:1,impact:-.03},{label:"Søk støtte og utsett større tiltak",cost:1,trust:-3,impact:-.12}]],
 cut:["Statlig budsjettkutt","Nye nasjonale prioriteringer gir mindre økonomisk handlingsrom i kommunen.",[{label:"Skjerm tjenestene med fondsmidler",cost:10,trust:2,impact:0},{label:"Omstill driften",cost:3,trust:-1,impact:0},{label:"Kutt i tjenestetilbudet",cost:0,trust:-5,impact:-.06}]],
 developer:["Utbygger ønsker en ny bydel","En utbygger foreslår boliger og næringslokaler. Kommunen må ta stilling til infrastrukturpakke og arealbruk.",[{label:"Tilrettelegg for boliger og kollektivtransport",cost:10,trust:3,impact:.04,pop:120},{label:"Forhandle om en mindre utbygging",cost:4,trust:1,impact:.01,pop:40},{label:"Avslå søknaden",cost:0,trust:-1,impact:0}]],
 youth:["Ungdom krever møte med ordføreren","Ungdomsrådet mener kommunen har for få rimelige møteplasser. De samler inn underskrifter og ber om handling.",[{label:"Finansier gratis fritidstilbud",cost:3,trust:4,impact:.01},{label:"Gi ungdomsrådet prosjektmidler",cost:1,trust:2,impact:0},{label:"Avvent neste budsjett",cost:0,trust:-4,impact:0}]],
 exhibition:["Et prestisjefylt kunstlån","Et regionalt museum tilbyr et omreisende kunstprosjekt. Det kan trekke besøkende til kommunen.",[{label:"Leie stor utstilling og markedsføre den",cost:2.5,trust:2,impact:.27},{label:"Arranger et mindre kulturprogram",cost:.8,trust:1,impact:.09},{label:"Takk nei",cost:0,trust:0,impact:0}]],
 sport:["Idrettsarrangement kan komme til byen","En arrangør vurderer kommunen som vert for en turnering. Tilreisende trenger overnatting, mat og transport.",[{label:"Søk om vertskap og gi full støtte",cost:5,trust:3,impact:.28},{label:"Tilby lokaler og begrenset støtte",cost:1.5,trust:1,impact:.12},{label:"Prioriter andre oppgaver",cost:0,trust:0,impact:0}]],
 budget:["Flertallet er uenig om budsjettet","Koalisjonen krever at du endrer prioriteringene. Et vedtak må framforhandles.",[{label:"Inngå et kompromiss om velferd",cost:4,trust:3,impact:0},{label:"Velg en nøktern løsning",cost:1,trust:0,impact:0},{label:"Stå fast på budsjettet",cost:0,trust:-4,impact:0}]],
 parking:["Handelsstanden protesterer mot parkeringspolitikken","Butikkeiere rapporterer at kundene velger andre handelssentre. De vil ha tiltak i sentrum.",[{label:"Prøv et gratis parkeringstilbud og sentrumskampanje",cost:2,trust:2,impact:.12},{label:"Bedre skilting og kollektivforbindelser",cost:1,trust:1,impact:.06},{label:"Behold dagens politikk",cost:0,trust:-3,impact:-.08}]],
 tourismDeal:["Reiselivet ønsker samarbeid","Hotellene og de lokale attraksjonene ønsker et felles kampanjesamarbeid.",[{label:"Opprett et destinasjonsselskap",cost:4,trust:2,impact:.12},{label:"Finansier felles markedsføring",cost:1.2,trust:1,impact:.12},{label:"La bedriftene organisere seg selv",cost:0,trust:0,impact:0}]],
 closure:["Skoledebatt skaper konflikt","Foreldre protesterer mot et forslag om å endre skolekretsene. Befolkningsprognosen viser at kapasiteten må vurderes.",[{label:"Behold skolen og styrk tilbudet",cost:8,trust:4,impact:0},{label:"Utred ny skolekrets med medvirkning",cost:1,trust:1,impact:0},{label:"Gjennomfør rask omstilling",cost:0,trust:-5,impact:0}]]
 }[kind];
 if(!data)return false;state.events.unshift({id:state.nextId++,kind,title:data[0],text:data[1],options:data[2],month:state.month,resolved:false});return true;
}
function variedEvent(){
 const q=cityQuality(),candidates=["festival","employer","tourists","strike","flood","cut","developer","youth","exhibition","sport","budget","parking","tourismDeal","closure"];
 if(q.score<52)candidates.push("decline","protest","decline");
 if(state.satisfaction<58)candidates.push("protest","protest");
 if(utilityEvent()||busCapacityEvent())return;if(state.month%10===0&&regionalIssue())return;if(state.month%7===0&&state.assets.some(a=>a.owner==="municipal"&&a.condition<60&&!state.events.some(e=>!e.resolved&&e.asset===a.id)))return assetMaintenanceEvent();
 let pool=candidates.filter(k=>cooldownEligible(k)&&scenarioEligible(k));if(pool.length)newScenarioEvent(pool[Math.floor(rng()*pool.length)]);
}
function resolveScenario(e,index){let o=e.options[index];if(!o||e.resolved||!spend(o.cost))return;state.satisfaction=clamp(state.satisfaction+o.trust,10,100);state.pop=Math.max(100,state.pop+(o.pop||0));if(o.impact)state.effects.push({name:e.title,tourism:o.impact,until:state.month+6});applyLinkedOption(e,o);
 if(e.kind==="protest"){let road=state.tiles.find(t=>t.road==="pedestrian");if(road)road.damage=o.cost>0?0:1}
 e.resolved=true;e.choice=o.label;e.cost=o.cost;state.progress.serviceCases++;log(e.title+": "+o.label+".");save();closeModal();render();toast("Vedtaket er gjennomført.");
}
function openBusiness(a){
 if(a?.type==="shopping")return mallDialog10(a);
 let config=businessConfig(a),d=BUSINESS[a.type],p=venueForecast(a),last=a.lastBusiness,loc=businessLocation(a),own=a.owner==="municipal",listing=activeListing(a);
 const cards=(items,kind)=>items.map(o=>'<div class="program-card"><div class="program-thumb" style="background:linear-gradient(145deg,'+(kind==="art"?o.colors.join(","):"#294952,#b28d76,#34445d")+')"><span>'+ (kind==="art"?"◈":"▶")+'</span></div><div><b>'+esc(o.name)+'</b><small>'+esc(kind==="art"?o.artist+" · "+o.genre:o.genre)+" · "+(kind==="art"?"Attraktivitet "+o.appeal:"Interesse "+o.appeal+" %")+'</small></div><span class="pill">'+(kind==="art"?config.collection.includes(o.id)?"Eies":kr(o.price):kr(o.fee)+"/mnd")+'</span></div>').join("");
 modal(a.name,'<div class="row"><span class="pill">'+TYPES[a.type].name+'</span><span class="pill '+(config.open?"good":"warn")+'">'+(config.open?"Åpent":"Stengt")+'</span></div><div class="row"><span>Innbyggere i nærområdet</span><b>'+fmt(loc.population)+'</b></div>'+ (studentDemand(a)>0?'<div class="row"><span>Ekstra studentetterspørsel/mnd. (anslag)</span><b>'+fmt(studentDemand(a)*loc.access)+'</b></div>':"")+'<div class="row"><span>Konkurrerende tilbud</span><b>'+loc.competition+'</b></div><div class="row"><span>Kollektivtilgang</span><b>'+(loc.linked?'Ja':'Nei')+'</b></div><div class="row"><span>Eier</span><b>'+(own?'Kommunen':esc(a.privateOwner||'Privat'))+'</b></div><div class="row"><span>Tomtestørrelse</span><b>'+assetCells(a).length+' ruter</b></div><div class="row"><span>Årsverk totalt</span><b>'+dec(staffingContext(a).total)+'</b></div><div class="row"><span>Turistsynergi i nærheten</span><b>+'+fmt(loc.cluster*100)+' %</b></div><div class="business-stats"><div><small>Besøk / salg per måned</small><strong>'+fmt(p.visits)+'</strong></div><div><small>Turister</small><strong>'+fmt(p.tourists)+'</strong></div><div><small>Inntekter</small><strong>'+kr(p.gross)+'</strong></div><div><small>Drift</small><strong>'+kr(p.cost)+'</strong></div><div><small>Resultat</small><strong class="'+(p.net>=0?"good":"bad")+'">'+kr(p.net)+'</strong></div><div><small>Kapasitetsutnyttelse</small><strong>'+fmt(p.fill*100)+' %</strong></div></div><p class="sub">Prognose for nåværende innstillinger'+(last?". Forrige faktiske simulering: "+fmt(last.visits)+" besøk, "+kr(last.net)+" i resultat.":".")+'</p><div class="actions">'+button("Driftsregnskap","ops")+button("Bygg og kapasitet","property")+(a.type==="amusement"?button("Attraksjoner og karuseller","rides","primary"):"")+(own?button("Priser og drift","configure","primary")+button("Utvid på kartet","expand-lots")+button(listing?"Se budrunde ("+listing.offers.length+")":"Legg ut for salg","sale")+button(a.delegatedBusiness===false?"Overlat drift til direktør":"Unnta fra direktørstyring","delegate")+(a.type==="museum"?button("Kunstsamling og utstilling","art"):a.type==="cinema"?button("Velg filmer","films"):""):"")+'</div>'+(a.lastDirector?'<p class="sub">Siste direktørtiltak: '+money(a.lastDirector.before)+' → '+money(a.lastDirector.after)+'/mnd. (prognose), '+dec(a.lastDirector.staffBefore)+' → '+dec(a.lastDirector.staffAfter)+' årsverk.</p>':"")+(own?"":'<p class="notice">Privat drift. Resultatet tilfaller eieren, ikke kommunen. '+(a.guaranteeUntil>state.month?'Avtalt drift til '+date({month:a.guaranteeUntil})+'.':'')+'</p>') + (a.type==="museum"?'<h3>Utstilt akkurat nå</h3>'+(works(a).length?cards(works(a),"art"):'<div class="notice">Ingen kunst utstilt. Velg verk for å tiltrekke besøkende.</div>'):a.type==="cinema"?'<h3>Kinoprogram</h3>'+cards(films(a),"film"):""));
 hook(v=>{if(v==="rides"){parkRideDialog(a);return}if(v==="sale"){saleDialog(a);return}if(v==="expand-lots"){expansionDialog(a);return}if(v==="delegate"){a.delegatedBusiness=a.delegatedBusiness===false;save();openBusiness(a);render();return}if(v==="ops"){opDetail(a);return}if(v==="property"){assetDetailStandard(a);return}if(v==="configure"){configureBusiness(a);return}if(v==="art"){selectArt(a);return}if(v==="films")selectFilms(a)},$("#modalBody"));
}
function configureBusiness(a){
 if(a.owner!=="municipal")return;let c=businessConfig(a),d=BUSINESS[a.type],staff=staffingContext(a);
 form("Drift og priser",field("Pris per "+d.unit+" (kr)","price",c.price,"number",0,5000)+field(a.type==="amusement"?"Grunnbemanning (årsverk)":"Ansatte (årsverk)","staff",staff.regular,"number",0,staff.limit,.5)+field("Markedsføring (mill. kr / mnd.)","marketing",c.marketing,"number",0,10,.01)+field("Åpningsdager per måned","days",c.days,"number",1,31)+field("Tilbudskvalitet (0–100)","quality",c.quality,"number",20,100)+(a.type==="cinema"?field("Visninger per sete per dag","shows",c.shows,"number",1,12):"")+check("Virksomheten er åpen","open",c.open)+'<p class="sub">Bemanningsgrense: '+fmt(staff.limit)+' årsverk, beregnet ut fra anleggets størrelse. Direktøren anbefaler '+fmt(staff.recommended)+' årsverk i grunnbemanningen.'+(a.type==="amusement"?" Åpne attraksjoner har i tillegg "+fmt(staff.extra)+" egne årsverk.":"")+'</p><div id="bizEstimate" class="notice"></div>',"Lagre driften",f=>{a.delegatedBusiness=false;Object.assign(c,businessForm(f,c));assetOps(a);a.ops.staff=clamp(+f.get("staff"),0,businessStaffLimit(a));c.staff=a.ops.staff;save();openBusiness(a);render();toast("Driften er oppdatert.")});
 function recalc(){const f=new FormData($("#entry")),copy={...a,ops:{...assetOps(a),staff:+f.get("staff")},business:{...c,...businessForm(f,c)}};let p=venueForecast(copy);$("#bizEstimate").innerHTML="Prognose: "+fmt(p.visits)+" besøk/salg · "+kr(p.gross)+" inntekter · "+kr(p.net)+" resultat per måned.<br>Årsverk totalt: <b>"+dec(copy.ops.staff+(copy.business.open?parkStats(copy).staff:0))+"</b> · Lønn: "+kr(p.salary)+"/mnd.<br>Forventede årsutgifter: "+kr(p.cost*12)+(p.cost*12>copy.ops.budget?"<br><b class=\"bad\">Driften overstiger årsbudsjettet. Endre rammen i Driftsregnskap.</b>":"")}
 $("#entry").oninput=recalc;recalc();
}
function businessForm(f,c){return {price:+f.get("price"),staff:+f.get("staff"),marketing:+f.get("marketing"),days:+f.get("days"),quality:+f.get("quality"),shows:f.has("shows")?+f.get("shows"):c.shows,open:f.has("open")}}
function selectArt(a){
 if(a.owner!=="municipal")return;let c=businessConfig(a);
 modal("Kunstsamling",'<p>Velg inntil seks verk som skal stilles ut. Verkene er originale, fiktive spillobjekter. Kjøpte verk forblir i samlingen.</p><form id="artForm">'+ART.map(o=>'<label class="program-card selectable"><input type="checkbox" name="works" value="'+o.id+'" '+(c.exhibit.includes(o.id)?"checked":"")+'><div class="program-thumb art-thumb" style="background:linear-gradient(145deg,'+o.colors.join(",")+')"><span>◈</span></div><div><b>'+esc(o.name)+'</b><small>'+esc(o.artist)+" · "+o.genre+' · '+o.year+'</small><small>Attraktivitet +'+o.appeal+'</small></div><span class="pill">'+(c.collection.includes(o.id)?"Eies":kr(o.price))+'</span></label>').join("")+'<div id="artCost" class="notice"></div><div class="actions"><button class="primary" type="submit">Lagre utstilling</button></div></form>');
 const selection=()=>Array.from($("#artForm").querySelectorAll("input:checked")).map(el=>el.value),calc=()=>ART.filter(o=>selection().includes(o.id)&&!c.collection.includes(o.id)).reduce((n,o)=>n+o.price,0),refresh=()=>$("#artCost").textContent=selection().length+" / 6 verk · Nye anskaffelser "+kr(calc());
 $("#artForm").onchange=refresh;refresh();$("#artForm").onsubmit=e=>{e.preventDefault();let ids=selection();if(ids.length>6){toast("Velg maksimalt seks kunstverk.");return}let cost=calc();if(!spend(cost))return;c.collection=Array.from(new Set([...c.collection,...ids]));c.exhibit=ids;log("Ny utstilling i "+a.name+": "+ids.length+" verk.");save();openBusiness(a);render();toast("Utstillingen er oppdatert.")};
}
function selectFilms(a){if(a.owner!=="municipal")return;
 let c=businessConfig(a);
 modal("Kinoprogram",'<p>Velg én til fire filmer. Publikumsinteresse, lisensavgift og andel av billettinntekt påvirker resultatet. Alle titler er fiktive.</p><form id="filmForm">'+FILMS.map(f=>'<label class="program-card selectable"><input type="checkbox" name="films" value="'+f.id+'" '+(c.films.includes(f.id)?"checked":"")+'><div class="program-thumb film-thumb"><span>▶</span></div><div><b>'+esc(f.name)+'</b><small>'+f.genre+' · Interesse '+f.appeal+' %</small><small>Lisens '+kr(f.fee)+'/mnd + '+fmt(f.share*100)+' %</small></div></label>').join("")+'<div class="actions"><button type="submit" class="primary">Lagre filmprogram</button></div></form>');
 $("#filmForm").onsubmit=e=>{e.preventDefault();let ids=Array.from($("#filmForm").querySelectorAll("input:checked")).map(x=>x.value);if(ids.length<1||ids.length>4){toast("Velg mellom én og fire filmer.");return}c.films=ids;save();openBusiness(a);render();toast("Kinoprogrammet er oppdatert.")};
}
function renderTourism(){
 let b=businessSummary(),t=b.tour,q=cityQuality(),last=state.tourism.last;
 $("#main").innerHTML='<div class="shortcut09">'+button("Kjøpesentre og butikker","nav09-malls10")+button("Investorer","nav09-market10")+'</div>'+portfolioPanel()+laborPanel()+festivalPanel()+partnershipPanel()+'<div class="business-stats"><div><small>Turister / måned</small><strong>'+fmt(t.visitors)+'</strong></div><div><small>Hotell- og campingnetter</small><strong>'+fmt(t.nights)+'</strong></div><div><small>Lokalt turistforbruk</small><strong>'+kr(t.spend)+'</strong></div><div><small>Virksomheters omsetning</small><strong>'+kr(b.gross)+'</strong></div><div><small>Driftskostnader</small><strong>'+kr(b.cost)+'</strong></div><div><small>Driftsresultat</small><strong class="'+(b.net>=0?"good":"bad")+'">'+kr(b.net)+'</strong></div></div><p class="sub">Prognose for inneværende måned. Turistforbruk er et estimat for byen, ikke en egen inntekt i kommunebudsjettet.'+(last?" Forrige måned: "+fmt(last.visitors)+" turister.":"")+'</p><section class="panel"><div class="row"><h2>Virksomheter</h2>'+button("Bygg ny","new","primary")+'</div>'+(b.rows.map(v=>'<div class="grant-row"><div><h3>'+esc(v.a.name)+'</h3><p>'+fmt(v.visits)+' besøk/salg · '+fmt(v.tourists)+' turister · '+(v.a.owner==='private'?'Privat':'Kommunal')+'</p><b class="'+(v.net>=0?"good":"bad")+'">'+kr(v.net)+'/mnd</b></div>'+button(v.a.owner==="private"?"Innsyn":"Drift","biz-"+v.a.id)+'</div>').join("")||'<p class="sub">Etabler et museum, kino, hotell eller annen virksomhet fra byggemenyen.</p>')+'</section><section class="panel" style="margin-top:12px"><h2>Hvorfor folk velger kommunen</h2><div class="row"><span>Attraktivitet</span><b>'+fmt(q.score)+' / 100</b></div><div class="row"><span>Tjenester</span><b>'+fmt(q.service)+' / 100</b></div><div class="row"><span>Arbeidsplasser</span><b>'+fmt(q.employment)+' / 100</b></div><div class="row"><span>Mobilitet</span><b>'+fmt(q.mobility)+' / 100</b></div><div class="row"><span>Netto flytting sist måned</span><b class="'+(state.migration.last>=0?"good":"bad")+'">'+fmt(state.migration.last)+'</b></div>'+(state.migration.last<0?'<div class="notice">Nå flytter folk fra kommunen: '+esc(state.migration.reasons.join(", "))+'.</div>':'')+'</section>';
 hook(v=>{if(v==="portfolio"){portfolioDialog();return}if(v.startsWith("partner-")){partnershipDialog(state.partnerships.find(c=>c.id===+v.slice(8)));return}if(v==="new"){tab="map";showCategory("business")}else openBusiness(byId(+v.slice(4)))},$("#main"))
}
let routeEditId=null,routeDraft=[];
function roadUsable(x,y){return x>=0&&x<W&&y>=0&&y<H&&tile(x,y)?.road&&tile(x,y).road!=="pedestrian"&&(!["ferry","bridge","tunnel"].includes(tile(x,y).road)||connectionAt(x,y)?.active)&&isOpen(x,y)}
function pathBetween(a,b){let start=a.y*W+a.x,end=b.y*W+b.x,queue=[start],prev=new Map([[start,-1]]),i=0;for(;i<queue.length;i++){let k=queue[i];if(k===end)break;let x=k%W,y=Math.floor(k/W);for(let [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){let n=ny*W+nx;if(roadUsable(nx,ny)&&!prev.has(n)){prev.set(n,k);queue.push(n)}}}
 if(!prev.has(end))return null;let p=[];for(let k=end;k!==-1;k=prev.get(k))p.push({x:k%W,y:Math.floor(k/W)});return p.reverse()}
function routePath(ids){let points=[];for(let i=1;i<ids.length;i++){let a=state.stops.find(s=>s.id===ids[i-1]),b=state.stops.find(s=>s.id===ids[i]);if(!a||!b)return null;let p=pathBetween(a,b);if(!p)return null;points.push(...(i===1?p:p.slice(1)))}return points}
function stopAction(x,y){
 if(!roadUsable(x,y)||tile(x,y).terrain==="water"){toast("Velg en trafikkerbar vei på land.");return}
 let old=state.stops.find(s=>s.x===x&&s.y===y);if(old){modal(old.name,'<p>Busstopp · '+state.routes.filter(r=>r.stops.includes(old.id)).length+' ruter</p><div class="actions">'+button("Endre navn","rename")+button("Fjern stopp","remove","danger")+'</div>');hook(v=>{if(v==="remove"){if(!confirm("Fjern holdeplassen? Bussrutene legges om hvis mulig."))return;rememberMap();cleanupRoadFurniture(old.id);save();closeModal();render()}else form("Endre navn",field("Navn","name",old.name,"text"),"Lagre",f=>{old.name=String(f.get("name"));save();closeModal();render()})},$("#modalBody"));return}
 form("Ny holdeplass",field("Navn","name","Holdeplass "+(state.stops.length+1),"text")+'<p class="sub">Investering 0,12 mill. kr. Plasser deretter flere stopp før du oppretter en bussrute.</p>',"Bygg holdeplass",f=>{if(!spend(.12))return;state.stops.push({id:state.nextId++,x,y,name:String(f.get("name")).trim()});save();closeModal();render();toast("Holdeplassen er bygget.")});
}
function routeSelection(x,y){let a=state.stops.find(s=>s.x===x&&s.y===y);if(!a){toast("Trykk på en eksisterende bussholdeplass.");return}if(routeDraft.includes(a.id)){routeDraft=routeDraft.slice(0,routeDraft.indexOf(a.id)+1)}else{let next=[...routeDraft,a.id];if(next.length>1&&!routePath(next)){toast("Det er ingen sammenhengende bussvei til stoppet.");return}routeDraft=next}
 draw();updateTools();toast(routeDraft.length+" stopp i ruten");}
function createRoute(){if(routeDraft.length<2){toast("Velg minst to stopp.");return}let p=routePath(routeDraft);if(!p){toast("Stoppene har ikke sammenhengende vei.");return}
 routeForm(routeEditId?state.routes.find(r=>r.id===routeEditId):null,[...routeDraft],p);
}
function routeForm(r,ids,path){
 let names=ids.map(id=>state.stops.find(s=>s.id===id)?.name||"Fjernet stopp");
 form(r?"Rediger bussrute":"Ny bussrute",field("Rutenavn","name",r?.name||"Linje "+(state.routes.length+1),"text")+field("Billettpris (kr)","fare",r?.fare??34,"number",0,150)+field("Avganger per time","frequency",r?.frequency??4,"number",1,20)+field("Antall busser","buses",r?.buses??3,"number",1,50)+check("Ruten er i drift","active",r?.active??true)+'<p class="sub">'+names.map(esc).join(" → ")+' · '+path.length+' veiruter. Ny buss koster 2 mill. kr.</p>',"Lagre bussrute",f=>{let count=+f.get("buses"),cost=Math.max(0,count-(r?.buses||0))*2;if(!spend(cost))return;let data={name:String(f.get("name")),fare:+f.get("fare"),frequency:+f.get("frequency"),buses:count,stops:ids,path,active:f.has("active"),interrupted:path.length<2};if(r)Object.assign(r,data,{managedBy:null});else state.routes.push({id:state.nextId++,...data});routeDraft=[];save();closeModal();setTool("inspect");toast("Bussruten er lagret.")});
}
// Delegated municipal transit planning. Existing/manual routes are never changed.
function transitPlanState(s=state){
 const u=s.admin.units.traffic;
 u.transit??={enabled:true,lastCheck:null,lastBuilt:null,status:"Direktøren har ennå ikke vurdert bussnettet.",project:null};
 return u.transit;
}
function transitCoverage(){
 const active=state.routes.filter(r=>r.active&&transitStats(r).valid);
 const served=new Set(active.flatMap(r=>r.stops));
 const stops=state.stops.filter(s=>served.has(s.id));
 return {active,stops,covered:(x,y)=>stops.some(s=>Math.abs(s.x-x)+Math.abs(s.y-y)<=3)};
}
function transitRoadDemand(x,y){
 let demand=0;
 // The map is a stylized representation: developed homes and destinations near a road create demand.
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  const dist=Math.abs(dx)+Math.abs(dy);if(!dist||dist>2)continue;
  const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H||!isOpen(nx,ny))continue;
  const t=tile(nx,ny),weight=dist===1?1:.48;
  if(t.zone&&t.level>0)demand+=weight*t.level*(t.zone==="residential"?2:t.zone==="commercial"?1.8:1.2);
  if(t.asset){const a=byId(t.asset);if(a)demand+=weight*(["school","secondary","upper","terminal","care","townhall"].includes(a.type)?5:2.5);}
 }
 return demand;
}
function transitRoadTree(origin){
 const start=origin.y*W+origin.x,queue=[start],previous=new Map([[start,-1]]),distance=new Map([[start,0]]);
 for(let i=0;i<queue.length;i++){
  const k=queue[i],x=k%W,y=Math.floor(k/W),d=distance.get(k);if(d>=25)continue;
  for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
   const next=ny*W+nx;if(!roadUsable(nx,ny)||previous.has(next))continue;
   previous.set(next,k);distance.set(next,d+1);queue.push(next);
  }
 }
 return {queue,distance,path(end){let p=[];for(let k=end;k!==-1;k=previous.get(k))p.push({x:k%W,y:Math.floor(k/W)});return p.reverse();}};
}
function transitPlanCandidate(){
 const coverage=transitCoverage(),demand=new Map(),roads=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(roadUsable(x,y)&&tile(x,y).terrain!=="water"){
  const weight=transitRoadDemand(x,y),covered=coverage.covered(x,y);
  if(weight>0){const p={x,y,k:y*W+x,weight,unserved:!covered};roads.push(p);demand.set(p.k,p);}
 }
 if(!roads.length)return {reason:"Ingen trafikkerbare veier nær boliger eller virksomheter."};
 const unserved=roads.filter(r=>r.unserved);
 if(unserved.length<2)return {reason:"Bussnettet dekker allerede de fleste bebygde områdene."};
 // Select geographically distinct origins before tracing paths through the road graph.
 const origins=[];
 for(const p of [...unserved].sort((a,b)=>b.weight-a.weight||a.k-b.k)){
  if(origins.every(a=>Math.abs(a.x-p.x)+Math.abs(a.y-p.y)>=3))origins.push(p);
  if(origins.length>=18)break;
 }
 const existing=new Map(state.stops.filter(s=>roadUsable(s.x,s.y)).map(s=>[s.y*W+s.x,s]));
 let best=null;
 for(const origin of origins){
  const tree=transitRoadTree(origin);
  for(const endKey of tree.queue){
   const endpoint=demand.get(endKey),length=tree.distance.get(endKey);
   if(length<5||!endpoint||endpoint.weight<1)continue;
   const path=tree.path(endKey),points=[path[0]];
   // Place a stop every 3–5 road cells; favor existing stops or nearby destinations.
   for(let i=4;i<path.length-3;i+=4){
    const choices=[i-1,i,i+1].filter(j=>j>0&&j<path.length-1&&tile(path[j].x,path[j].y).terrain!=="water"&&Math.abs(path[j].x-points.at(-1).x)+Math.abs(path[j].y-points.at(-1).y)>=2);
    if(!choices.length)continue;
    choices.sort((a,b)=>{
     const rank=j=>{let k=path[j].y*W+path[j].x;return (existing.has(k)?4:0)+(demand.get(k)?.weight||0)+(demand.get(k)?.unserved?2:0)};
     return rank(b)-rank(a)||a-b;
    });
    points.push(path[choices[0]]);
   }
   points.push(path.at(-1));
   const newCoverage=unserved.filter(p=>points.some(s=>Math.abs(s.x-p.x)+Math.abs(s.y-p.y)<=3));
   if(newCoverage.length<2)continue;
   const gain=newCoverage.reduce((n,p)=>n+p.weight,0);
   if(gain<5)continue;
   const stops=points.map(p=>({...p,existing:existing.get(p.y*W+p.x)||null}));
   const newStops=stops.filter(s=>!s.existing).length;
   // One bus on shorter lines, two on longer corridors. More can be added manually.
   const buses=path.length>16?2:1,frequency=buses===2?3:2;
   const route={name:"",fare:34,frequency,buses,stops:stops.map((_,i)=>i),path,active:true};
   const forecast=transitStats(route),cost=buses*2+newStops*.12;
   const score=gain/(1+cost*.24+path.length*.018);
   if(!best||score>best.score)best={route,stops,cost,forecast,score,newStops,gain,coveredRoads:newCoverage.length};
  }
 }
 return best||{reason:"Ingen nye sammenhengende bussruter med tilstrekkelig udekket behov."};
}
function planDelegatedTransit(force=false){
 const u=state.admin.units.traffic,t=transitPlanState(),set=(status,project=null)=>{t.lastCheck=state.month;t.status=status;t.project=project;return false;};
 if(!u.auto||!t.enabled)return set("Automatisk ruteplanlegging er slått av. Du styrer bussnettet manuelt.");
 if(u.priority==="savings")return set("Sparemandat: direktøren avventer nye bussinvesteringer.");

 if(!force&&t.lastCheck===state.month)return false;
 // Growth policy reviews monthly, balanced quarterly, with prompt evaluation for the first line.
 
 const p=transitPlanCandidate();
 if(!p.route)return set(p.reason);
 const info={cost:p.cost,annualNet:p.forecast.net*12,stops:p.stops.length,newStops:p.newStops,buses:p.route.buses,passengers:p.forecast.riders};
 if(p.cost>unitRemaining("traffic")+.00001)return set("Rute klar til vurdering, men etaten mangler disponible prosjektmidler.",info);
 const b=budget(),f=fiscalStatus(b);
 if(p.cost>f.free+.00001)return set(p.cost>f.remaining+.00001?"Rute klar til vurdering, men kommunens samlede årsramme er brukt opp.":"Rute klar til vurdering, men kommunens frie likviditet er for lav.",info);
 // Investments need a project budget; future bus losses are posted in the ordinary operating budget.
 if(p.forecast.net<0&&state.cash-p.cost+Math.min(0,b.net+p.forecast.net)*6<f.reserve)return set("Ruten er utsatt: prognosen viser at driftsreserven kan bli for lav de neste seks månedene.",info);
 if(!unitSpend("traffic",p.cost))return set("Investeringen kunne ikke godkjennes innenfor rammene.",info);
 const ids=[];
 for(const pStop of p.stops){
  if(pStop.existing){ids.push(pStop.existing.id);continue}
  const district=districtName(pStop.x,pStop.y),base=district+" holdeplass";
  let name=base,i=2;while(state.stops.some(s=>s.name===name))name=base+" "+i++;
  const stop={id:state.nextId++,x:pStop.x,y:pStop.y,name,managedBy:"traffic"};state.stops.push(stop);ids.push(stop.id);
 }
 const first=p.stops[0],last=p.stops.at(-1),a=districtName(first.x,first.y),z=districtName(last.x,last.y);
 let line=1;while(state.routes.some(r=>r.name.startsWith("Linje "+line+" –")||r.name==="Linje "+line))line++;
 const name="Linje "+line+" – "+(a===z?a:a+" – "+z);
 state.routes.push({...p.route,id:state.nextId++,name,stops:ids,managedBy:"traffic",createdMonth:state.month});
 t.lastCheck=state.month;t.lastBuilt=state.month;t.project=info;t.status=name+" satt i drift med "+p.stops.length+" stopp og "+p.route.buses+" buss"+(p.route.buses===1?".":"er.");
 adminLog("traffic",t.status+" ("+p.newStops+" nye holdeplasser, prognose "+fmt(p.forecast.riders)+" passasjerer per måned)",p.cost);
 return true;
}
function transitDirectorStatus(){
 const u=state.admin.units.traffic,t=transitPlanState(),p=t.project;
 const status=!u.auto||!t.enabled?"Manuell styring":u.priority==="savings"?"Sparemandat – ingen nye ruter":t.status;
 return '<section class="panel"><h3>Direktørens kollektivplan</h3><p>'+esc(status)+'</p><div class="row"><span>Automatisk opprettede ruter</span><b>'+state.routes.filter(r=>r.managedBy==="traffic").length+'</b></div><div class="row"><span>Etatsramme igjen</span><b>'+kr(unitRemaining("traffic"))+'</b></div>'+(p?'<div class="row"><span>Siste prosjektkostnad</span><b>'+kr(p.cost)+'</b></div><div class="row"><span>Anslått driftsresultat/år</span><b>'+kr(p.annualNet)+'</b></div><div class="row"><span>Forventede passasjerer/mnd.</span><b>'+fmt(p.passengers)+'</b></div>':'')+(t.lastCheck!==null?'<p class="sub">Sist vurdert: '+date({month:t.lastCheck})+'.</p>':'')+'<p class="sub">Månedlige vurderinger. Antall nye linjer avhenger av mandat, behov og økonomi. Nye ruter krever både etatsramme og kommunalt handlingsrom.</p></section>';
}

function renderTransit(){let rows=state.routes.map(r=>({r,...transitStats(r)})),page=pageRows11("routes",rows,a=>a.r.name);$("#main").innerHTML='<section class="panel"><div class="row"><h2>Kollektivtransport</h2>'+button("Ny holdeplass","stop","primary")+'</div><p>'+state.stops.length+' holdeplasser · '+state.routes.length+' bussruter</p><div class="actions">'+button("Tegn bussrute","route")+button("Vis kartet","map")+button("Direktør og mandat","director")+'</div></section>'+transportStatus()+transitDirectorStatus()+transportRegionalPanel()+railPanel()+'<div class="business-stats"><div><small>Passasjerer / mnd.</small><strong>'+fmt(rows.reduce((n,a)=>n+a.riders,0))+'</strong></div><div><small>Billettinntekter</small><strong>'+kr(rows.reduce((n,a)=>n+a.revenue,0))+'</strong></div><div><small>Drift</small><strong>'+kr(rows.reduce((n,a)=>n+a.cost,0))+'</strong></div></div>'+page.html+'<div class="stack">'+page.rows.map(a=>'<article class="card"><div class="row"><h3>'+esc(a.r.name)+(a.r.managedBy==="traffic"?' <small>· Direktør</small>':'')+'</h3><span class="pill '+(a.valid?"good":"warn")+'">'+(a.r.openMonth>state.month?"Åpner "+date({month:a.r.openMonth}):a.valid?"Aktiv":"Ikke trafikkerbar")+'</span></div><p>'+a.r.stops.length+' stopp · '+a.r.buses+' busser · '+a.r.fare+' kr</p><div class="row"><span>'+fmt(a.riders)+' passasjerer / mnd.</span><b>'+kr(a.net)+'</b></div>'+(a.unmet>0?'<p class="notice">'+fmt(a.unmet)+' passasjerreiser uten plass · vurder flere busser</p>':'')+'<div class="actions">'+button("Rediger","edit-"+a.r.id)+button("Legg om","reroute-"+a.r.id)+button("Vis","show-"+a.r.id)+button("Fjern","del-"+a.r.id,"danger")+'</div></article>').join("")+'</div>';
 hook(v=>{if(transportRegionalAction(v))return;if(railAction(v))return;if(v==="director"){directorDialog("traffic");return}if(v==="stop"){setTool("busstop");return}if(v==="route"){setTool("busroute");return}if(v==="map"){closePanel();return}let id=+v.split("-")[1],r=state.routes.find(x=>x.id===id);if(v.startsWith("reroute-")){setTool("busroute");routeDraft=[];routeEditId=r.id;updateTools();toast("Velg ny holdeplassrekke for "+r.name);return}if(v.startsWith("edit"))routeForm(r,r.stops,r.path||[]);else if(v.startsWith("show")){let p=r.path[0];if(p){pan={x:(W/2-p.x)*matrix.cell,y:(H/2-p.y)*matrix.cell};closePanel()}}else{modal("Fjern bussrute",'<p>Fjerne '+esc(r.name)+'? Bussene selges ikke automatisk.</p><div class="actions">'+button("Fjern ruten","yes","danger")+'</div>');hook(()=>{state.routes=state.routes.filter(x=>x.id!==id);save();closeModal();render()},$("#modalBody"))}},$("#main"));bindPage11("routes",renderTransit); }
function drawTransit(c,rect,circle,cell){if(cell<7)return;let vw=canvas.getBoundingClientRect(),x0=-matrix.x/cell-1,y0=-matrix.y/cell-1,x1=(vw.width-matrix.x)/cell+1,y1=(vw.height-matrix.y)/cell+1,visible=p=>p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1;
 let paths=state.routes.filter(r=>r.active&&r.path?.length>1&&r.stops.length>=2&&r.path.every(p=>roadUsable(p.x,p.y))).map(r=>({path:r.path,active:true,r}));if(routeDraft.length>1){let p=routePath(routeDraft);if(p)paths.push({path:p,active:false})}
 for(const line of paths){if(!line.path.some(visible))continue;let future=line.r?.openMonth>state.month;c.strokeStyle=line.r?.express?"#925bd4df":line.active?"#329edacc":"#fff6a6e8";c.lineWidth=line.r?.express?.factor? .13:line.active?.075:.15;if(future)c.setLineDash([.20,.13]);c.beginPath();line.path.forEach((p,i)=>i?c.lineTo(p.x+.5,p.y+.5):c.moveTo(p.x+.5,p.y+.5));c.stroke();if(future)c.setLineDash([]);
  if(line.active&&!future&&cell>=23&&city11().identity.graphics!=="light"){let length=line.path.length,buses=Math.min(6,line.r.buses),time=Date.now()/1800;for(let k=0;k<buses;k++){let point=(time+k*length/buses)%(2*(length-1));if(point>length-1)point=2*(length-1)-point;let idx=Math.floor(point),a=line.path[idx],b=line.path[Math.min(length-1,idx+1)],f=point-idx,x=a.x+.5+(b.x-a.x)*f,y=a.y+.5+(b.y-a.y)*f;rect(x-.12,y-.085,.24,.17,"#ffffff");rect(x-.09,y-.062,.18,.12,"#237aac")}}
 }
 if(cell<9)return;for(const s of state.stops){if(!visible(s)||!roadUsable(s.x,s.y))continue;let chosen=routeDraft.includes(s.id);circle(s.x+.5,s.y+.5,chosen?.18:.095,chosen?"#ecc05f":"#216e98");if(cell>17&&!chosen)circle(s.x+.5,s.y+.5,.041,"#f5faf7")}
}
function addStarterBusinesses(s){
 if(s.mode!=="city"||s.assets.some(a=>BUSINESS[a.type]))return;
 const list=[["museum","Solvik kunstmuseum",180],["cinema","Sentrum kino",180],["hotel","Havnehotellet",105],["restaurant","Bryggerestaurant",80]];
 const candidates=[];for(let y=OFFSET_Y+5;y<OFFSET_Y+18;y++)for(let x=OFFSET_X+7;x<OFFSET_X+23;x++){
  let t=s.tiles[y*W+x];if(t.terrain==="water"||t.road||t.asset||t.zone||s.permits.some(p=>p.status==="pending"&&(p.kind==="road-route"?p.points.some(q=>q.x===x&&q.y===y):p.x===x&&p.y===y)))continue;
  if([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>s.tiles[b*W+a]?.road))candidates.push({x,y});
 }
 for(let [type,name,cap] of list){let p=candidates.shift();if(!p)break;let a={id:s.nextId++,x:p.x,y:p.y,type,name,capacity:cap,condition:83,age:8,quality:"normal",owner:"municipal",maintenance:1};let t=s.tiles[p.y*W+p.x];t.asset=a.id;t.terrain="grass";let c=businessConfig(a);if(type==="museum"){c.collection=["a0","a1"];c.exhibit=["a0","a1"]}s.assets.push(a)}
}
function normalizeState(s){
 if(legacyValid(s))s=migrate(s);if(!s||s.schema!==2)return s;expandMap(s);
 s.clock??={running:true,speed:1,lastTick:Date.now(),offline:true};
 s.difficulty??="normal";s.districts={...Object.fromEntries(SECTORS.map(q=>[q.id,q.name])),...(s.districts||{})};s.buildingApplications??=[];s.autoApprove??=true;s.nextApplication??=1;
 s.effects??=[];s.stops??=[];s.routes??=[];s.tourism??={history:[],last:null};s.migration??={last:0,quality:65,reasons:[],history:[]};
 for(const t of s.tiles)if(t.zone&&t.level>0&&t.private===undefined)t.private=true;
 if(!s.startersAdded){addStarterBusinesses(s);s.startersAdded=true}normalizeAdmin(s);normalizeFinance(s);normalizeTownModel(s);city08(s);civic09(s);initialize10(s);city11(s);syncStations09(s);
 const qb=s.progress.quarterBase;qb.routes??=s.routes.filter(r=>r.active).length;qb.stops??=s.stops.length;qb.cases??=s.progress.serviceCases;qb.grants??=s.applications.filter(a=>a.status==="approved").length;qb.pop??=s.pop;qb.land??=s.progress.unlocked.length;
 return s;
}
function constructionPipeline(){let labor=laborMarket();
 // Development is driven by private applications, not instant population placement.
 for(const a of state.buildingApplications.filter(a=>a.status==="pending"&&a.due<=state.month)){if(state.autoApprove&&state.admin.units.planning.auto){let u=state.admin.units.planning;let approve=!(u.priority==="savings"&&a.rezoning);processApplication(a,approve,true);adminLog("planning",a.name+(approve?" automatisk godkjent.":" automatisk avslått."),0)}else{a.status="review";log("Byggesøknad venter på kommunens vedtak: "+a.name+".")}}
 let num=state.satisfaction>72?Math.min(14,4+Math.floor(state.pop/30000)):state.satisfaction>48?3:1;const shortage=utilityStatus().pressure;num=Math.max(0,Math.floor(num*(shortage>.35?.15:shortage>.12?.55:1)));
 const candidates=[];
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  let t=tile(x,y);if(!isOpen(x,y)||t.terrain==="water"||t.road||t.asset||t.level>=3||!campusAllows(x,y,null)||city08().plans[sectorId(x,y)]==="green"||reservedAt(x,y)||state.buildingApplications.some(a=>["pending","review","approved"].includes(a.status)&&a.x===x&&a.y===y))continue;
  if([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>tile(a,b).road&&tile(a,b).road!=="pedestrian"))candidates.push({x,y,t})
 }
 for(let i=0;i<num&&candidates.length;i++){
  let idx=Math.floor(rng()*candidates.length);let fav=candidates.map((p,i)=>city08().subsidies.some(s=>s.active&&s.district===sectorId(p.x,p.y)&&(!p.t.zone||p.t.zone==="residential"))?i:-1).filter(i=>i>=0);if(fav.length&&rng()<.65)idx=fav[Math.floor(rng()*fav.length)];if(labor.rate>.08&&rng()<.65){let zoned=candidates.map((p,i)=>["commercial","industry"].includes(p.t.zone)?i:-1).filter(i=>i>=0);if(zoned.length)idx=zoned[Math.floor(rng()*zoned.length)]}let pick=candidates.splice(idx,1)[0],kind=pick.t.zone||({housing:"residential",student:"residential",jobs:"industry",tourism:"commercial"}[city08().plans[sectorId(pick.x,pick.y)]])||(labor.rate>.10?["commercial","industry","commercial","residential"]:["residential","residential","commercial","industry"])[Math.floor(rng()*4)];
  const names={residential:"Boligprosjekt",commercial:"Butikk- og kontorbygg",industry:"Lokalt industribygg"};
  state.buildingApplications.unshift({id:state.nextApplication++,x:pick.x,y:pick.y,type:kind,name:PLACE_NAMES[(pick.x*31+pick.y*17)%PLACE_NAMES.length]+" "+names[kind].toLowerCase()+" – "+districtName(pick.x,pick.y),status:"pending",month:state.month,due:state.month+2,complete:state.month+3,rezoning:!pick.t.zone,level:Math.min(3,(pick.t.level||0)+1)});
 }
 for(const a of state.buildingApplications.filter(a=>a.status==="approved"&&a.complete<=state.month)){
  let t=tile(a.x,a.y);if(t.road||t.asset||t.terrain==="water"||!isOpen(a.x,a.y)||!campusAllows(a.x,a.y,null)){a.status="cancelled";continue}
  t.zone=a.type;t.level=a.level;t.private=true;t.terrain="grass";t.privateName=a.name;a.status="built";log(a.name+" er ferdigstilt av privat utbygger.");
 }
 state.buildingApplications=[...state.buildingApplications.filter(a=>["pending","review","approved"].includes(a.status)),...state.buildingApplications.filter(a=>!["pending","review","approved"].includes(a.status)&&state.month-a.month<18).slice(0,180)];
}
function processApplication(a,approve,automatic=false){
 if(!["pending","review"].includes(a.status))return;let t=tile(a.x,a.y);
 if(approve&&(t.road||t.asset||t.terrain==="water"||!campusAllows(a.x,a.y,null))){a.status="cancelled";return}
 a.status=approve?"approved":"denied";a.complete=state.month+1;log((automatic?"Automatisk vedtak: ":"Byggesak: ")+a.name+(approve?" godkjent.":" avslått."));
}
function developmentView(){
 let cases=state.buildingApplications.filter(a=>["pending","review","approved"].includes(a.status));$("#main").innerHTML='<section class="panel"><h2>Privat byggesaksbehandling</h2><p class="sub">Utbyggere foreslår bolig- og næringsbygg ved veinettet. Ved automatisk behandling kan de bygge selv etter fristen. Dette er en forenklet spillmekanikk, ikke norske saksbehandlingsregler.</p><div class="row"><span>Automatisk godkjenning ved frist</span>'+button(state.autoApprove?"På · slå av":"Av · slå på","auto",state.autoApprove?"primary":"")+'</div></section><div class="stack" style="margin-top:10px">'+(cases.map(a=>'<article class="card"><div class="row"><h3>'+esc(a.name)+'</h3><span class="pill">'+({pending:"Til behandling",review:"Krever vedtak",approved:"Under oppføring"}[a.status])+'</span></div><p>'+(a.rezoning?"Søker om ny arealbruk":"Utvikling av eksisterende område")+' · '+(a.status==="approved"?"Ferdig "+date({month:a.complete}):"Frist "+date({month:a.due}))+'</p><div class="actions">'+button("Se tomt","show-"+a.id)+(a.status!=="approved"?button("Godkjenn","approve-"+a.id,"primary")+button("Avslå","deny-"+a.id,"danger"):"")+'</div></article>').join("")||'<p class="empty">Nye søknader kommer når tiden går.</p>')+'</div>';
 hook(v=>{if(v==="auto"){state.autoApprove=!state.autoApprove;state.admin.units.planning.auto=state.autoApprove;save();render();return}let a=state.buildingApplications.find(x=>x.id===+v.split("-")[1]);if(v.startsWith("show")){pan={x:(W/2-a.x-.5)*matrix.cell,y:(H/2-a.y-.5)*matrix.cell};selected={x:a.x,y:a.y};tab="map";tool="inspect";render();return}processApplication(a,v.startsWith("approve"));save();render();toast("Byggesaken er behandlet.")},$("#main"));
}
function tickClock(){
 if(!state||["search11","venueSearch10"].includes(document.activeElement?.id)||storage11.pending||storage11.blocked||storage11.status.get(slot)?.error||clockBusy08||budgetReviewBusy09||!state.clock.running||mapInteracting||$("#dialog").open&&$("#modalBody").querySelector("form")||tab==="budgets09"&&document.activeElement?.closest?.("#budgetsForm09")||tab==="municipality"&&document.activeElement?.id==="search09")return;
 let now=Date.now(),period=60000/state.clock.speed,elapsed= Math.floor((now-state.clock.lastTick)/period);
 if(elapsed<1)return;
 let offlineCap=24,amount=Math.min(offlineCap,elapsed);
 if(!state.clock.offline&&elapsed>2){state.clock.lastTick=now;save();return}
 if(preview&&elapsed===1)return;
 let start=state,last=state.clock.lastTick,done=0;clockBusy08=true;function step(){try{if(state!==start||!state.clock.running||done>=amount){clockBusy08=false;if(state===start){if(done===amount&&elapsed>offlineCap)state.clock.lastTick=now;save();render();if(done>1)toast("Kommunen har utviklet seg i "+done+" måneder.");}return}advance(true);done++;state.clock.lastTick=last+done*period;if(done%1===0)save();if(amount>1)$("#statusHint").textContent="Beregner "+done+" / "+amount+" måneder";storage11.tail.then(()=>setTimeout(step,15))}catch(e){clockBusy08=false;state.clock.running=false;monthlyReserve08=null;console.error(e);toast("Automatisk tid pauset etter en feil.");save();render()}}step();
}
function clockSettings(){
 form("Spilltid",selectField("Hastighet","speed",[["0.25","0,25× · 1 måned per 4 minutter"],["0.5","0,5× · 1 måned per 2 minutter"],["1","1× · 1 måned per minutt"],["2","2× · 1 måned per 30 sekunder"],["5","5× · 1 måned per 12 sekunder"]],String(state.clock.speed))+selectField("Vanskelighetsgrad","difficulty",[["relaxed","Avslappet økonomi"],["normal","Normal"],["difficult","Krevende økonomi"]],state.difficulty)+check("Simuler mens appen er lukket (maks 24 måneder per gjenåpning)","offline",state.clock.offline)+check("La tiden gå automatisk","running",state.clock.running),"Lagre",f=>{state.clock.speed=+f.get("speed");state.difficulty=String(f.get("difficulty"));state.clock.offline=f.has("offline");state.clock.running=f.has("running");state.clock.lastTick=Date.now();save();closeModal();render()})
}
const ADMIN_UNITS=[
 {id:"planning",name:"Plan og bygg",desc:"Byggesøknader, utbygging, næringsareal",budget:8},
 {id:"property",name:"Eiendom og drift",desc:"Skoler, bygg, reparasjon og vedlikehold",budget:22},
 {id:"culture",name:"Kultur og reiseliv",desc:"Kino, museum, festivaler og fritid",budget:12},
 {id:"traffic",name:"Samferdsel",desc:"Veier, kollektivnett, øyforbindelser og trafikk",budget:14},
 {id:"utilities",name:"Vann, avløp og energi",desc:"Vannverk, avløpsanlegg og strømforsyning",budget:50},
 {id:"economy",name:"Økonomi og næring",desc:"Bedrifter, budsjett og økonomiske saker",budget:10},
 {id:"welfare",name:"Oppvekst og samfunn",desc:"Ungdom, folkehelse, tjenester og dialog",budget:15}
];
function normalizeAdmin(s){s.admin??={year:Math.floor(s.month/12),units:Object.fromEntries(ADMIN_UNITS.map(u=>[u.id,{budget:u.budget,spent:0,auto:true,priority:"balanced",request:u.budget+3}])),history:[]};for(let d of ADMIN_UNITS)s.admin.units[d.id]??={budget:d.budget,spent:0,auto:true,priority:"balanced",request:d.budget};transitPlanState(s);estateState(s);trustHistory(s);return s.admin}
function departmentFor(e){return ({protest:"welfare",decline:"welfare",employer:"economy",festival:"culture",tourists:"culture",strike:"traffic",flood:"traffic",cut:"economy",developer:"planning",youth:"welfare",exhibition:"culture",sport:"culture",budget:"economy",parking:"traffic",tourismDeal:"culture",closure:"welfare",condition:"property",fire:"property",natureRoad:"traffic",utilityShortage:"utilities",busCapacity:"traffic",district:"planning"})[e.kind]||"economy"}
function unitRemaining(id){let u=state.admin.units[id];return Math.max(0,u.budget-u.spent)}
function unitSpend(id,n){if(n>(city08().maxAuto??Infinity)&&!city08().approvedSpend){state.admin.units[id].blocked08="Krever politisk vedtak for "+kr(n);return false}if(n>unitRemaining(id)||!spend(n))return false;state.admin.units[id].spent+=n;return true}
function adminLog(id,text,cost){state.admin.history.unshift({month:state.month,unit:id,text,cost});state.admin.history=state.admin.history.slice(0,80);log(ADMIN_UNITS.find(u=>u.id===id).name+": "+text)}
const ESTATE_CRITICAL=new Set(["school","secondary","kind","care","fire","energy","water","sewer"]);
function estateCritical(a){return ESTATE_CRITICAL.has(a.type)}
function estateState(s=state){s.estate??={month:null,done:[],history:[],status:"Vedlikeholdsprogrammet vurderes hver måned."};return s.estate}
function estateCost(a){return buildCost(a.type,a.capacity,a.quality,a.underground)}
function estateNeeds(){
 let own=state.assets.filter(a=>a.owner==="municipal"),backlog=0,annual=0,poor=0,needy=0,critical=0;
 for(let a of own){let base=estateCost(a);if(a.condition<40){poor++;if(estateCritical(a))critical++}if(a.condition<80){needy++;backlog+=a.condition<45?Math.max(.4,base*.42):a.condition<60?Math.ceil((80-a.condition)/20)*Math.max(.25,base*.10):Math.ceil((80-a.condition)/12)*Math.max(.4,base*.045)}
  let monthlyWear=(.19+Math.max(0,1.15-state.maintenance)*.6)*Math.max(.3,2-(a.maintenance||1));annual+=12*monthlyWear/12*Math.max(.4,base*.045);
 }
 return {total:own.length,poor,critical,needy,backlog,annual,request:Math.ceil(Math.max(22,backlog+annual))};
}
function estateOptions(a,savings=false){
 let base=estateCost(a),opts=[];
 if(!savings&&a.condition<45)opts.push({label:"Rehabilitering",cost:Math.max(.4,base*.42),target:95});
 if(a.condition<60)opts.push({label:"Reparasjon",cost:Math.max(.25,base*.10),target:Math.min(100,a.condition+20)});
 if(a.condition>=45||!opts.length)opts.push({label:"Forebyggende vedlikehold",cost:Math.max(.4,base*.045),target:Math.min(100,a.condition+12)});
 return opts;
}
function runEstateMaintenance(){
 let e=estateState(),u=state.admin.units.property,need=estateNeeds();u.request=need.request;
 if(e.month!==state.month){e.month=state.month;e.done=[]}
 if(!u.auto){e.status="Manuell styring – ingen automatiske tiltak.";return false}
 let savings=u.priority==="savings",extra=["extreme","temporary"].includes(u.priority),growth=growthMandate(u),target=savings?40:extra?90:growth?85:80,max=Math.max(1,Math.ceil(need.total*(savings?.015:extra?.10:growth?.065:.035)));
 let left=Math.max(0,max-e.done.length),remaining=unitRemaining("property");if(!left){e.status="Månedens vedlikeholdskapasitet er brukt. Nye tiltak neste måned.";return false}
 if(remaining<=0){e.status="Etatsrammen er brukt opp. Øk årsrammen for flere tiltak.";return false}
 let free=fiscalStatus().free,available=Math.min(remaining,free);
 if(available<=0){e.status="Kommunens felles investerings- og tiltaksramme er brukt opp.";return false}
 const pending=new Map(state.events.filter(x=>!x.resolved&&["fire","condition"].includes(x.kind)).map(x=>[x.asset,x]));
 for(let [id,ev] of pending){let a=byId(id);if(!a||a.owner!=="municipal"||a.condition>=85){ev.resolved=true;ev.choice="Saken er ikke lenger aktuell";pending.delete(id)}}
 const choices=state.assets.filter(a=>a.owner==="municipal"&&!e.done.includes(a.id)&&a.condition<target&&(!savings||estateCritical(a))&&(!pending.has(a.id)||state.month-pending.get(a.id).month>=3)).sort((a,b)=>{
  const rank=a=>100-a.condition+(estateCritical(a)?25:0)+(pending.get(a.id)?.kind==="fire"?35:pending.has(a.id)?12:0);
  return rank(b)-rank(a)||a.id-b.id;
 });
 let jobs=[],total=0;for(let a of choices){if(jobs.length>=left)break;let options=estateOptions(a,savings),op=options.find(o=>o.cost<=available-total+1e-8);if(!op)continue;jobs.push({a,...op,before:a.condition});total+=op.cost}
 if(!jobs.length){e.status=choices.length?"Ingen aktuelle tiltak kan finansieres med disponibel ramme.":"Ingen ytterligere bygg med vedlikeholdsbehov under mandatet.";return false}
 // One charged batch avoids recalculating the entire city's budget for each repair.
 if(!unitSpend("property",total)){e.status="Tiltakene passet ikke i kommunens disponible ramme.";return false}
 for(let job of jobs){let a=job.a;a.condition=Math.max(a.condition,job.target);e.done.push(a.id);let ev=pending.get(a.id);if(ev){ev.resolved=true;ev.choice=job.label+" (delegert)";ev.cost=job.cost;state.progress.serviceCases++}
  e.history.unshift({month:state.month,asset:a.id,name:a.name,kind:job.label,before:job.before,after:a.condition,cost:job.cost});
 }
 e.history=e.history.slice(0,100);
 let rehab=jobs.filter(j=>j.label==="Rehabilitering").length;
 e.status=jobs.length+" bygg utbedret denne vurderingen ("+rehab+" rehabiliteringer). Kostnad "+kr(total)+".";
 adminLog("property","Vedlikeholdsprogram: "+jobs.length+" bygg utbedret, "+rehab+" rehabilitert",total);
 u.request=estateNeeds().request;invalidateCatchment();invalidateRegion();invalidateMaritime();return true;
}
function estatePanel(){
 let n=estateNeeds(),e=estateState(),u=state.admin.units.property;
 const row=(label,value)=>'<div class="row"><span>'+label+'</span><b>'+value+'</b></div>';
 return '<section class="panel"><h3>Vedlikeholdsprogram</h3><div class="business-stats"><div><small>Kommunale bygg</small><strong>'+n.total+'</strong></div><div><small>Under 40 %</small><strong class="bad">'+n.poor+'</strong></div><div><small>Prioriterte kritiske bygg</small><strong>'+n.critical+'</strong></div><div><small>Under 80 %</small><strong>'+n.needy+'</strong></div></div>'+row("Anslått etterslep til 80 %",kr(n.backlog))+row("Årlig forebyggende behov",kr(n.annual))+row("Anbefalt årsramme",kr(n.request))+row("Etatsramme igjen",kr(unitRemaining("property")))+row("Tiltaksramme i kommunen",kr(fiscalStatus().free))+'<p>'+esc(u.auto?e.status:"Delegasjon er avslått.")+'</p><p class="sub">Prioriterer skole, barnehage, omsorg, brann og forsyning. Flere bygg kan utbedres hver måned. Rehabilitering velges ved alvorlig slitasje hvis rammene tillater det, ellers reparasjon. Tidligere vedtak og eksternt eierskap beskyttes. Budsjettestimat er ikke en bevilgning.</p><h3>Siste gjennomførte tiltak</h3>'+(e.history.slice(0,12).map(v=>'<div class="history-item"><b>'+esc(v.name)+'</b><p class="sub">'+date({month:v.month})+' · '+esc(v.kind)+' · '+fmt(v.before)+' → '+fmt(v.after)+' % · '+kr(v.cost)+'</p></div>').join("")||'<p class="sub">Ingen tiltak registrert ennå.</p>')+'</section>';
}
function updateAdministration(){
 let a=state.admin,year=Math.floor(state.month/12);for(let u of Object.values(a.units))if(u.priority==="temporary"&&state.month>=u.boostUntil){u.priority="balanced";delete u.boostUntil;log("Midlertidig ekspansjonsmandat er avsluttet.")}if(a.year!==year){a.year=year;for(let def of ADMIN_UNITS){let u=a.units[def.id];u.request=Math.round(Math.max(def.budget,u.spent*1.22+def.budget*.25));u.spent=0}log("Etatenes nye budsjettønsker er mottatt. Vedta rammene i Administrasjon.")}
 for(const e of state.events.filter(e=>!e.resolved&&state.month-e.month>=3)){
  let id=departmentFor(e),u=a.units[id];if(!u?.auto)continue;let limit=unitRemaining(id);
  if(e.options){let options=e.options.map((v,i)=>({...v,index:i})).filter(v=>v.cost<=limit&&v.cost<=state.cash);
   if(!options.length)continue;options.sort((x,y)=>u.priority==="savings"?x.cost-y.cost:growthMandate(u)?(y.impact||0)-(x.impact||0):(y.trust-y.cost*.15)-(x.trust-x.cost*.15));
   let o=options[0];if(!unitSpend(id,o.cost))continue;state.satisfaction=clamp(state.satisfaction+o.trust,10,100);state.pop=Math.max(100,state.pop+(o.pop||0));if(o.impact)state.effects.push({name:e.title,tourism:o.impact,until:state.month+6});applyLinkedOption(e,o);if(e.kind==="protest"){let t=state.tiles.find(t=>t.road==="pedestrian");if(t)t.damage=o.cost>0?0:1}e.resolved=true;e.choice=o.label+" (delegert)";e.cost=o.cost;state.progress.serviceCases++;adminLog(id,e.title+": "+o.label,o.cost)
  }
 }
 runEstateMaintenance();
 if(state.month%6===0&&a.units.culture.auto&&growthMandate(a.units.culture)&&unitSpend("culture",.8)){state.effects.push({name:"Reiselivskampanje",tourism:.12,until:state.month+6});adminLog("culture","Gjennomført reiselivskampanje.",.8)}
 updatePartnerships();
 utilityDirector();
 railDirector();
 runTransport();
 transportRegionalStep();
 fleetExpansion();
 agencyDevelopment();educationStep();
 laborDevelopment();
 updateListings();
 manageBusinesses();
 proactiveAgencyProjects();
}
function renderAdministration(){
 let a=state.admin;a.units.property.request=estateNeeds().request;$("#main").innerHTML='<section class="panel"><h2>Administrasjon og etatsrammer</h2><p class="sub">Du vedtar årlige, disponible prosjekt- og tiltaksrammer. Ordinære tjenester ligger fortsatt i driftsbudsjettet. Enhetene bruker bare rammene når de faktisk iverksetter tiltak, og kan behandle saker som har ventet tre måneder.</p></section><div class="stack" style="margin-top:10px">'+ADMIN_UNITS.map(d=>{let u=a.units[d.id];return '<article class="card"><div class="row"><h3>'+d.name+'</h3><span class="pill '+(u.auto?"good":"warn")+'">'+(u.auto?"Delegert":"Manuell")+'</span></div><p>'+esc(DIRECTORS[d.id])+' · '+d.desc+'</p><div class="row"><span>Enhetens budsjettønske</span><b>'+kr(u.request)+'</b></div><div class="row"><span>Vedtatt årsramme</span><b>'+kr(u.budget)+'</b></div><div class="row"><span>Disponibelt</span><b>'+kr(unitRemaining(d.id))+'</b></div><div class="bar"><i style="width:'+clamp(u.budget?u.spent/u.budget*100:0,0,100)+'%"></i></div><div class="actions">'+button("Åpne direktør","dir-"+d.id)+button("Vedta ramme og mandat","u-"+d.id,"primary")+'</div></article>'}).join("")+'</div><section class="panel" style="margin-top:12px"><h2>Administrasjonens vedtak</h2>'+(a.history.map(l=>'<div class="history-item"><small>'+date({month:l.month})+' · '+ADMIN_UNITS.find(u=>u.id===l.unit)?.name+'</small><br>'+esc(l.text)+' · '+kr(l.cost)+'</div>').join("")||'<p class="sub">Enhetene vil rapportere her når de har fattet vedtak.</p>')+'</section>';
 hook(v=>{if(v.startsWith("dir-"))directorDialog(v.slice(4));else unitMandate(v.slice(2))},$("#main"));
}
const DIRECTORS={planning:"Sigrid Volden",property:"Eirik Skogheim",culture:"Mina Løberg",traffic:"Daniel Lunde",utilities:"Ingrid Åsheim",economy:"Henrik Bakke",welfare:"Amalie Nyvik"};
function districtName(x,y){return state.districts?.[sectorId(x,y)]||SECTORS.find(s=>s.id===sectorId(x,y))?.name||"Solvik"}
function autoBuildingName(x,y,type,id=null){return uniqueBuildingName(state,x,y,type,id)}
function renameDistrict(id){let sector=SECTORS.find(s=>s.id===id);if(!sector)return;form("Endre bydelsnavn",field("Bydelsnavn","name",state.districts[id]||sector.name,"text")+check("Oppdater navn på kommunale bygg og private prosjekter i området","auto",true),"Lagre bydelsnavn",f=>{let name=String(f.get("name")).trim();if(!name){toast("Skriv inn et navn.");return}state.districts[id]=name;if(f.has("auto")){for(const a of state.assets.filter(a=>sectorId(a.x,a.y)===id&&a.autoName===true)){a.name=autoBuildingName(a.x,a.y,a.type,a.id);a.generated07=true;}for(const p of state.buildingApplications.filter(p=>sectorId(p.x,p.y)===id)){let label={residential:"boligprosjekt",commercial:"næringsbygg",industry:"industribygg"}[p.type];p.name=name+" "+label+" "+p.id;let t=tile(p.x,p.y);if(t.private)t.privateName=p.name}}save();closeModal();render();toast("Bydelen og valgte bygg er omdøpt.")})}
function directorDialog(id){
 const def=ADMIN_UNITS.find(d=>d.id===id),u=state.admin.units[id];if(id==="property")u.request=estateNeeds().request;
 modal(DIRECTORS[id],'<span class="pill">Fiktiv kommunaldirektør · '+def.name+'</span><p>'+def.desc+'</p><div class="row"><span>Budsjettønske i år</span><b>'+kr(u.request)+'</b></div><div class="row"><span>Vedtatt ramme</span><b>'+kr(u.budget)+'</b></div><div class="row"><span>Brukt hittil</span><b>'+kr(u.spent)+'</b></div><div class="row"><span>Gjenstående</span><b>'+kr(unitRemaining(id))+'</b></div><div class="row"><span>Mandat</span><b>'+({balanced:"Balansert",growth:"Vekst",extreme:"Ekstrem ekspansjon",temporary:"Midlertidig ekspansjon",savings:"Sparing"}[u.priority])+'</b></div><div class="actions">'+button("Endre budsjett og mandat","edit","primary")+button("Overordnet styring","strategy08")+(id==="traffic"?button("Start utbyggingsvurdering nå","plan-bus"):id==="property"?button("Start vedlikeholdsvurdering nå","plan-estate"):id==="culture"||id==="economy"?button("Start utbyggingsvurdering nå","plan-agency"):"")+'</div>'+(id==="traffic"?transportStatus()+roadReviewPanel()+transitDirectorStatus()+transportRegionalPanel():id==="utilities"?utilityPanel():id==="property"?estatePanel():id==="culture"?'<p class="notice">Kultur vurderer bibliotek, idrettshaller, kulturhus, fritidsklubber, kino, museum, akvarium og opplevelsespark. Ledig kapasitet, befolkning, tomter og økonomi avgjør hva som kan bygges. Prosjekter vises under Eiendommer.</p>':id==="economy"?laborPanel():'')+'<h3>Virksomheter under direktøren</h3><div class="row"><span>Årsverk i virksomhetene</span><b>'+dec(state.assets.filter(a=>a.owner==="municipal"&&opDirector(a)===id).reduce((n,a)=>n+assetOps(a).staff,0))+'</b></div><div class="row"><span>Samlet årlig driftsramme</span><b>'+money(state.assets.filter(a=>a.owner==="municipal"&&opDirector(a)===id).reduce((n,a)=>n+assetOps(a).budget,0))+'</b></div>'+state.assets.filter(a=>a.owner==="municipal"&&opDirector(a)===id).map(a=>'<div class="grant-row"><div><b>'+esc(a.name)+'</b><p>'+dec(assetOps(a).staff)+' årsverk · '+money(assetOps(a).budget)+' / år</p></div>'+button("Åpne","ops-"+a.id)+'</div>').join("")+'<h3>Siste vedtak</h3>'+(state.admin.history.filter(v=>v.unit===id).slice(0,8).map(l=>'<div class="history-item"><small>'+date({month:l.month})+'</small><br>'+esc(l.text)+' · '+kr(l.cost)+'</div>').join("")||'<p class="sub">Ingen tiltak registrert ennå.</p>'));
 hook(v=>{if(transportRegionalAction(v))return;if(v==="road-priority"){roadPriorityDialog();return}if(v==="review-roads"){roadReviewStart();return}if(v==="plan-estate"){runEstateMaintenance();save();directorDialog(id);render();return}if(v==="plan-agency"){agencyDevelopment(id);if(id==="welfare")educationStep(true);if(id==="economy")laborDevelopment();save();directorDialog(id);render();return}if(v==="plan-bus"){runTransport(true);transportRegionalStep(true);save();directorDialog(id);render();return}if(v.startsWith("ops-"))opDetail(byId(+v.slice(4)));else unitMandate(id)},$("#modalBody"))
}
function unitMandate(id){let d=ADMIN_UNITS.find(a=>a.id===id),u=state.admin.units[id];form("Mandat: "+d.name,budgetSliderField11("Årlig ramme (mill. kr)","budget",u.budget,u.request)+selectField("Prioritering","priority",[["balanced","Balansert: tjenester og økonomi"],["growth","Utvikling og vekst"],["extreme","Ekstrem ekspansjon"],["temporary","Midlertidig høy ekspansjon (6 mnd.)"],["savings","Sparing og streng kostnadskontroll"]],u.priority)+check("Delegert myndighet ved frist og egne tiltak","auto",u.auto)+(id==="property"?'<p class="sub">Anbefalt årsramme: '+kr(estateNeeds().request)+'. Direktøren vurderer flere bygg per måned, prioriterer alvorlig slitasje og holder seg innenfor begge budsjettrammer.</p>':"")+(id==="planning"?'<p class="sub">Plan og bygg godkjenner ved frist. Sparemandat avslår ny arealbruk uten eksisterende regulering.</p>':"")+(id==="traffic"?check("Planlegg og bygg busstopp og bussruter automatisk","autoBus",transitPlanState().enabled)+check("Bygg lokale veier automatisk","autoRoads",infraState().roadAuto)+check("Velg øyforbindelser automatisk","autoIslands",infraState().connectionAuto)+check("Tillat kapasitetsøkning også på mine manuelle bussruter","autoFleet",!!infraState().autoFleet)+check("Tillat automatisk trikk- og togprosjekter ved høyt budsjett","autoRail",railState().auto)+check("Foreslå bomringer (krever manuelt vedtak)","autoTollPlan",transportRegionalState().tollAuto)+check("Bygg bussterminaler automatisk","autoHubs",transportRegionalState().terminalAuto)+check("Konkurranseutsett ekspressbuss automatisk","autoExpress",transportRegionalState().expressAuto)+'<p class="sub">Direktøren vurderer behov ved vedtak og hver spillmåned. Ekstrem ekspansjon tillater flere nyttige, sammenhengende gater per måned, men ikke tett veigrid. Nye gater må løse lokale behov. Kommunens frie handlingsrom og etatsrammen begrenser tiltak.</p>':""),"Vedta",f=>{delete civic09().budgetTemp[id];u.budget=+f.get("budget");u.priority=String(f.get("priority"));if(u.priority==="temporary")u.boostUntil=state.month+6;else delete u.boostUntil;u.auto=f.has("auto");if(id==="planning")state.autoApprove=u.auto;if(id==="culture"||id==="economy"||id==="welfare"){agencyDevelopment(id);if(id==="welfare")educationStep(true);if(id==="economy")laborDevelopment()}let built=false;if(id==="traffic"){transitPlanState().enabled=f.has("autoBus");infraState().roadAuto=f.has("autoRoads");infraState().connectionAuto=f.has("autoIslands");infraState().autoFleet=f.has("autoFleet");railState().auto=f.has("autoRail");transportRegionalState().tollAuto=f.has("autoTollPlan");transportRegionalState().terminalAuto=f.has("autoHubs");transportRegionalState().expressAuto=f.has("autoExpress");built=runTransport(true);built=transportRegionalStep(true)||built;fleetExpansion()}if(id==="utilities")built=utilityDirector(true);if(id==="property")built=runEstateMaintenance();save();closeModal();render();toast(built?"Mandat vedtatt. Nye tiltak gjennomført.":"Rammen og mandatet er vedtatt.")})}
function proactiveAgencyProjects(){
 if(state.month%3!==0)return;
 const types={property:["park"]};
 for(const [id,choices] of Object.entries(types)){
  let u=state.admin.units[id];if(!u.auto||!growthMandate(u)||state.satisfaction<25)continue;
  let type=choices.filter(t=>state.assets.filter(a=>a.type===t).length+municipalProjects().filter(p=>p.status==="building"&&p.asset.type===t).length<3).find(t=>buildCost(t,Math.round(TYPES[t].capacity*.65))<=unitRemaining(id));if(!type)continue;
  let d=TYPES[type],capacity=Math.max(10,Math.round(d.capacity*.65)),cost=buildCost(type,capacity);if(state.cash<cost||unitRemaining(id)<cost)continue;
  let candidates=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){let t=tile(x,y);if(!isOpen(x,y)||t.terrain==="water"||t.asset||t.road||t.zone||reservedAt(x,y)||state.buildingApplications.some(a=>a.x===x&&a.y===y&&["pending","review","approved"].includes(a.status)))continue;if([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>tile(a,b).road))candidates.push({x,y})}
  if(!candidates.length)continue;let p=candidates[Math.floor(rng()*candidates.length)];if(!unitSpend(id,cost))continue;let name=autoBuildingName(p.x,p.y,type),a={id:state.nextId++,x:p.x,y:p.y,type,name,autoName:true,capacity,owner:"municipal",condition:100,age:0,maintenance:1,quality:"normal",rate:28,occupancy:65};queuePublicAsset(a,cost,id);adminLog(id,DIRECTORS[id]+" startet bygging av "+name,cost);
 }
}
function seedIntro(){if(!state.storySeeded){state.storySeeded=true;newScenarioEvent("festival");newScenarioEvent("developer");}}

function transitStats(r){return routeStats08(r)}
