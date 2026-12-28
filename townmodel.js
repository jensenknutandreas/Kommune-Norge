"use strict";
const CONNECTION_NAMES={bridge:"Bro",tunnel:"Undersjøisk tunnel",ferry:"Bilferge"};
const DIR4=[[1,0],[-1,0],[0,1],[0,-1]];
const point=k=>({x:k%W,y:Math.floor(k/W)}), cellKey=p=>p.y*W+p.x;
function neighbors(k){const p=point(k);return DIR4.map(([dx,dy])=>({x:p.x+dx,y:p.y+dy})).filter(p=>p.x>=0&&p.y>=0&&p.x<W&&p.y<H).map(cellKey)}
function growthMandate(u){return ["growth","extreme","temporary"].includes(u.priority)}
function infraState(s=state){s.connections??=[];s.infrastructure??={roadAuto:true,connectionAuto:true,lastMonth:null,roadsBuilt:0,linksBuilt:0,busBuilt:0,status:"Ingen samferdselsvurdering ennå.",history:[]};return s.infrastructure}
function normalizeTownModel(s){
 infraState(s);railState(s);districtEffects(s);municipalProjects(s);marketState(s);laborState(s);regionalState(s);transportRegionalState(s);educationState(s);migrateCivic07(s);s.utility??={grid:Math.max(2,s.progress.base.pop/1000),waterBackup:s.assets.some(a=>a.type==="water")?0:Math.max(12,s.progress.base.pop/85),sewerBackup:s.assets.some(a=>a.type==="water")?0:Math.max(12,s.progress.base.pop/85),lastMonth:null,status:"Ingen kapasitetsvurdering ennå."};
 s.context??={recent:{},assets:{},parking:0,routeCount:0,lastNature:null};s.partnerships??=[];for(let e of s.events||[])if(e.kind==="tourismDeal"&&e.resolved&&String(e.choice).includes("Opprett et destinasjonsselskap"))createPartnership(s,e,e.cost);return s;
}
function connectionAt(x,y){return (state.connections||[]).find(c=>c.id===tile(x,y)?.connection||c.a.x===x&&c.a.y===y||c.b.x===x&&c.b.y===y)}
function landPassable(k,allowZone=false){const p=point(k),t=state.tiles[k];return isOpen(p.x,p.y)&&t.terrain!=="water"&&campusAllows(p.x,p.y,"road")&&(t.road&&t.road!=="pedestrian"||!t.road&&!t.asset&&(!t.zone||allowZone&&t.level===0)&&!reservedAt(p.x,p.y)&&!state.buildingApplications.some(a=>a.x===p.x&&a.y===p.y&&["pending","review","approved"].includes(a.status)))}
function waterPassable(k){let p=point(k),t=state.tiles[k];return isOpen(p.x,p.y)&&t.terrain==="water"&&!t.road&&!t.connection}
function landRegions(){
 let ids=new Int16Array(W*H).fill(-1),regions=[];
 for(let k=0;k<W*H;k++){
  let p=point(k);if(ids[k]>=0||!isOpen(p.x,p.y)||state.tiles[k].terrain==="water")continue;
  const id=regions.length,q=[k],r={id,cells:q,homes:0,planned:0,activity:0,roads:[],coast:[],district:""};ids[k]=id;
  for(let i=0;i<q.length;i++){
   const x=q[i],t=state.tiles[x],pt=point(x);
   if(t.zone==="residential"){r.homes+=t.level||0;if(!t.level)r.planned+=1}
   if(t.zone&&t.zone!=="residential"){r.activity+=(t.level||0)*2;if(!t.level)r.planned+=.5}
   if(t.asset){const a=byId(t.asset);if(a&&a.x===pt.x&&a.y===pt.y)r.activity+=a?Math.max(2,Math.min(30,a.capacity/25)):2}
   if(t.road&&t.road!=="pedestrian")r.roads.push(x);
   if(neighbors(x).some(y=>state.tiles[y].terrain==="water")&&landPassable(x))r.coast.push(x);
   for(let y of neighbors(x))if(ids[y]<0&&state.tiles[y].terrain!=="water"){let pos=point(y);if(isOpen(pos.x,pos.y)){ids[y]=id;q.push(y)}}
  }
  let d=q.find(k=>state.tiles[k].asset)||r.roads[0]||q[Math.floor(q.length/2)];let pt=point(d);r.district=districtName(pt.x,pt.y);regions.push(r);
 }
 const total=Math.max(1,regions.reduce((n,r)=>n+r.homes,0));
 for(const r of regions){r.population=Math.round(state.pop*r.homes/total);r.need=r.population+r.activity*28+r.planned*45}
 const main=regions.sort((a,b)=>(b.homes*5+b.roads.length+b.activity)-(a.homes*5+a.roads.length+a.activity))[0];
 return {ids,regions,main};
}
function mainNetwork(main){
 if(!main||!main.roads.length)return new Set();
 const start=main.roads.reduce((best,k)=>neighbors(k).filter(j=>state.tiles[j].road).length>neighbors(best).filter(j=>state.tiles[j].road).length?k:best,main.roads[0]);
 const q=[start],seen=new Set(q);for(let i=0;i<q.length;i++)for(const k of neighbors(q[i]))if(!seen.has(k)){const p=point(k);if(roadUsable(p.x,p.y)){seen.add(k);q.push(k)}}return seen;
}
function accessTree(sources,regionIds,id,limit=15,allowed=null){
 const q=[],prev=new Map(),distance=new Map();
 for(const k of sources)if(regionIds[k]===id&&landPassable(k)){q.push(k);prev.set(k,-1);distance.set(k,0)}
 for(let i=0;i<q.length;i++){const k=q[i],d=distance.get(k);if(d>=limit)continue;for(let n of neighbors(k))if(regionIds[n]===id&&!prev.has(n)&&landPassable(n)&&(!allowed||allowed(n))){prev.set(n,k);distance.set(n,d+1);q.push(n)}}
 return {distance,path(k){if(!prev.has(k))return null;const a=[];for(let n=k;n!==-1;n=prev.get(n))a.push(n);return a}};
}
function waterBetween(a,b,max=32){
 const q=[],prev=new Map(),dist=new Map();
 for(let k of neighbors(a))if(waterPassable(k)){q.push(k);prev.set(k,-1);dist.set(k,1)}
 for(let i=0;i<q.length;i++){let k=q[i];if(neighbors(k).includes(b)){let p=[];for(let n=k;n!==-1;n=prev.get(n))p.push(n);return p.reverse()}if(dist.get(k)>=max)continue;for(let n of neighbors(k))if(waterPassable(n)&&!prev.has(n)){prev.set(n,k);dist.set(n,dist.get(k)+1);q.push(n)}}
 return null;
}
function connectionQuote(type,water,roads=[]){
 const n=water.length,base=type==="bridge"?12+n*7:type==="tunnel"?35+n*10:6+n*.45;
 return Math.round((base+roads.filter(k=>!state.tiles[k].road).length*.85)*100)/100;
}
function connectionStats(c){
 if(!c.active)return {passengers:0,revenue:0,cost:0,net:0};
 const endpoint=c.b,local=localCatchment(endpoint.x,endpoint.y,7),activity=state.assets.filter(a=>Math.abs(a.x-endpoint.x)+Math.abs(a.y-endpoint.y)<=7).reduce((n,a)=>n+Math.min(a.capacity,350),0);
 const demand=Math.max(0,local.population*.62+activity*.35),fare=c.fare||0;
 const passengers=Math.round(Math.min(c.type==="ferry"?(c.frequency||2)*30*30*14:200000,demand*Math.exp(-fare/145)));
 const revenue=passengers*fare/1e6,cost=c.type==="ferry"?.10+(c.frequency||2)*.045+c.water.length*.006:.035+c.water.length*(c.type==="tunnel"?.017:.009);
 return {passengers,revenue,cost,net:revenue-cost};
}
function connectionForecast(type,plan){
 return connectionStats({type,a:point(plan.a),b:point(plan.b),water:plan.water.map(point),active:true,frequency:2,fare:type==="ferry"?35:0});
}
function affordableTransport(cost){const f=fiscalStatus();return Math.min(unitRemaining("traffic"),f.free)>=cost-.00001}
function waterLength(plan){return plan.water.length}
function buildConnection(type,plan,automatic=false,name=null){
 const roads=[...new Set([plan.a,plan.b,...(plan.roads||[])])];
 if(!plan.water.length||!roads.every(k=>landPassable(k))||!plan.water.every(waterPassable))return false;
 if(!neighbors(plan.a).includes(plan.water[0])||!neighbors(plan.b).includes(plan.water.at(-1))||!plan.water.every((k,i)=>i===0||neighbors(plan.water[i-1]).includes(k)))return false;
 const cost=connectionQuote(type,plan.water,roads);
 if(automatic?!unitSpend("traffic",cost):!spend(cost))return false;
 const forest=roads.filter(k=>state.tiles[k].terrain==="forest"&&!state.tiles[k].road).length;
 const id=state.nextId++,a=point(plan.a),b=point(plan.b),c={id,type,name:name||CONNECTION_NAMES[type]+" · "+districtName(a.x,a.y)+" – "+districtName(b.x,b.y),a,b,water:plan.water.map(point),cost,active:false,building:true,due:state.month+(type==="ferry"?2:type==="bridge"?Math.max(5,waterLength(plan)*2):Math.max(9,waterLength(plan)*3)),fare:type==="ferry"?35:0,frequency:2,managed:automatic,month:state.month};
 for(let k of roads)if(!state.tiles[k].road){let t=state.tiles[k];t.road="municipal";t.terrain="grass";t.zone=null;t.level=0;t.private=false;t.roadBuilt=state.month;t.roadOrigin="connection"}
 for(let k of plan.water){let t=state.tiles[k];t.road=type;t.connection=id}
 state.connections.push(c);recordInfrastructure("connection",c.name,cost,roads.filter(k=>state.tiles[k].roadBuilt===state.month).length,forest,b);
 if(automatic)adminLog("traffic",c.name+" under bygging, åpner "+date({month:c.due}),cost);else log(c.name+" under bygging.");
 return c;
}
function findIslandPlan(){
 const model=landRegions(),net=mainNetwork(model.main),free=Math.min(unitRemaining("traffic"),fiscalStatus().free);
 if(!net.size)return {reason:"Ingen sammenhengende hovedvei å koble øyene til."};
 let starts=[];
 for(let r of model.regions){
  let roots=r.roads.filter(k=>net.has(k));if(!roots.length)continue;
  let tree=accessTree(roots,model.ids,r.id,14);
  for(let k of r.coast)if(tree.distance.has(k))starts.push({k,path:tree.path(k),d:tree.distance.get(k)});
 }
 if(!starts.length)return {reason:"Fant ingen ledige landingssteder nær hovedveinettet."};
 const targets=model.regions.filter(r=>r.id!==model.main.id&&!r.roads.some(k=>net.has(k))&&r.need>=120&&r.coast.length&&!state.connections.some(c=>c.building&&(model.ids[cellKey(c.a)]===r.id||model.ids[cellKey(c.b)]===r.id))).sort((a,b)=>b.need-a.need);
 if(!targets.length)return {reason:"Ingen øyer med tilstrekkelig udekket bolig- eller aktivitetsbehov."};
 let best=null;
 for(const target of targets){
  // Connect the landing to local roads or a vacant site beside actual/planned development.
  let roots=target.roads.filter(landPassable);
  if(!roots.length)roots=target.cells.filter(k=>landPassable(k)&&neighbors(k).some(j=>{let t=state.tiles[j];return t.asset||t.zone}));
  if(!roots.length)continue;
  let access=accessTree(roots,model.ids,target.id,16);
  const ends=target.coast.filter(k=>access.distance.has(k)).sort((a,b)=>access.distance.get(a)-access.distance.get(b));
  if(!ends.length)continue;
  // Evaluate nearest pairs, not arbitrary remote shore cells.
  const pairs=[];
  for(const a of starts)for(const b of ends){let x=point(a.k),y=point(b),d=Math.abs(x.x-y.x)+Math.abs(x.y-y.y);if(d<=29)pairs.push({a,b,estimate:d+a.d*.3+access.distance.get(b)*.3})}
  pairs.sort((a,b)=>a.estimate-b.estimate);
  for(const pair of pairs.slice(0,36)){
   const water=waterBetween(pair.a.k,pair.b,28);if(!water)continue;
   const roads=[...new Set([...pair.a.path,...access.path(pair.b)])];let plan={a:pair.a.k,b:pair.b,water,roads};
   const options=["ferry","bridge","tunnel"].map(type=>({type,cost:connectionQuote(type,water,roads)}));
   // High-traffic islands favor permanent links; long fjords and low-demand islands favor ferries.
   const pref=target.need>=4500&&water.length<=13?"bridge":target.need>=6000&&water.length>13?"tunnel":"ferry";
   for(let op of options){
    if(op.type==="bridge"&&water.length>18)continue;
    if(op.type==="tunnel"&&target.need<4500)continue;
    if(op.cost>free+.00001)continue;
    const score=target.need/(1+op.cost*.026)*(op.type===pref?2.9:1)*(op.type==="ferry"&&target.need>4500?.65:1);
    if(!best||score>best.score)best={...plan,...op,score,need:target.need,pop:target.population,region:target.district};
   }
  }
 }
 return best||{reason:"Øybehov oppdaget, men ingen forbindelse passer terrenget og de disponible rammene."};
}
// Plan whole streets, not maximum numbers of road squares. Local demand is
// evaluated independently for each district, and tightly spaced parallel roads
// are forbidden even under an expansion mandate.
function streetPlanningContext(growth,extreme){
 const open=new Set(state.progress.unlocked),existing=new Set(),adjacent=new Set(),vacant=new Set(),districts=new Map();
 const blocked=new Set(state.buildingApplications.filter(a=>["pending","review","approved"].includes(a.status)).map(cellKey));
 for(let k=0;k<W*H;k++){
  let p=point(k),t=state.tiles[k],id=sectorId(p.x,p.y);if(!open.has(id)||t.terrain==="water")continue;
  let d=districts.get(id);if(!d)districts.set(id,d={land:0,roads:0,developed:0,frontage:0});d.land++;
  if(roadUsable(p.x,p.y)){existing.add(k);d.roads++;for(let n of neighbors(k))adjacent.add(n)}
  else {if(t.zone||t.asset)d.developed+=t.asset?2:1;if(!t.road&&!t.asset&&!t.level&&!t.private&&(!t.zone||growth)&&!blocked.has(k)&&!campusAt(p.x,p.y)&&!reservedAt(p.x,p.y))vacant.add(k);}
 }
 for(let k of adjacent)if(vacant.has(k)){let p=point(k);districts.get(sectorId(p.x,p.y)).frontage++}
 for(let d of districts.values()){
  // Build extra serviced plots only as the local supply is taken into use.
  d.target=Math.min(Math.max(4,Math.floor(d.land*.19)),(extreme?14:growth?9:5)+Math.min(22,Math.floor(d.developed*.24)));
  d.deficit=Math.max(0,d.target-d.frontage);
 }
 return {existing,adjacent,vacant,districts};
}
function offsetCell(k,dx,dy){const p=point(k),x=p.x+dx,y=p.y+dy;return x>=0&&x<W&&y>=0&&y<H?y*W+x:-1}
function closeParallelRoad(k,dx,dy,roads){
 // A two-cell separation creates single-square islands between streets.
 // Retain at least two buildable rows between parallel road alignments.
 for(let side of [-1,1]){
  let edge=offsetCell(k,-dy*side,dx*side);
  if(roads.has(edge))return true;
  let parallel=offsetCell(k,-dy*side*2,dx*side*2);
  if(parallel>=0&&roads.has(parallel)&&(roads.has(offsetCell(parallel,dx,dy))||roads.has(offsetCell(parallel,-dx,-dy))))return true;
 }
 return false;
}
function roadCandidate(growth,extreme=false){
 const {existing,adjacent,vacant,districts}=streetPlanningContext(growth,extreme);
 if(!existing.size)return null;
 let best=null;
 for(const root of existing){
  for(const [dx,dy] of DIR4){
   let path=[];
   for(let i=1;i<=8;i++){
    const k=offsetCell(root,dx*i,dy*i);if(k<0||!vacant.has(k)||closeParallelRoad(k,dx,dy,existing))break;
    path.push(k);
    const ahead=offsetCell(k,dx,dy),joined=existing.has(ahead),end=joined||!vacant.has(ahead);
    if(path.length<3&&!joined&&!end)continue;
    const pset=new Set(path),front=new Set(),served=new Set(),byDistrict=new Map();
    for(let c of path){
     let p=point(c),id=sectorId(p.x,p.y);byDistrict.set(id,(byDistrict.get(id)||0)+1);
     for(let n of neighbors(c)){if(pset.has(n)||adjacent.has(n))continue;
      let t=state.tiles[n];if(vacant.has(n))front.add(n);if(t.asset||t.zone&&!t.road)served.add(n)}
    }
    if(path.some(k=>state.tiles[k].zone)&&[...served].filter(k=>state.tiles[k].zone&&!state.tiles[k].level).length<3)continue;
    const need=[...served].reduce((sum,j)=>sum+(state.tiles[j].asset?7:3+(state.tiles[j].level||0)*2),0);
    // Hard district density limit for speculative roads. A genuine access problem
    // may justify a street even in a built-up area, but not a second parallel row.
    if([...byDistrict].some(([id,n])=>{let d=districts.get(id);return (d.roads+n)/Math.max(1,d.land)>(need>0?.34:.24)}))break;
    let newFront=front.size,benefit=0,usedDistricts=new Map();
    for(let n of front){let p=point(n),id=sectorId(p.x,p.y);usedDistricts.set(id,(usedDistricts.get(id)||0)+1)}
    for(let [id,n] of usedDistricts){let d=districts.get(id);benefit+=Math.min(n,d.deficit)*(1+d.deficit/Math.max(1,d.target)*.55)}
    // No infill for the sake of it. A new street must unlock useful parcels,
    // or solve a real missing access problem. Longer streets win over stubs.
    if(need===0&&(path.length<3||benefit<3||newFront<path.length*1.15))continue;
    let forest=path.filter(k=>state.tiles[k].terrain==="forest").length;
    let developedScore=need*3.1+benefit*1.65+(joined&&need>0?2:0);
    let score=developedScore/Math.pow(path.length,.60)+path.length*.13-forest*.12;
    const priority=infraState().roadPriorityDistrict;if(priority&&priority!=="auto"&&(byDistrict.has(priority)||usedDistricts.has(priority)))score*=2.5;
    if(score>2.5&&(!best||score>best.score))best={path:[...path],score,newFront,need,cost:path.length*.85};
    if(joined)break;
   }
  }
 }
 return best;
}
function recordInfrastructure(kind,name,cost,tiles,forest=0,p=null){
 const s=infraState();s.history.unshift({month:state.month,kind,name,cost,tiles});s.history=s.history.slice(0,100);state.context.recent.transport=state.month;
 if(forest>=2&&p&&(state.context.lastNature===null||state.month-state.context.lastNature>=4)&&!state.events.some(e=>e.kind==="natureRoad"&&!e.resolved)){
  state.context.lastNature=state.month;
  state.events.unshift({id:state.nextId++,kind:"natureRoad",title:"Naboer protesterer mot veiutbygging i "+districtName(p.x,p.y),text:"Det nye tiltaket «"+name+"» har berørt "+forest+" skogsruter. Turlag og innbyggere ber kommunen beskytte gjenværende natur og sikre turforbindelser.",month:state.month,resolved:false,options:[{label:"Bevilg midler til turforbindelser og naturtiltak",cost:2.5,trust:3,impact:.03},{label:"Dialog og plan for mindre naturinngrep",cost:.6,trust:1,impact:0},{label:"Behold utbyggingen uten avbøtende tiltak",cost:0,trust:-4,impact:-.04}]});
 }
}
function runTransport(force=false){
 const u=state.admin.units.traffic,t=infraState(),grow=growthMandate(u),ext=["extreme","temporary"].includes(u.priority);
 if(t.lastMonth!==state.month){t.lastMonth=state.month;t.roadsBuilt=0;t.linksBuilt=0;t.busBuilt=0;t.assessed=false}
 if(!u.auto){t.status="Ingen delegasjon. Gi direktøren myndighet.";return false}
 if(u.priority==="savings"){t.status="Sparemandat: ingen nye investeringer.";return false}
 if(t.assessed&&!force)return false;t.assessed=true;
 let notes=[],built=false;
 let available=Math.min(unitRemaining("traffic"),fiscalStatus().free);
 if(available<.85){t.status=unitRemaining("traffic")<.85?"Etatsrammen er brukt opp.":"Etaten har ramme, men kommunens samlede disponible midler er for lave.";return false}
 if(t.connectionAuto&&t.linksBuilt<(ext?2:1)){
  const p=findIslandPlan();
  if(p.type){const c=buildConnection(p.type,p,true);if(c){t.linksBuilt++;built=true;notes.push(CONNECTION_NAMES[p.type]+" til "+p.region+" ("+fmt(p.pop)+" beregnede beboere)")}}
  else notes.push(p.reason);
 }
 if(t.roadAuto){
  let max=ext?5:grow?3:1,roadTiles=0,attempts=0;
  while(t.roadsBuilt<max&&attempts++<max){
   const p=roadCandidate(grow,ext);if(!p||!affordableTransport(p.cost))break;
   let forest=p.path.filter(k=>state.tiles[k].terrain==="forest").length,first=point(p.path[0]);
   if(!unitSpend("traffic",p.cost))break;
   for(let k of p.path){let a=state.tiles[k];a.road="municipal";a.terrain="grass";a.zone=null;a.level=0;a.private=false;a.roadBuilt=state.month;a.roadOrigin="director"}
   t.roadsBuilt++;roadTiles+=p.path.length;built=true;const name="Ny lokalvei i "+districtName(first.x,first.y);
   recordInfrastructure("road",name,p.cost,p.path.length,forest,first);adminLog("traffic",name+" ("+p.path.length+" veiruter, "+p.newFront+" nye tomter langs vei)",p.cost);
  }
  if(roadTiles)notes.unshift(roadTiles+" nye veiruter i sammenhengende gater");else notes.push("Veinettet er vurdert: nok ledige tomter, eller ingen forsvarlig ny gate med tilstrekkelig avstand til eksisterende veier.");
 }
 if(transitPlanState().enabled){
  let max=ext?5:grow?3:2,lines=0;
  while(t.busBuilt<max){if(!planDelegatedTransit(true))break;t.busBuilt++;lines++;built=true}
  if(lines)notes.unshift(lines+" nye bussruter");else notes.push(transitPlanState().status);
 }
 t.status=(built?"Tiltak gjennomført: ":"Vurdering: ")+(notes.filter(Boolean).join(" · ")||"Ingen nye tiltak med dokumentert behov.");
 return built;
}
function transportStatus(){
 const f=fiscalStatus(),t=infraState(),u=state.admin.units.traffic;
 return '<section class="panel"><h3>Samferdselens handlingsrom</h3><div class="row"><span>Etatsramme gjenstår</span><b>'+kr(unitRemaining("traffic"))+'</b></div><div class="row"><span>Kommunens frie handlingsrom</span><b>'+kr(f.free)+'</b></div><div class="row"><span>Kan faktisk investere nå</span><b>'+kr(Math.min(unitRemaining("traffic"),f.free))+'</b></div><p>'+esc(!u.auto?"Delegasjon er avslått.":t.status)+'</p><p class="sub">Nye veier: '+t.roadsBuilt+' prosjekter denne måneden · nye bussruter: '+t.busBuilt+' · øyforbindelser: '+t.linksBuilt+'.</p><p class="sub">Nye gater skal gi reell adkomst og bevare minst to tomter mellom parallelle veier.</p></section>';
}
let connectionDraft=null;
function connectionPick(x,y){
 const k=y*W+x;
 if(!landPassable(k)||!neighbors(k).some(waterPassable)){toast("Velg en ledig kysttomt eller vei ved åpent vann.");return}
 if(connectionDraft===null){connectionDraft=k;selected={x,y};toast("Velg kysten på den andre siden.");render();return}
 let a=connectionDraft;connectionDraft=null;if(a===k){toast("Velg to forskjellige kystpunkter.");return}
 const path=waterBetween(a,k);if(!path){toast("Ingen sammenhengende åpen sjø mellom punktene.");return}
 let plan={a,b:k,water:path,roads:[a,k]},name=CONNECTION_NAMES[tool]+" · "+districtName(point(a).x,point(a).y)+" – "+districtName(x,y),type=tool;
 form("Bygg "+CONNECTION_NAMES[type].toLowerCase(),field("Navn","name",name,"text")+'<div class="notice">'+path.length+' sjøruter · '+kr(connectionQuote(type,path,[a,k]))+'. Endepunktene blir veier. Bygg lokalveier videre selv eller deleger.</div>',"Bygg forbindelse",f=>{rememberMap();if(!buildConnection(type,plan,false,String(f.get("name")))){undoSnapshot=null;toast("Forbindelsen kunne ikke bygges. Sjekk budsjett og kart.");return}save();closeModal();setTool("inspect");toast("Forbindelsen er under bygging.")});
}
function connectionDialog(c){
 const s=connectionStats(c);
 modal(c.name,'<div class="row"><span class="pill">'+CONNECTION_NAMES[c.type]+'</span><span>'+(c.building?"Åpner "+date({month:c.due}):"I drift")+' · '+c.water.length+' sjøruter</span></div><div class="row"><span>Investering</span><b>'+kr(c.cost)+'</b></div><div class="row"><span>Beregnede passeringer/mnd.</span><b>'+fmt(s.passengers)+'</b></div><div class="row"><span>Inntekt/mnd.</span><b>'+money(s.revenue)+'</b></div><div class="row"><span>Drift/mnd.</span><b>'+money(s.cost)+'</b></div><div class="row"><span>Takst</span><b>'+c.fare+' kr</b></div><div class="actions">'+button("Endre takst og navn","edit","primary")+button("Vis kart","locate")+button("Fjern","remove","danger")+'</div>');
 hook(v=>{if(v==="edit")form("Drift: "+c.name,field("Navn","name",c.name,"text")+field(c.type==="ferry"?"Fergetakst (kr)":"Passeringstakst (kr)","fare",c.fare,"number",0,300)+(c.type==="ferry"?field("Avganger per time","frequency",c.frequency,"number",1,8):""),"Lagre",f=>{c.name=String(f.get("name"));c.fare=+f.get("fare");if(c.type==="ferry")c.frequency=+f.get("frequency");save();closeModal();render()});else if(v==="locate"){selected=c.a;tab="map";tool="inspect";pan={x:(W/2-c.a.x-.5)*matrix.cell,y:(H/2-c.a.y-.5)*matrix.cell};closeModal();render()}else if(confirm("Fjerne forbindelsen? Bussruter over den blir ubrukelige.")){for(let p of c.water){let t=tile(p.x,p.y);if(t.connection===c.id){delete t.connection;t.road=null}}state.connections=state.connections.filter(a=>a.id!==c.id);save();closeModal();render()}},$("#modalBody"));
}
function connectionList(){return '<section class="panel"><div class="row"><h3>Øyforbindelser</h3>'+button("Bygg ny","crossing","primary")+'</div>'+(state.connections.map(c=>'<div class="grant-row"><div><b>'+esc(c.name)+'</b><p>'+CONNECTION_NAMES[c.type]+' · '+(c.building?"Åpner "+date({month:c.due}):fmt(connectionStats(c).passengers)+" passeringer/mnd.")+'</p></div>'+button("Drift","cross-"+c.id)+'</div>').join("")||'<p class="sub">Ingen broer, tunneler eller ferger ennå.</p>')+'</section>'}
function drawConnections(c,rect,circle,cell){
 for(let link of state.connections){
  let path=[link.a,...link.water,link.b];c.save();c.beginPath();path.forEach((p,i)=>i?c.lineTo(p.x+.5,p.y+.5):c.moveTo(p.x+.5,p.y+.5));
  c.strokeStyle=link.type==="bridge"?"#e3dfc9":link.type==="tunnel"?"#334f63":"#edf3fa";c.lineWidth=link.type==="bridge"?.13:.12;
  if(link.building){c.strokeStyle="#e6b04b";c.setLineDash([.22,.15])}else if(link.type==="ferry")c.setLineDash([.36,.24]);if(!link.building&&link.type==="tunnel")c.setLineDash([.15,.10]);c.stroke();c.setLineDash([]);
  for(let p of [link.a,link.b]){circle(p.x+.5,p.y+.5,.24,link.type==="ferry"?"#175d83":"#4a5e64");if(cell>=15){c.fillStyle="white";c.font="bold .22px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText(link.type==="ferry"?"F":link.type==="tunnel"?"T":"B",p.x+.5,p.y+.5)}}
  c.restore();
 }
}
// A household's location and service catchment are inferred from built residential zones.
let catchmentState=null,catchmentMonth=-1,catchmentTotal=0;
function invalidateCatchment(){catchmentState=null;resetCache08()}
function localCatchment(x,y,r=7){
 if(catchmentState!==state||catchmentMonth!==state.month){catchmentState=state;catchmentMonth=state.month;catchmentTotal=state.tiles.reduce((n,t,k)=>n+(t.zone==="residential"&&t.level>0?t.level*regionWeight(sectorId(k%W,Math.floor(k/W))):0),0)+state.assets.reduce((n,a)=>n+housingLevel(a)*regionWeight(sectorId(a.x,a.y)),0)}
 let total=catchmentTotal,near=0,weighted=0,roads=0;
 for(let py=Math.max(0,y-r);py<=Math.min(H-1,y+r);py++)for(let px=Math.max(0,x-r);px<=Math.min(W-1,x+r);px++){let t=tile(px,py),d=Math.abs(px-x)+Math.abs(py-y);if(t.zone==="residential"&&t.level>0&&d<=r){let w=t.level*regionWeight(sectorId(px,py));near+=w;weighted+=w*(1-d/(r+2))}}
 for(let a of state.assets){if(!["housing","studenthousing"].includes(a.type))continue;let d=Math.abs(a.x-x)+Math.abs(a.y-y);if(d<=r){let w=housingLevel(a)*regionWeight(sectorId(a.x,a.y));near+=w;weighted+=w*(1-d/(r+2))}}
 for(let yy=Math.max(0,y-2);yy<=Math.min(H-1,y+2);yy++)for(let xx=Math.max(0,x-2);xx<=Math.min(W-1,x+2);xx++)if(roadUsable(xx,yy))roads++;
 return {population:Math.round(state.pop*near/Math.max(1,total)),share:weighted/Math.max(1,total),access:roads>0?1:.38};
}
function businessLocation(a){
 const c=localCatchment(a.x,a.y,8);let competition=state.assets.filter(b=>b.id!==a.id&&b.type===a.type&&b.business?.open!==false&&Math.abs(b.x-a.x)+Math.abs(b.y-a.y)<=12).length;
 const linked=railState().lines.some(l=>l.status==="open"&&l.active&&railStats(l).valid&&l.stations.some(s=>Math.abs(s.x-a.x)+Math.abs(s.y-a.y)<=3))||state.stops.some(s=>Math.abs(s.x-a.x)+Math.abs(s.y-a.y)<=3&&state.routes.some(r=>r.active&&!r.interrupted&&state.month>=(r.openMonth||0)&&r.stops.includes(s.id)&&r.path.every(p=>roadUsable(p.x,p.y))));
 let nearby=state.assets.filter(b=>b.id!==a.id&&BUSINESS[b.type]&&businessConfig(b).open&&Math.abs(b.x-a.x)+Math.abs(b.y-a.y)<=9),lodging=["hotel","camping","marina"],attractions=["amusement","aquarium","museum","cinema","conference"];
 let portBoost=state.assets.filter(b=>["cruise","airport"].includes(b.type)&&b.regional?.open!==false&&Math.abs(b.x-a.x)+Math.abs(b.y-a.y)<=9).length*.20;let cluster=clamp(portBoost+nearby.reduce((n,b)=>n+(lodging.includes(a.type)&&attractions.includes(b.type)?Math.min(.30,.08+b.capacity*.00012):attractions.includes(a.type)&&lodging.includes(b.type)?.10:["restaurant","shopping","market"].includes(a.type)&&[...lodging,...attractions].includes(b.type)?.07:0),0),0,.55);
 let factor=clamp(.10+c.share*4.5,.12,1.7)*c.access*(linked?1.15:1)/Math.sqrt(1+competition*.6);
 return {...c,competition,linked,factor,cluster,tourFactor:c.access*(linked?1.12:1)*(1+cluster)/Math.sqrt(1+competition*.7)};
}
const SERVICE_TYPES={school:[.075,1,"Elever"],secondary:[.035,1,"Elever"],upper:[.038,1,"Elever"],kind:[.046,1,"Barn"],care:[.0085,1,"Beboere"],club:[.042,10,"Besøk/mnd."],sports:[.085,12,"Besøk/mnd."],culture:[.036,8,"Besøk/mnd."],library:[.14,14,"Besøk/mnd."],park:[.11,20,"Besøk/mnd."],townhall:[.018,15,"Henvendelser/mnd."]};
function serviceUse(a){
 if(BUSINESS[a.type]){let p=venueForecast(a);return {label:"Besøk/salg per måned",used:p.visits,cap:p.capacity,unmet:0,local:businessLocation(a).population,kind:"flow"}}
 if(a.type==="parking"){return {label:"Gjennomsnittlig opptatte plasser",used:Math.round(a.capacity*parkingOccupancy08(a.x,a.y,a.rate,a.capacity,a.occupancy)),cap:a.capacity,unmet:0,kind:"capacity"}}
 if(["water","sewer","energy"].includes(a.type)){let s=utilityStatus(),key=a.type==="energy"?"energy":a.type;let q=s[key],own=a.capacity*opQuality(a)/100;return {label:"Beregnet belastning",used:Math.min(own,q.need*own/Math.max(1,q.supply)),cap:own,unmet:Math.max(0,q.need-q.supply),kind:"utility"}}
 if(["terminal","busstation"].includes(a.type)){let routes=state.routes.filter(r=>r.active&&r.path.some(p=>Math.abs(p.x-a.x)+Math.abs(p.y-a.y)<=2));let used=routes.reduce((n,r)=>n+r.frequency*14,0);return {label:"Avganger per dag i nærområdet",used:Math.min(a.capacity,used),cap:a.capacity,unmet:Math.max(0,used-a.capacity),kind:"capacity"}}
 if(a.type==="fire"){return {label:"Ansatte (årsverk)",used:assetOps(a).staff,cap:Math.max(a.capacity,assetOps(a).staff),unmet:0,kind:"capacity"}}
 const p=SERVICE_TYPES[a.type];if(!p)return null;
 let dist=allocation08(a.type);if(dist){let i=dist.group.findIndex(b=>b.id===a.id);return {label:p[2],used:dist.used[i]||0,cap:a.capacity*p[1],effective:dist.cap[i],unmet:dist.unmet,kind:p[1]===1?"capacity":"flow",local:localCatchment(a.x,a.y,8).population}}
 const group=state.assets.filter(b=>b.type===a.type),totalDemand=Math.round(state.pop*p[0]),cap=group.map(b=>Math.max(0,Math.floor(b.capacity*p[1]*clamp(opQuality(b)/85,.20,1)))),weights=group.map(b=>Math.max(.01,localCatchment(b.x,b.y,8).share+.035)*(opQuality(b)/100));
 let assigned=cap.map(()=>0),remaining=totalDemand;
 for(let pass=0;pass<group.length+2&&remaining>0;pass++){
  let active=group.map((b,i)=>i).filter(i=>assigned[i]<cap[i]);if(!active.length)break;let sum=active.reduce((n,i)=>n+weights[i],0),round=remaining;
  for(let i of active){let n=Math.min(cap[i]-assigned[i],remaining,Math.max(1,Math.floor(round*weights[i]/sum)));assigned[i]+=n;remaining-=n;if(!remaining)break}
 }
 let i=group.findIndex(b=>b.id===a.id);
 return {label:p[2],used:assigned[i]||0,cap:a.capacity*p[1],effective:cap[i],unmet:remaining,kind:p[1]===1?"capacity":"flow",local:localCatchment(a.x,a.y,8).population};
}
function utilizationHtml(a){
 let u=serviceUse(a);if(!u)return "";let f=n=>u.kind==="utility"?dec(n):fmt(n),pct=u.cap>0?Math.min(100,Math.round(u.used/u.cap*100)):0;
 return '<div class="line"></div><h3>Bruk og kapasitet</h3><div class="row"><span>'+u.label+'</span><b>'+f(u.used)+' / '+f(u.cap)+'</b></div><div class="bar"><i style="width:'+pct+'%;background:'+(pct>=95?"#d09a50":"#087c66")+'"></i></div><div class="row"><span>Kapasitetsutnyttelse</span><b>'+pct+' %</b></div>'+(u.effective!==undefined&&u.effective<u.cap?'<div class="row"><span>Tilgjengelig med dagens drift</span><b>'+f(u.effective)+'</b></div>':'')+(u.local!==undefined?'<div class="row"><span>Beregnet nærområde</span><b>'+fmt(u.local)+' innbyggere</b></div>':'')+(u.unmet>0?'<p class="notice">Beregnet udekket behov i kommunen: '+f(u.unmet)+' '+(u.kind==="utility"?"kapasitetsenheter":a.type==="school"||a.type==="upper"||a.type==="secondary"?"elever":u.kind==="flow"?"besøk/mnd.":"plasser")+'.</p>':'')+'<p class="sub">Simulert bruk ut fra befolkning, beliggenhet, kapasitet og tjenestekvalitet.</p>';
}
function utilityStatus(){
 let u=state.utility||{grid:Math.max(2,state.progress.base.pop/1000),waterBackup:0,sewerBackup:0};
 let commercial=0,industry=0;for(let t of state.tiles){if(t.zone==="commercial")commercial+=t.level||0;if(t.zone==="industry")industry+=t.level||0}
 const extraCampus=state.assets.filter(a=>a.type==="university").reduce((n,a)=>n+studyEnrollment(a),0);const waterNeed=state.pop/100+commercial*.10+industry*.30+extraCampus*.004,sewerNeed=waterNeed*.90,energyNeed=(state.pop/1400+commercial*.018+industry*.070+extraCampus*.0006)*(tech08("energy")?.92:1);
 const effective=type=>state.assets.filter(a=>a.type===type&&(a.owner==="municipal"||type==="energy"&&a.owner==="private"&&!a.bankrupt)).reduce((n,a)=>n+a.capacity*opQuality(a)/100,0);
 const boosts=(state.effects||[]).filter(e=>e.until>state.month);
 const mk=(need,supply,typ)=>{supply+=boosts.reduce((n,e)=>n+(e.utilityType===typ?(e.utilityAmount||0):0),0);return {need,supply,ratio:supply/Math.max(.01,need),missing:Math.max(0,need-supply)}};
 let localWater=effective("water"),localSewer=effective("sewer"),localEnergy=effective("energy");
 const energy=mk(energyNeed,u.grid+localEnergy,"energy"),water=mk(waterNeed,u.waterBackup+localWater,"water"),sewer=mk(sewerNeed,u.sewerBackup+localWater*.90+localSewer,"sewer");
 return {energy,water,sewer,pressure:Math.max(0,1-Math.min(energy.ratio,water.ratio,sewer.ratio)),imports:Math.max(0,Math.min(u.grid,energyNeed-localEnergy))};
}
function utilityPanel(){
 let q=utilityStatus(),u=state.utility;
 return '<section class="panel"><h3>Forsyningskapasitet</h3>'+[["energy","Strøm","MW"],["water","Vann","enheter"],["sewer","Avløp","enheter"]].map(([k,n,unit])=>'<div class="row"><span>'+n+'</span><b class="'+(q[k].ratio<1?"bad":"good")+'">'+dec(q[k].need)+' / '+dec(q[k].supply)+' '+unit+'</b></div><div class="bar"><i style="width:'+clamp(q[k].need/Math.max(.01,q[k].supply)*100,0,100)+'%;background:'+(q[k].ratio<1?"#b74d41":"#087c66")+'"></i></div>'+(q[k].missing>0?'<p class="sub">Mangler '+dec(q[k].missing)+' '+unit+'</p>':"")).join("")+'<p>'+esc(u.status)+'</p><p class="sub">Vannverk har integrert avløpskapasitet. Lokal strømproduksjon kommer i tillegg til fast nettilkobling. Kapasitetsmangel bremser ny utbygging.</p></section>';
}
function utilityDirector(force=false){
 const s=state.utility,u=state.admin.units.utilities;if(!u)return false;
 if(s.lastMonth!==state.month){s.lastMonth=state.month;s.built=0;s.checked=false}
 if(!u.auto||u.priority==="savings"){s.status="Manuell styring eller sparemandat. Ingen nye forsyningsanlegg.";return false}
 if(s.checked&&!force)return false;s.checked=true;
 let max=["extreme","temporary"].includes(u.priority)?3:growthMandate(u)?2:1,done=[];
 while(s.built<max){
  let q=utilityStatus();for(let p of municipalProjects().filter(p=>p.status==="building"&&["water","sewer","energy"].includes(p.asset.type))){let r=q[p.asset.type];r.supply+=(p.asset.capacity-(p.target?byId(p.target)?.capacity||0:0))*.85;r.ratio=r.supply/Math.max(.01,r.need);if(p.asset.type==="water"){q.sewer.supply+=(p.asset.capacity-(p.target?byId(p.target)?.capacity||0:0))*.765;q.sewer.ratio=q.sewer.supply/Math.max(.01,q.sewer.need)}}let worst=["water","sewer","energy"].sort((a,b)=>q[a].ratio-q[b].ratio)[0],target=growthMandate(u)?1.18:1.04;
  if(q[worst].ratio>=target){s.status=utilityStatus().pressure>.001?"Planlagt forsyningskapasitet er tilstrekkelig når anleggene åpner.":"Tilstrekkelig kapasitet til dagens behov.";break}
  let type=worst,desired=Math.ceil((q[worst].need*target-q[worst].supply)/.85),base=type==="energy"?10:100,cap=Math.max(base,Math.min(type==="energy"?75:700,Math.ceil(desired/base)*base));
  if(preferCapacity(type,desired,"utilities")){s.built++;done.push("Kapasitetsøkning");continue}let free=Math.min(unitRemaining("utilities"),fiscalStatus().free);
  while(cap>=base&&buildCost(type,cap)>free)cap-=base;
  if(cap<base){s.status="Behov for "+TYPES[type].name+", men etatsramme eller kommunal fri ramme er for lav.";break}
  let candidates=[];for(let k=0;k<state.tiles.length;k++){let t=state.tiles[k],p=point(k);if(!t.road&&!t.asset&&!t.zone&&t.terrain!=="water"&&landPassable(k)&&siteAvailable(p.x,p.y)&&!sameServiceNearby(type,p.x,p.y)&&neighbors(k).some(j=>state.tiles[j].road&&state.tiles[j].terrain!=="water"))candidates.push(k)}
  if(!candidates.length){s.status="Mangler ledig byggetomt ved trafikkerbar vei.";break}
  const select=candidates[Math.floor(rng()*candidates.length)],p=point(select),cost=buildCost(type,cap);if(!unitSpend("utilities",cost))break;
  let a={id:state.nextId++,x:p.x,y:p.y,type,name:autoBuildingName(p.x,p.y,type),autoName:true,capacity:cap,owner:"municipal",condition:100,age:0,maintenance:1,quality:"normal",rate:28,occupancy:65};queuePublicAsset(a,cost,"utilities");s.built++;done.push(a.name);adminLog("utilities",a.name+" under bygging · "+cap+" "+TYPES[type].unit,cost);
 }
 if(done.length){let q=utilityStatus();s.status=done.join(", ")+" under bygging. "+(q.pressure>.001?"Gjenstående kapasitetsmangel: "+fmt(q.pressure*100)+" %.":"Forsyningen dekker dagens behov.")}return done.length>0;
}
function trackContext(){
 let c=state.context,next={};
 for(let a of state.assets){let old=c.assets[a.id],v={type:a.type,capacity:a.capacity,condition:a.condition};next[a.id]=v;
  if(c.initialized&&(!old||v.capacity>old.capacity||v.condition-old.condition>=8)){let group=["school","secondary","upper"].includes(a.type)?"school":a.type==="club"?"youth":a.type==="parking"?"parking":["water","sewer","energy"].includes(a.type)?"utilities":BUSINESS[a.type]?"tourism":"other";c.recent[group]=state.month}
 }
 if(c.initialized&&state.routes.length>c.routeCount)c.recent.transport=state.month;
 if(c.initialized&&state.parking.length>c.parking)c.recent.parking=state.month;
 c.assets=next;c.routeCount=state.routes.length;c.parking=state.parking.length;c.initialized=true;
}
function recentContext(key,months=6){let v=state.context?.recent[key];return Number.isFinite(v)&&state.month-v<months}
function scenarioEligible(k){
 let assets=state.assets;
 if(k==="strike")return state.routes.some(r=>r.active&&transitStats(r).valid)&&!recentContext("transport",3);
 if(k==="protest")return state.tiles.some(t=>t.road==="pedestrian")&&state.satisfaction<68;
 if(k==="parking")return (state.parking.some(p=>p.rate>=20)||assets.some(a=>a.type==="parking"&&a.rate>=20))&&!recentContext("parking");
 if(k==="closure")return !recentContext("school")&&assets.some(a=>["school","secondary","upper"].includes(a.type)&&a.condition<65);
 if(k==="youth")return !recentContext("youth")&&(assets.filter(a=>a.type==="club").reduce((n,a)=>n+a.capacity*10,0)<state.pop*.042||assets.some(a=>a.type==="club"&&opQuality(a)<55));
 if(k==="tourists")return !recentContext("tourism")&&!state.effects.some(e=>e.tourism>0&&e.until>state.month)&&tourismForecast().season<1;
 if(k==="employer")return !recentContext("transport")&&state.tiles.some(t=>t.zone==="commercial"||t.zone==="industry")&&cityQuality().mobility<76;
 if(k==="decline")return state.migration.last<0||cityQuality().score<52;
 if(k==="exhibition")return assets.some(a=>a.type==="museum");
 if(k==="tourismDeal")return assets.some(a=>["hotel","camping","museum","amusement"].includes(a.type));
 if(k==="sport")return assets.some(a=>a.type==="sports");
 if(k==="budget")return budget().net<2||state.satisfaction<65;
 if(k==="flood")return state.tiles.some((t,i)=>t.road&&t.terrain!=="water"&&neighbors(i).some(n=>state.tiles[n].terrain==="water"));
 return true;
}
function utilityEvent(){
 const q=utilityStatus(),type=["energy","water","sewer"].sort((a,b)=>q[a].ratio-q[b].ratio)[0];
 if(q[type].ratio>=.86||state.events.some(e=>!e.resolved&&e.kind==="utilityShortage")||state.events.some(e=>e.kind==="utilityShortage"&&state.month-e.month<5))return false;
 const label={energy:"strøm",water:"vann",sewer:"avløp"}[type];
 const amount=Math.ceil(q[type].missing*1.12),cost=type==="energy"?Math.max(1,amount*.25):Math.max(1,amount*.025);
 state.events.unshift({id:state.nextId++,kind:"utilityShortage",utilityType:type,title:"Kapasitetsmangel: "+label,text:"Byens behov er "+dec(q[type].need)+", men kapasiteten er bare "+dec(q[type].supply)+". Nye prosjekter bremses ved alvorlig mangel.",month:state.month,resolved:false,options:[{label:"Kjøp midlertidig kapasitet (6 måneder)",cost:Math.round(cost*10)/10,trust:2,impact:0,utilityType:type,utilityAmount:amount},{label:"Iverksett midlertidige sparetiltak (3 måneder)",cost:.5,trust:-1,impact:0,utilityType:type,utilityAmount:amount*.35,utilityMonths:3},{label:"Avvent permanente anlegg",cost:0,trust:-4,impact:0}]});
 return true;
}
function applyContextOption(o){if(o.utilityType)state.effects.push({name:"Midlertidig forsyning",utilityType:o.utilityType,utilityAmount:o.utilityAmount,until:state.month+(o.utilityMonths||6)})}
function retireStaleEvents(){
 const c=state.context;
 for(const e of state.events.filter(e=>!e.resolved)){
  let group={closure:"school",youth:"youth",parking:"parking",employer:"transport",tourists:"tourism"}[e.kind];
  let closed=group&&Number.isFinite(c.recent[group])&&c.recent[group]>=e.month&&!scenarioEligible(e.kind);
  if(e.kind==="utilityShortage"&&e.utilityType&&utilityStatus()[e.utilityType]?.ratio>=1)closed=true;if(e.kind==="busCapacity"){let r=state.routes.find(r=>r.id===e.routeId);if(!r||transitStats(r).unmet<=100)closed=true}
  if(closed){e.resolved=true;e.choice="Saken trukket: endrede forhold etter gjennomførte tiltak";log(e.title+" – ikke lenger aktuell.")}
 }
}
function packState(s){
 if(!Array.isArray(s.tiles))return s;
 let packed=[];
 for(let k=0;k<s.tiles.length;k++){let t=s.tiles[k];if(t.road||t.zone||t.asset||t.level||t.private||t.damage||t.connection||t.roadBuilt!==undefined||t.terrain!==generateTile(k%W,Math.floor(k/W)).terrain)packed.push([k,t])}
 return {...s,tiles:undefined,mapWidth:W,mapHeight:H,packedTiles:packed};
}
function expandMap(s){
 if(!s||s.schema!==2)return s;
 if(!Array.isArray(s.tiles)&&Array.isArray(s.packedTiles)&&s.mapWidth===W&&s.mapHeight===H){s.tiles=Array.from({length:W*H},(_,k)=>generateTile(k%W,Math.floor(k/W)));for(let [k,t] of s.packedTiles)if(k>=0&&k<s.tiles.length)s.tiles[k]=t;delete s.packedTiles}
 if(s.tiles?.length===72*54){let old=s.tiles;s.tiles=Array.from({length:W*H},(_,k)=>generateTile(k%W,Math.floor(k/W)));for(let y=0;y<54;y++)for(let x=0;x<72;x++)s.tiles[y*W+x]=old[y*72+x]}
 s.mapWidth=W;s.mapHeight=H;return s;
}
function renderUtilities(){
 $("#main").innerHTML=utilityPanel()+projectsPanel()+'<section class="panel"><div class="row"><h3>Vann, avløp og energi</h3>'+button("Åpne direktør","director","primary")+'</div><div class="actions">'+button("Bygg vannverk","water")+button("Bygg avløpsanlegg","sewer")+button("Bygg energiselskap","energy")+'</div>'+state.assets.filter(a=>["water","sewer","energy"].includes(a.type)).map(a=>'<div class="grant-row"><div><b>'+esc(a.name)+'</b><p>'+fmt(a.capacity)+' '+TYPES[a.type].unit+' · kvalitet '+opQuality(a)+' %</p></div>'+button("Drift","asset-"+a.id)+'</div>').join("")+'</section>';
 hook(v=>{if(v==="director")directorDialog("utilities");else if(v.startsWith("asset-"))opDetail(byId(+v.slice(6)));else setTool("facility",v)},$("#main"));
}
function visitorBoost(){return Math.max(-.5,partnershipImpact()+(state.effects||[]).filter(e=>e.until>state.month).reduce((n,e)=>n+(e.tourism||0),0))}
function festivalRecord(e,o){
 if(!["festival","sport","exhibition"].includes(e.kind)||!(o.impact>0))return;
 state.festivals??=[];const effect=state.effects.findLast(a=>a.name===e.title&&a.until===state.month+6);
 if(effect)effect.festivalId=e.id;
 state.festivals.unshift({id:e.id,name:o.label,month:state.month,until:state.month+6,investment:o.cost,municipalNet:0,extraTourists:0,extraSpend:0,extraBus:0,extraBusiness:0,months:0,complete:false});
 state.festivals=state.festivals.slice(0,40);
}
function recordFestivalMonth(actual){
 for(let f of (state.festivals||[]).filter(f=>!f.complete)){
  if(state.month>=f.until){f.complete=true;log("Arrangementsregnskap: "+f.name+" · netto ringvirkning etter støtte "+money(f.municipalNet-f.investment));continue}
  if(!state.effects.some(e=>e.festivalId===f.id&&e.until>state.month))continue;
  const effects=state.effects,fullTour=tourismForecast(),fullBiz=businessSummary(),fullBus=state.routes.reduce((n,r)=>n+transitStats(r).riders,0)+railTotals().riders;
  try{state.effects=effects.filter(e=>e.festivalId!==f.id);let base=budget(),tour=tourismForecast(),biz=businessSummary(),bus=state.routes.reduce((n,r)=>n+transitStats(r).riders,0)+railTotals().riders;
   f.municipalNet+=actual.net-base.net;f.extraTourists+=Math.max(0,fullTour.visitors-tour.visitors);f.extraSpend+=fullTour.spend-tour.spend;f.extraBus+=fullBus-bus;f.extraBusiness+=fullBiz.gross-biz.gross;f.months++;
  }finally{state.effects=effects}
 }
}
function festivalPanel(){
 let fs=state.festivals||[];if(!fs.length)return "";
 return '<section class="panel"><h3>Arrangementsregnskap</h3>'+fs.slice(0,8).map(f=>'<article class="card"><div class="row"><b>'+esc(f.name)+'</b><span class="pill '+(f.complete?"good":"warn")+'">'+(f.complete?"Sluttrapport":"Pågår")+'</span></div><div class="row"><span>Kommunal støtte</span><b>'+money(f.investment)+'</b></div><div class="row"><span>Ekstra turister</span><b>'+fmt(f.extraTourists)+'</b></div><div class="row"><span>Ekstra omsetning i virksomhetene</span><b>'+money(f.extraBusiness)+'</b></div><div class="row"><span>Anslått ekstra lokalt turistforbruk</span><b>'+money(f.extraSpend)+'</b></div><div class="row"><span>Ekstra kollektivreiser</span><b>'+fmt(f.extraBus)+'</b></div><div class="row"><span>Netto virkning i driftsregnskap</span><b>'+money(f.municipalNet)+'</b></div><div class="row"><span>Resultat etter festivalstøtte</span><b class="'+(f.municipalNet>=f.investment?"good":"bad")+'">'+money(f.municipalNet-f.investment)+'</b></div></article>').join("")+'<p class="sub">Beregnet ved å sammenligne samme måneds budsjett med og uten festivalen. Lokalt forbruk er ikke kommunal inntekt. Andre samtidige tiltak kan overlappe virkningene.</p></section>';
}
function fleetExpansionLegacy(){
 const u=state.admin.units.traffic,t=infraState();
 if(!u.auto||u.priority==="savings"||!transitPlanState().enabled)return 0;
 if(t.fleetMonth!==state.month){t.fleetMonth=state.month;t.fleetAdded=0}
 let max=["extreme","temporary"].includes(u.priority)?5:growthMandate(u)?3:1,added=0;
 for(let r of state.routes.filter(r=>r.managedBy==="traffic"||t.autoFleet)){
  let stats=transitStats(r);
  if(stats.valid&&railRelief(r)>0&&r.buses>1&&stats.demand<stats.cap*.48&&state.month%3===0&&r.lastRailReduction!==state.month){r.buses--;r.lastRailReduction=state.month;adminLog("traffic","Redusert bussflåte på "+r.name+" etter åpning av bane. Lavere drift.",0);continue}
  if(!stats.valid||stats.unmet<200||r.buses>=30||t.fleetAdded>=max||!affordableTransport(2))continue;
  if(unitSpend("traffic",2)){r.buses++;r.frequency=Math.min(20,Math.max(r.frequency,r.buses+1));t.fleetAdded++;added++;adminLog("traffic","Ekstra buss til "+r.name+" på grunn av kapasitetsbehov",2)}
 }
 return added;
}
function busCapacityEvent(){fleetExpansion();
 if(state.events.some(e=>e.kind==="busCapacity"&&!e.resolved)||state.events.some(e=>e.kind==="busCapacity"&&state.month-e.month<8))return false;
 const r=state.routes.filter(r=>r.active).map(r=>({r,s:transitStats(r)})).filter(x=>x.s.valid&&x.s.unmet>400&&!state.events.some(e=>e.kind==="busCapacity"&&e.routeId===x.r.id&&state.month-e.month<18)&&!(state.admin.units.traffic.auto&&state.admin.units.traffic.priority!=="savings"&&transitPlanState().enabled&&(x.r.managedBy==="traffic"||infraState().autoFleet)&&unitRemaining("traffic")>=2&&x.r.buses<30)).sort((a,b)=>b.s.unmet-a.s.unmet)[0];
 if(!r)return false;state.events.unshift({id:state.nextId++,kind:"busCapacity",routeId:r.r.id,title:"Bussruten "+r.r.name+" er overbelastet",text:fmt(r.s.unmet)+" beregnede passasjerreiser får ikke plass denne måneden."+(visitorBoost()>.1?" Festivaler og andre arrangementer øker etterspørselen.":""),month:state.month,resolved:false,options:[{label:"Kjøp to ekstra busser",cost:4,trust:3,busRoute:r.r.id,busAdd:2},{label:"Kjøp én ekstra buss",cost:2,trust:2,busRoute:r.r.id,busAdd:1},{label:"Avvent, direktøren får vurdere situasjonen",cost:0,trust:-2}]});return true;
}
function applyLinkedOption(e,o){districtResult(e,o);applyContextOption(o);if(o.busRoute){let r=state.routes.find(r=>r.id===o.busRoute);if(r){r.buses+=o.busAdd;r.frequency=Math.min(20,Math.max(r.frequency,r.buses+1))}}festivalRecord(e,o);if(e.kind==="tourismDeal"&&String(o.label).includes("Opprett et destinasjonsselskap"))createPartnership(state,e,o.cost)}
// One or more practical agency projects based on demand, capacity and delegated budget.
function agencyDevelopment(only=null){
 const p=state.admin.units.planning;if(!only&&p.auto&&growthMandate(p)&&state.month%2===0&&utilityStatus().pressure<.30){
  let desired=["extreme","temporary"].includes(p.priority)?8:3,placed=0;
  for(let k=0;k<state.tiles.length&&placed<desired;k++){
   let t=state.tiles[k],pos=point(k);if(city08().plans[sectorId(pos.x,pos.y)]==="green"||t.zone||t.asset||t.road||reservedAt(pos.x,pos.y)||!campusAllows(k%W,Math.floor(k/W),null)||!landPassable(k)||!neighbors(k).some(j=>state.tiles[j].road&&state.tiles[j].terrain!=="water"))continue;
   if(!unitSpend("planning",.18))break;t.zone=placed%4===3?"commercial":"residential";t.level=0;t.terrain="grass";placed++;
  }
  if(placed)adminLog("planning","Regulert "+placed+" tomter ved eksisterende infrastruktur",placed*.18);
 }
 for(const [id,types] of Object.entries({welfare:["school","secondary","kind","care","club"],culture:["library","sports","culture","club","museum","cinema","amusement","aquarium"],economy:["shopping","market","restaurant","hotel","camping","conference"]})){
  const u=state.admin.units[id];if((only&&only!==id)||!u.auto||u.priority==="savings")continue;
  let max=u.priority==="extreme"?Math.min(12,3+Math.floor(state.pop/120000)):u.priority==="temporary"?Math.min(6,2+Math.floor(state.pop/200000)):1;if(!only&&state.month%2&&!["extreme","temporary"].includes(u.priority))continue;
  for(let i=0;i<max;i++){
   let tour11=null,choices=types.map(type=>{let group=state.assets.filter(a=>a.type===type),pending=municipalProjects().filter(p=>p.status==="building"&&p.asset.type===type).map(p=>p.asset),p=SERVICE_TYPES[type];if(p){let demand=state.pop*p[0],cap=group.reduce((n,a)=>n+a.capacity*p[1]*Math.min(1,opQuality(a)/85),0)+pending.reduce((n,a)=>n+(a.capacity-(state.assets.find(b=>b.id===a.id)?.capacity||0))*p[1],0);return {type,need:Math.max(0,demand-cap),ratio:cap/Math.max(1,demand)}}let f=group.map(a=>venueForecast(a,tour11??=tourismForecast()));let ready=group.length?f.some(r=>r.fill>.78&&r.net>=0):state.pop>Math.max(7000,["amusement","aquarium","conference"].includes(type)?35000:12000);return {type,need:pending.length?0:ready?1:0,ratio:ready?.75:1.3}}).filter(x=>x.need>0&&x.ratio<.9).sort((a,b)=>a.ratio-b.ratio);
   let made=false;
   for(let {type,need} of choices){
    if(preferCapacity(type,need,id)){made=true;break}let d=TYPES[type],p=SERVICE_TYPES[type],cap=Math.max(10,Math.min(d.capacity,Math.round(p?need/p[1]:d.capacity))),cost=buildCost(type,cap);if(cost>Math.min(unitRemaining(id),fiscalStatus().free))continue;
    let sites=[];for(let k=0;k<state.tiles.length;k++){let t=state.tiles[k];if(!t.zone&&!t.asset&&!t.road&&city08().plans[sectorId(k%W,Math.floor(k/W))]!=="green"&&landPassable(k)&&siteAvailable(k%W,Math.floor(k/W))&&!sameServiceNearby(type,k%W,Math.floor(k/W))&&neighbors(k).some(j=>state.tiles[j].road&&state.tiles[j].terrain!=="water"))sites.push(k)}
    if(!sites.length)continue;let scored=sites.map(k=>{let p=point(k),local=0;for(let y=Math.max(0,p.y-5);y<=Math.min(H-1,p.y+5);y++)for(let x=Math.max(0,p.x-5);x<=Math.min(W-1,p.x+5);x++){let t=tile(x,y);if(t.zone==="residential"&&t.level)local+=t.level}let near=state.assets.filter(a=>a.type===type&&Math.abs(a.x-p.x)+Math.abs(a.y-p.y)<9).length;near+=municipalProjects().filter(a=>a.status==="building"&&a.asset.type===type&&Math.abs(a.asset.x-p.x)+Math.abs(a.asset.y-p.y)<9).length;return {k,score:local/(1+2*near)}}).sort((a,b)=>b.score-a.score);if(!scored.length||scored[0].score<2)continue;let k=scored[0].k,pos=point(k);if(!unitSpend(id,cost))continue;
    let a={id:state.nextId++,x:pos.x,y:pos.y,type,name:autoBuildingName(pos.x,pos.y,type),autoName:true,capacity:cap,owner:"municipal",condition:100,age:0,maintenance:1,quality:"normal",rate:28,occupancy:65};queuePublicAsset(a,cost,id);adminLog(id,"Byggestart: "+a.name+" ("+fmt(cap)+" "+d.unit+")",cost);made=true;break;
   }if(!made)break;
  }
 }
}
function partnershipImpact(){return (state.partnerships||[]).filter(c=>c.active).reduce((n,c)=>n+Math.min(.30,.08+Math.sqrt(Math.max(0,c.budget)/12)*.28),0)}
function partnershipCosts(){return (state.partnerships||[]).filter(c=>c.active).reduce((n,c)=>n+c.budget/12,0)}
function createPartnership(s,e,cost){
 s.partnerships??=[];if(s.partnerships.some(c=>c.kind==="destination"))return;
 s.partnerships.push({id:s.nextId++,kind:"destination",name:s.name.replace(/ kommune$/i,"")+" Destinasjon AS",director:"Hanne Bergli",active:true,budget:1.8,investment:cost||4,created:e?.month??s.month,auto:true});
}
function partnershipPanel(){
 let rows=state.partnerships||[];return '<section class="panel"><h3>Kommunale samarbeid og selskaper</h3>'+(rows.map(c=>'<div class="grant-row"><div><b>'+esc(c.name)+'</b><p>'+esc(c.director)+' · '+(c.active?"Aktiv markedsføring":"Inaktiv")+'</p><p>'+money(c.budget)+' / år · '+(c.active?"+"+fmt(Math.min(.30,.08+Math.sqrt(c.budget/12)*.28)*100)+" % turistetterspørsel":"Ingen aktiv effekt")+'</p></div>'+button("Åpne selskap","partner-"+c.id)+'</div>').join("")||'<p class="sub">Når du oppretter destinasjonsselskap gjennom næringslivssaken, vises det her med varig markedsføring og driftsbudsjett.</p>')+'</section>';
}
function partnershipDialog(c){
 const impact=c.active?Math.min(.30,.08+Math.sqrt(c.budget/12)*.28):0;
 form(c.name,field("Selskapsnavn","name",c.name,"text")+field("Årlig markedsføringsbudsjett (mill. kr)","budget",c.budget,"number",0,30,.1)+check("Drift og regional markedsføring aktiv","active",c.active)+check("La direktøren foreslå og tilpasse budsjettet årlig","auto",c.auto)+'<p class="sub">Daglig leder: '+esc(c.director)+'. Selskapet promoterer regionen gjennom simulert markedsføring, ikke reklamer i appen. Investert ved etablering: '+money(c.investment)+'. Nåværende modellert økning i turistetterspørsel: '+fmt(impact*100)+' %.</p>',"Vedta",f=>{c.name=String(f.get("name"));c.budget=+f.get("budget");c.active=f.has("active");c.auto=f.has("auto");save();closeModal();render();toast("Selskapets drift er oppdatert.")});
}
function updatePartnerships(){
 if(state.month%12!==0)return;
 const u=state.admin.units.culture;
 for(const c of state.partnerships||[])if(c.auto&&c.active){
  c.budget=u.priority==="savings"?Math.max(.5,c.budget*.8):growthMandate(u)?Math.min(6,c.budget*1.15):c.budget;
  c.budget=Math.round(c.budget*10)/10;adminLog("culture",c.name+" vedtok markedsføringsramme "+money(c.budget)+" for året",0);
 }
}
const EVENT_COOLDOWN={festival:12,sport:24,exhibition:20,tourismDeal:48,strike:18,youth:15,closure:24,parking:15,employer:18,tourists:12,flood:18,cut:18,developer:10,budget:10,protest:15,decline:8};
function cooldownEligible(kind){if(kind==="tourismDeal"&&(state.partnerships||[]).some(c=>c.kind==="destination"))return false;return !state.events.some(e=>e.kind===kind&&(!e.resolved||state.month-e.month<(EVENT_COOLDOWN[kind]||12)))}

// Rail is planned along existing transport corridors, never bulldozes property.
// Construction is a real multi-year commitment with monthly, budget-authorized payments.
const RAIL_TYPES={tram:{name:"Trikk / bybane",base:190,per:34,duration:24,fare:30,capacity:145,op:.55,color:"#b35ad4"},train:{name:"Lokaltog",base:430,per:65,duration:42,fare:42,capacity:280,op:.92,color:"#e18f3a"}};
function railState(s=state){s.rail??={auto:false,lines:[],status:"Ingen baneprosjekter vedtatt."};return s.rail}
function railEligibleRoute(r){return r&&r.path?.length>=5&&r.stops?.length>=2&&r.path.every(p=>roadUsable(p.x,p.y)&&tile(p.x,p.y).road!=="ferry")}
function railStats(l){
 const type=RAIL_TYPES[l.type],n=l.path.length,valid=l.status==="open"&&l.active&&l.path.every(p=>roadUsable(p.x,p.y)&&tile(p.x,p.y).road!=="ferry");
 const demand=Math.round(Math.max(0,(l.demand||0)*(state.pop/Math.max(1,l.startPop||state.pop))*Math.exp(-(l.fare-type.fare)/90)*(1+visitorBoost()*.5)));
 const capacity=l.frequency*type.capacity*16*30, riders=valid?Math.min(demand,capacity):0,revenue=riders*l.fare/1e6,cost=l.status==="open"?(valid?type.op+n*.018+l.frequency*.095:(type.op*.15)):0;
 return {valid,demand,capacity,riders,revenue,cost,net:revenue-cost,carTrips:Math.round(riders*.42)};
}
function railRelief(r){return railState().lines.filter(l=>l.status==="open"&&l.active&&l.source===r.id&&railStats(l).valid).reduce((n,l)=>n+railStats(l).riders,0)}
function railTotals(){let lines=railState().lines.map(railStats);return {riders:lines.reduce((n,r)=>n+r.riders,0),carTrips:lines.reduce((n,r)=>n+r.carTrips,0),revenue:lines.reduce((n,r)=>n+r.revenue,0),cost:lines.reduce((n,r)=>n+r.cost,0)}}
function railQuote(type,r){const d=RAIL_TYPES[type];return d.base+d.per*r.path.length}
function startRail(type,r,name,managed=false){
 if(!RAIL_TYPES[type]||!railEligibleRoute(r)||railState().lines.some(l=>l.source===r.id&&l.status!=="cancelled"))return false;
 const d=RAIL_TYPES[type],total=railQuote(type,r),demand=Math.max(600,transitStats(r).demand*1.65+state.pop*.052);
 const l={id:state.nextId++,type,name,source:r.id,path:r.path.map(p=>({...p})),stations:r.stops.map(id=>state.stops.find(s=>s.id===id)).filter(Boolean).map(s=>({x:s.x,y:s.y,name:s.name})),total,paid:0,duration:d.duration,month:state.month,active:true,status:"building",fare:d.fare,frequency:type==="tram"?6:4,demand,startPop:state.pop,managed,lastPayment:null};
 railState().lines.push(l);adminLog("traffic",name+" vedtatt. Total investeringsprognose "+kr(total)+".",0);return l;
}
function railDirector(){
 const t=railState(),u=state.admin.units.traffic;
 // Projects cannot bypass delegated budgets or the municipality's cash/investment ceilings.
 for(const l of t.lines.filter(l=>l.status==="building"&&l.lastPayment!==state.month)){
  if(l.managed&&(!u.auto||u.priority==="savings")){t.status="Baneprosjekt venter på investeringsmandat.";continue}
  const installment=Math.min(l.total-l.paid,l.total/l.duration,unitRemaining("traffic"),fiscalStatus().free);
  if(installment<.001){t.status=l.name+" venter på finansiering.";continue}
  if(!unitSpend("traffic",installment))continue;l.paid=Math.min(l.total,l.paid+installment);l.lastPayment=state.month;
  t.status=l.name+": "+fmt(l.paid/l.total*100)+" % finansiert og bygget.";
  if(l.paid>=l.total-.001){l.paid=l.total;l.status="open";l.openMonth=state.month;adminLog("traffic",l.name+" åpnet for passasjerer.",0)}
 }
 if(t.auto&&u.auto&&growthMandate(u)&&u.budget>=350&&state.pop>=60000&&!t.lines.some(l=>l.status==="building")){
  const r=state.routes.filter(r=>railEligibleRoute(r)&&!t.lines.some(l=>l.source===r.id&&l.status!=="cancelled")).sort((a,b)=>transitStats(b).demand-transitStats(a).demand)[0];
  if(r&&transitStats(r).demand>=4500&&unitRemaining("traffic")>=60){let type=state.pop>=150000&&r.path.length>=12&&u.budget>=750?"train":"tram";let l=startRail(type,r,RAIL_TYPES[type].name+" · "+r.name,true);if(l)t.status=l.name+" planlagt."}
 }
}
function railPanel(){
 const t=railState(),q=railTotals();
 return '<section class="panel"><div class="row"><h2>Trikk, bybane og tog</h2>'+(state.routes.some(r=>railEligibleRoute(r)&&!t.lines.some(l=>l.source===r.id&&l.status!=="cancelled"))?button("Nytt baneprosjekt","rail-new","primary"):"")+'</div><p>'+esc(t.status)+'</p><div class="row"><span>Passasjerreiser / mnd.</span><b>'+fmt(q.riders)+'</b></div><div class="row"><span>Anslåtte erstattede bilreiser / mnd.</span><b>'+fmt(q.carTrips)+'</b></div><div class="row"><span>Driftsresultat / mnd.</span><b>'+kr(q.revenue-q.cost)+'</b></div>'+t.lines.filter(l=>l.status!=="cancelled").map(l=>{let v=railStats(l);return '<div class="card" style="margin-top:8px"><div class="row"><h3>'+esc(l.name)+'</h3><span class="pill">'+({building:"Under bygging",open:"Bygget",paused:"Pauset",cancelled:"Avbrutt"}[l.status])+'</span></div><div class="row"><span>Investert / total</span><b>'+kr(l.paid)+' / '+kr(l.total)+'</b></div><div class="bar"><i style="width:'+clamp(l.paid/l.total*100,0,100)+'%"></i></div><p>'+l.stations.length+' stasjoner · '+fmt(v.riders)+' passasjerer/mnd. · '+kr(v.net)+'/mnd.</p><div class="actions">'+button("Administrer","rail-edit-"+l.id)+button("Vis på kart","rail-show-"+l.id)+'</div></div>'}).join("")+'<p class="sub">Baneanlegg følger en eksisterende busskorridor. Utbygging betales månedlig fra samferdselsrammen, og stanser når finansiering mangler. Velg automatisk baneutbygging i direktørens mandat. Bilreiser og utslipp er simulerte estimater; bane gir ikke garantert overskudd.</p></section>';
}
function railAction(v){
 if(v==="rail-new"){
  const routes=state.routes.filter(r=>railEligibleRoute(r)&&!railState().lines.some(l=>l.source===r.id&&l.status!=="cancelled"));
  if(!routes.length){toast("Lag en sammenhengende bussrute med minst 5 veiruter først.");return true}
  form("Vedta baneprosjekt",selectField("Korridor","route",routes.map(r=>[String(r.id),esc(r.name)+" · "+r.path.length+" ruter · trikk "+kr(railQuote("tram",r))+" / tog "+kr(railQuote("train",r))]),String(routes[0].id))+selectField("Banetype","type",[["tram","Trikk / bybane"],["train","Lokaltog"]],"tram")+field("Prosjektnavn","name","Ny kollektivbane","text")+'<p class="notice">Trikk tidligst 24 måneder, tog 42. Direktoratet betaler av vedtatte rammer. Restkostnad må finansieres hvert budsjettår.</p>',"Vedta prosjekt",f=>{const r=routes.find(x=>x.id===+f.get("route"));if(!startRail(String(f.get("type")),r,String(f.get("name")).trim()||"Ny kollektivbane")){toast("Korridoren er ikke ledig.");return}save();closeModal();render();toast("Baneprosjektet er vedtatt.")});return true;
 }
 if(!v.startsWith("rail-"))return false;
 const l=railState().lines.find(l=>l.id===+v.split("-").at(-1));if(!l)return true;
 if(v.startsWith("rail-show-")){const p=l.path[0];if(p&&matrix){pan={x:(W/2-p.x)*matrix.cell,y:(H/2-p.y)*matrix.cell};closePanel()}return true}
 form(l.name,field("Navn","name",l.name,"text")+field("Billettpris","fare",l.fare,"number",0,150)+field("Avganger per time","freq",l.frequency,"number",1,15)+check("Åpen for passasjerer når ferdig","active",l.active)+selectField("Prosjektstatus","status",l.status==="open"?[["open","Ferdig"]]:l.status==="cancelled"?[["cancelled","Avbrutt"]]:[["building","Fortsett utbygging"],["paused","Sett på pause"],["cancelled","Avbryt (utbetalte penger tilbakebetales ikke)"]],l.status),'Lagre',f=>{l.name=String(f.get("name"));l.fare=+f.get("fare");l.frequency=+f.get("freq");l.active=f.has("active");l.status=String(f.get("status"));save();closeModal();render()});return true;
}
function drawRail(c,circle,cell){if(cell<5)return;
 for(const l of railState().lines.filter(l=>["building","open","paused"].includes(l.status))){const d=RAIL_TYPES[l.type];c.strokeStyle=d.color;c.lineWidth=.12;c.setLineDash(l.status==="open"?[]:[.18,.1]);c.beginPath();l.path.forEach((p,i)=>i?c.lineTo(p.x+.65,p.y+.65):c.moveTo(p.x+.65,p.y+.65));c.stroke();c.setLineDash([]);for(const s of l.stations){circle(s.x+.65,s.y+.65,.15,d.color);if(cell>=14){c.fillStyle="white";c.font="bold .16px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText(l.type==="tram"?"T":"J",s.x+.65,s.y+.65)}}}
}
// Local issues and local results stay attached to the affected district.
function districtEffects(s=state){s.districtEffects??=[];return s.districtEffects}
function districtModifier(x,y){return districtEffects().filter(e=>e.sector===sectorId(x,y)&&e.until>state.month).reduce((n,e)=>n+e.business,0)+communityImpact09(sectorId(x,y)).trade+cleanModifier10(sectorId(x,y))}
function regionalIssue(){
 const ds=SECTORS.filter(s=>state.progress.unlocked.includes(s.id)).map(s=>{const homes=state.tiles.filter((t,k)=>t.zone==="residential"&&t.level>0&&sectorId(k%W,Math.floor(k/W))===s.id).length;return {s,homes}}).filter(d=>d.homes>=6);
 if(!ds.length||state.events.some(e=>e.kind==="district"&&(!e.resolved||state.month-e.month<7)))return false;
 const d=ds[Math.floor(rng()*ds.length)].s,name=state.districts[d.id]||d.name,kind=Math.floor(rng()*3);
 const data=[
 ["Handelsstanden i "+name+" mister kunder","Lokale butikker ber om et attraktivt nærmiljø og bedre tilgang.",[{label:"Lokalt månedlig aktivitetsprogram",cost:2.2,trust:1,business:.16},{label:"Gågatekampanje og lokal markedsføring",cost:.8,trust:1,business:.08},{label:"Ingen ekstra støtte",cost:0,trust:-1,business:-.12}]],
 ["Nabolagsaksjon i "+name,"Beboere ønsker et tryggere nærmiljø. En lokal konflikt kan påvirke tilflytting og aktivitet.",[{label:"Nærmiljøtiltak og medvirkning",cost:3,trust:2,business:.12},{label:"Midlertidig dialog og tiltak",cost:.5,trust:1,business:.04},{label:"Ingen tiltak",cost:0,trust:-1,business:-.1}]],
 ["Lokalt idretts- og kulturinitiativ i "+name,"Frivillige vil skape aktivitet i bydelen. Resultatet kan løfte lokal handel.",[{label:"Støtt arrangementet",cost:1.4,trust:1,business:.18},{label:"Lite driftstilskudd",cost:.35,trust:.5,business:.06},{label:"Avslå",cost:0,trust:0,business:-.03}]]
 ][kind];
 state.events.unshift({id:state.nextId++,kind:"district",sector:d.id,title:data[0],text:data[1]+" Effekten gjelder først og fremst denne bydelen i seks måneder.",month:state.month,resolved:false,options:data[2]});return true
}
function districtResult(e,o){if(e.kind==="district"){districtEffects().push({id:e.id,sector:e.sector,name:e.title,business:o.business||0,until:state.month+6,month:state.month});log("Lokalt resultat i "+state.districts[e.sector]+": "+(o.business>=0?"+":"")+fmt(o.business*100)+" % lokal etterspørsel i seks måneder.")}}
function districtInfo(){return '<section class="panel"><h2>Bydeler og lokale konsekvenser</h2>'+SECTORS.filter(s=>state.progress.unlocked.includes(s.id)).map(s=>{let e=districtEffects().filter(e=>e.sector===s.id&&e.until>state.month),p=sectorPopulation(s.id);return '<div class="grant-row"><div><b>'+esc(state.districts[s.id]||s.name)+'</b><p>'+fmt(p)+' innbyggere (anslag)'+(e.length?' · '+e.map(x=>esc(x.name||"Tidligere lokal hendelse (årsak ikke lagret)")+" ("+(x.business>=0?"+":"")+fmt(x.business*100)+" % lokal etterspørsel til "+date({month:x.until})+")").join(" · "):'')+'</p></div>'+button("Navn","district-name-"+s.id)+'</div>'}).join("")+'</section>'}
function sectorPopulation(id){return laborMarket().districts.find(d=>d.id===id)?.population||0}

// Public works pipeline: paid investments reserve a site until commissioning.
function municipalProjects(s=state){s.projects??=[];return s.projects}
function projectAt(x,y){return municipalProjects().find(p=>["building","paused"].includes(p.status)&&projectCells(p).some(c=>c.x===x&&c.y===y))}
function constructionDuration(type,cap){return type==="park"?2:Math.max(2,Math.min(36,Math.round((3+Math.sqrt(buildCost(type,cap))*1.1)*(tech08("management")?.9:1))))}
function assetCells(a){return a.footprint?.length?a.footprint:[{x:a.x,y:a.y}]}
function projectCells(p){return p.cells||assetCells(p.asset)}
function rectangularCells(x,y,w,h){return Array.from({length:w*h},(_,i)=>({x:x+i%w,y:y+Math.floor(i/w)}))}
function siteAvailable(x,y,ignoreProject=null,kind=null){if(city08().projectFunds.some(p=>["pending","building"].includes(p.status)&&p.points.some(q=>q.x===x&&q.y===y)))return false;if(!campusAllows(x,y,kind)||x<0||y<0||x>=W||y>=H||!isOpen(x,y))return false;let t=tile(x,y),p=projectAt(x,y);return t.terrain!=="water"&&!t.road&&!t.asset&&!(t.private&&t.level>0)&&(!p||p===ignoreProject)&&!state.permits.some(p=>p.status==="pending"&&(p.kind==="road-route"?p.points.some(q=>q.x===x&&q.y===y):!["toll","facility-extension"].includes(p.kind)&&p.x===x&&p.y===y))&&!state.buildingApplications.some(a=>a.x===x&&a.y===y&&["pending","review","approved"].includes(a.status))&&!regionalReservedAt(x,y)}
function reserveCells(cells){for(let c of cells){let t=tile(c.x,c.y);t.zone=null;t.level=0;t.private=false;t.terrain="grass"}}
function areaCost(type,cap,quality,underground,area){return buildCost(type,cap,quality,underground)+(area-1)*(1+TYPES[type].base*.18)}
function queuePublicAsset(a,cost,director=null){
 const cells=assetCells(a);if(!regionalSiteValid(a)||!cells.every(c=>siteAvailable(c.x,c.y,null,a.type)))return false;
 const p={id:a.id,asset:a,cost,unit:director,status:"building",start:state.month,due:state.month+constructionDuration(a.type,a.capacity)};
 reserveCells(cells);municipalProjects().push(p);if(director&&a.owner==="municipal"){let offer=chooseTender(tenderOffers(a,cost).filter(o=>o.price<=cost+.001),regionalState().autoTender);if(offer){p.tender={...offer,price:cost,inspected:false,delay:0,award:state.month};p.due=state.month+offer.months;regionalState().tenders.unshift({...p.tender,contractor:offer.name,name:a.name,asset:a.id,project:p.id,month:state.month});regionalState().tenders=regionalState().tenders.slice(0,100)}}return p;
}
function finishPublicProjects(){
 for(const c of state.connections.filter(c=>c.building&&c.due<=state.month)){c.active=true;c.building=false;adminLog("traffic",c.name+" åpnet for trafikk.",0)}
 for(const p of municipalProjects().filter(p=>p.status==="building"&&p.due<=state.month)){
  if(p.kind==="relocate"){finishRelocation11(p);continue}
  const a=p.asset,cells=projectCells(p),target=["extension","capacity"].includes(p.kind)?byId(p.target):null;
  if((["extension","capacity"].includes(p.kind)&&(!target||target.owner!=="municipal"&&!p.external))||cells.some(c=>{const t=tile(c.x,c.y);return t.asset||t.road||t.terrain==="water"})){p.status="blocked";if(!p.external&&a.owner==="municipal"){let refund=p.cost*.35;state.cash+=refund;p.refund=refund;grantRefund08(p);log(a.name+" blokkert; "+kr(refund)+" refundert.")}else if(p.support08){state.cash+=p.support08*.5;p.refund=p.support08*.5}log(a.name+" kunne ikke ferdigstilles fordi tomten var blokkert.");continue}
  for(const c of cells){let t=tile(c.x,c.y);t.asset=target?target.id:a.id;t.zone=null;t.level=0;t.terrain="grass"}
  if(target){target.footprint=a.footprint;target.capacity=a.capacity;target.condition=Math.min(100,target.condition+5);if(assetOps(target).auto){let rec=recommendation(target);target.ops.staff=rec.staff;target.ops.budget=rec.budget}}else{state.assets.push(a);if(a.type==="busstation")finishTerminalStop(a)}
  p.status="complete";p.completed=state.month;state.satisfaction=clamp(state.satisfaction+.3,0,100);trackContext();
  regionalNews(a.name+(target?" utvidet":" åpnet"),"Kapasitet: "+fmt(a.capacity)+" "+TYPES[a.type].unit+". "+(a.owner==="private"?"Privat investering.":a.owner==="state"?"Statlig tilbud.":"Nytt kommunalt eller fylkeskommunalt tilbud."),"Bygg",sectorId(a.x,a.y));log(a.name+(target?" – utvidelse ferdig.":" ferdigstilt og åpnet for bruk."));if(p.unit)adminLog(p.unit,a.name+" åpnet for bruk.",0)
 }
}
function extensionPlan(a,dir,rows){let cells=assetCells(a),x0=Math.min(...cells.map(c=>c.x)),x1=Math.max(...cells.map(c=>c.x)),y0=Math.min(...cells.map(c=>c.y)),y1=Math.max(...cells.map(c=>c.y));let w=x1-x0+1,h=y1-y0+1;
 if(dir==="east")return rectangularCells(x1+1,y0,rows,h);if(dir==="west")return rectangularCells(x0-rows,y0,rows,h);if(dir==="north")return rectangularCells(x0,y0-rows,w,rows);return rectangularCells(x0,y1+1,w,rows);
}
function expandFacility(a,dir,rows,extra,pending=null){let cells=extensionPlan(a,dir,rows),full=[...assetCells(a),...cells];if(a.owner!=="municipal"||activeListing(a)||(!pending&&municipalProjects().some(p=>["building","paused"].includes(p.status)&&p.target===a.id))||full.length>64||!cells.every(c=>siteAvailable(c.x,c.y,null,a.type))||extra<1)return false;
 let cost=Math.max(1,buildCost(a.type,extra,a.quality)-TYPES[a.type].base*.65)+cells.length*(1+TYPES[a.type].base*.18);if(!spend(cost))return false;reserveCells(cells);
 if(pending){a.footprint=full;a.capacity+=extra;pending.cost+=cost;pending.due=Math.max(pending.due,state.month+constructionDuration(a.type,extra));for(let r of (a.rides||[]))r.due=Math.max(r.due,pending.due);}
 else municipalProjects().push({id:state.nextId++,target:a.id,kind:"extension",asset:{...a,footprint:full,capacity:a.capacity+extra},cells,cost,status:"building",start:state.month,due:state.month+constructionDuration(a.type,extra)});
 log(a.name+": utvidelse med "+cells.length+" ruter satt i gang.");return true}
function expansionDialog(a,pending=null){if(a.owner!=="municipal"||activeListing(a)){toast("Anlegget er ikke tilgjengelig for utvidelse.");return}
 form("Utvid "+a.name,selectField("Retning","direction",[["east","Øst (høyre)"],["west","Vest (venstre)"],["north","Nord (opp)"],["south","Sør (ned)"]],"east")+field("Ekstra rader / kolonner","rows",1,"number",1,4)+field("Ekstra kapasitet ("+TYPES[a.type].unit+")","extra",TYPES[a.type].capacity,"number",1,30000)+'<div class="notice" id="extensionEstimate"></div><p class="sub">Det er det samme anlegget og regnskapet. Nye ruter må være ledig land, og åpner først etter byggetiden.</p>',"Start utvidelse",f=>{if(!expandFacility(a,f.get("direction"),+f.get("rows"),+f.get("extra"),pending)){toast("Utvidelsen kan ikke gjennomføres: sjekk tomter, salg, byggeprosjekt og budsjett.");return}save();closeModal();render();toast("Utvidelsen er bestilt.")});
 let update=()=>{let cells=extensionPlan(a,$("#direction").value,+$("#rows").value||1),cost=Math.max(1,buildCost(a.type,+$("#extra").value||1,a.quality)-TYPES[a.type].base*.65)+cells.length*(1+TYPES[a.type].base*.18);$("#extensionEstimate").textContent=cells.length+" ekstra ruter · "+kr(cost)+" · "+(cells.every(c=>siteAvailable(c.x,c.y,null,a.type))?"ledig areal":"minst én rute er blokkert")};$("#entry").oninput=update;update()
}
function removeFacility(a){for(let c of assetCells(a))if(tile(c.x,c.y).asset===a.id)tile(c.x,c.y).asset=null;state.assets=state.assets.filter(b=>b.id!==a.id);for(let e of state.events.filter(e=>e.asset===a.id&&!e.resolved)){e.resolved=true;e.choice="Bygg revet"}for(let p of municipalProjects().filter(p=>p.status==="building"&&p.target===a.id))p.status="cancelled";let l=activeListing(a);if(l)l.status="cancelled"}
function projectsPanelLegacy(){let list=municipalProjects().filter(p=>p.status==="building");return '<section class="panel"><h2>Byggeprosjekter</h2>'+(list.length?list.map(p=>'<div class="grant-row"><div><b>'+esc(p.asset.name)+'</b><p>'+esc(TYPES[p.asset.type].name)+' · '+kr(p.cost)+' · åpner '+date({month:p.due})+'</p><div class="bar"><i style="width:'+clamp((state.month-p.start)/Math.max(1,p.due-p.start)*100,0,100)+'%"></i></div></div></div>').join(""):'<p class="sub">Ingen byggeprosjekter under arbeid.</p>')+'</section>'}
function publicProjectDialog(p){modal(p.asset.name,'<span class="pill warn">'+(p.kind==="relocate"?"Flytting · ":"")+(p.status==="paused"?"Pauset":"Under bygging")+'</span><div class="row"><span>'+(p.asset.owner==="private"?"Privat finansiering":"Investering betalt")+'</span><b>'+kr(p.cost)+'</b></div><div class="row"><span>Åpner</span><b>'+date({month:p.due})+'</b></div><div class="row"><span>Planlagt kapasitet</span><b>'+fmt(p.asset.capacity)+' '+TYPES[p.asset.type].unit+'</b></div><div class="row"><span>Tomtestørrelse</span><b>'+assetCells(p.asset).length+' ruter</b></div>'+tenderInfo(p)+projectControls08(p)+'<p>Ny kapasitet og inntekter kommer først ved ferdigstillelse.</p>'+(!["extension","relocate","capacity"].includes(p.kind)&&p.asset.owner==="municipal"&&BUSINESS[p.asset.type]?button("Utvid byggeprosjektet","expand-lots","primary")+(p.asset.type==="amusement"?button("Planlegg attraksjoner","rides"):""):""));hook(v=>{if(projectAction08(p,v))return;if(v==="expand-lots")expansionDialog(p.asset,p);if(v==="rides")parkRideDialog(p.asset,p)},$("#modalBody"))}
function extendedChallenges(v){
 const p=state.progress,q=utilityStatus(),r=railTotals(),lines=railState().lines.filter(l=>l.status==="open"&&railStats(l).valid),n=state.pop,
  bus=state.routes.filter(x=>transitStats(x).valid),venues=state.assets.filter(a=>BUSINESS[a.type]),built=municipalProjects().filter(x=>x.status==="complete").length,
  fs=(state.festivals||[]).filter(f=>f.complete),local=districtEffects(),profit=budget().net;
 const a=[
 ["pop60","Fra bygd til by","Innbyggere",n,60000,60,8],["pop100","Storbyen vokser","Innbyggere",n,100000,90,13],["pop200","Regional motor","Innbyggere",n,200000,140,22],
 ["road50","Veier til nye nabolag","Nye veiruter",v.roads,50,65,9],["road150","Sammenhengende kommune","Nye veiruter",v.roads,150,105,16],["zone100","Plass til flere","Nye regulerte ruter",v.zones,100,80,12],["zone300","Nye bysamfunn","Nye regulerte ruter",v.zones,300,120,18],
 ["bus5","Et godt bussnett","Aktive bussruter",v.routes,5,55,8],["bus10","Buss i alle retninger","Aktive bussruter",v.routes,10,75,11],["bus20","Regionalt kollektivnett","Aktive bussruter",v.routes,20,110,17],["stop20","Kort vei til bussen","Busstopp",v.stops,20,55,8],["stop50","Kollektivby","Busstopp",v.stops,50,90,13],
 ["riders20","La bilen stå","Passasjerreiser/mnd.",bus.reduce((n,x)=>n+transitStats(x).riders,0)+r.riders,20000,65,9],
 ["riders60","Kollektiv hverdag","Passasjerreiser/mnd.",bus.reduce((n,x)=>n+transitStats(x).riders,0)+r.riders,60000,110,16],
 ["bridge","Over fjorden","Aktive broer/tunneler",state.connections.filter(c=>c.active&&c.type!=="ferry").length,1,90,12],["islands3","Øykommunen","Aktive øyforbindelser",state.connections.filter(c=>c.active).length,3,105,16],
 ["tram","På skinner","Bybaner/trikker i drift",lines.filter(l=>l.type==="tram").length,1,120,18],["train","Jernbaneknutepunkt","Lokaltog i drift",lines.filter(l=>l.type==="train").length,1,140,22],["railgreen","Grønn mobilitet","Estimerte erstattede bilreiser/mnd.",r.carTrips,12000,100,16],
 ["waterworks","Trygt drikkevann","Vannverk",state.assets.filter(a=>a.type==="water").length,2,65,9],["sewer","Rent vannmiljø","Avløpsanlegg",state.assets.filter(a=>a.type==="sewer").length,2,70,10],["power","Lokal kraft","MW lokal produksjon",state.assets.filter(a=>a.type==="energy").reduce((n,a)=>n+a.capacity,0),60,85,13],
 ["school","Læringsbyen","Grunnskoler og ungdomsskoler",state.assets.filter(a=>["school","secondary"].includes(a.type)).reduce((n,a)=>n+Math.max(1,a.branches?.length||0),0),6,70,10],["youth","Gode oppvekstvilkår","Fritidsklubber",state.assets.filter(a=>a.type==="club").reduce((n,a)=>n+Math.max(1,a.branches?.length||0),0),4,70,10],["care","Trygg alderdom","Omsorgsplasser",state.assets.filter(a=>a.type==="care").reduce((n,a)=>n+a.capacity,0),500,85,12],
 ["park","Grønne møteplasser","Parker",state.assets.filter(a=>a.type==="park").length,5,65,9],["build5","Fra vedtak til virkelighet","Ferdigstilte nye offentlige prosjekter",built,5,60,9],["build20","Langsiktig utbygger","Ferdigstilte nye offentlige prosjekter",built,20,100,15],
 ["biz10","Næringsliv i utvikling","Virksomheter",venues.length,10,70,10],["biz25","Et variert sentrum","Virksomheter",venues.length,25,110,16],["tour15","Et reisemål å regne med","Turister/mnd.",v.visitors,15000,90,14],["tour35","Turistmagnet","Turister/mnd.",v.visitors,35000,130,20],
 ["destination","Destinasjonssamarbeid","Aktive destinasjonsselskaper",(state.partnerships||[]).filter(x=>x.active).length,1,65,9],["festival3","Arrangementsby","Fullførte arrangementsrapporter",fs.length,3,65,10],["festprofit","Bærekraftig arrangementsøkonomi","Arrangementsregnskap med positiv kommunal netto",fs.filter(f=>f.municipalNet>=f.investment).length,1,90,14],
 ["local3","Nært lokaldemokrati","Behandlede lokale saker",local.length,3,55,8],["grant10","Partnerskap med staten","Innvilgede tilskudd",v.grants,10,85,12],["trust90","Innbyggernes tillit","Tillit (%)",v.trust,90,85,12],
 ["land7","Kommunesammenslåing","Nye områder",v.land,7,100,16],["land15","Storregion","Nye områder",v.land,15,150,24],["elections3","Tre perioder med tillit","Vunne valg",v.elections,3,150,25],["surplus","Ansvarlig økonomi","Driftsoverskudd/mnd. (mill.)",Math.max(0,profit),12,80,12]
 ];
 return a.concat(regionalChallenges());
}

// Optional, reversible-before-confirmation rehabilitation of legacy street grids.
// No streets are removed automatically; preview is computed without mutating state.
function reviewStreetPlan(district,allowReroute=false){
 const roads=new Set(),protectedRoads=new Set(),removed=new Set(),reroutes=new Map(),segments=[];
 for(let k=0;k<W*H;k++){let p=point(k);if(roadUsable(p.x,p.y))roads.add(k)}
 const protect=p=>{if(p&&Number.isInteger(p.x)&&Number.isInteger(p.y))protectedRoads.add(cellKey(p))};
 for(let p of [...state.stops,...state.parking,...state.tolls])protect(p);
 for(let c of state.connections){for(let p of [c.a,c.b,...c.water]){protect(p);for(let n of neighbors(cellKey(p)))protectedRoads.add(n)}}
 for(let l of railState().lines)for(let p of [...(l.path||[]),...(l.stations||[])])protect(p);
 const adjustable=[];
 for(let r of state.routes){if(allowReroute&&r.managedBy==="traffic"&&r.path?.length>1&&r.path.every(p=>roads.has(cellKey(p))))adjustable.push(r);else for(let p of r.path||[])protect(p)}
 const pending=new Set(state.buildingApplications.filter(a=>["pending","approved","review"].includes(a.status)).map(cellKey));
 const isCandidate=k=>{let p=point(k),t=state.tiles[k];return roads.has(k)&&sectorId(p.x,p.y)===district&&t.road==="municipal"&&t.terrain!=="water"&&t.roadBuilt!==undefined&&t.roadOrigin!=="connection"&&t.roadOrigin!=="manual"&&!protectedRoads.has(k)&&!reservedAt(p.x,p.y)};
 function parallel(k,dx,dy){
  if(!roads.has(offsetCell(k,dx,dy))||!roads.has(offsetCell(k,-dx,-dy)))return 0;
  let score=0;
  for(let side of [-1,1])for(let d=1;d<=2;d++){let q=offsetCell(k,-dy*side*d,dx*side*d);if(q>=0&&roads.has(q)&&roads.has(offsetCell(q,dx,dy))&&roads.has(offsetCell(q,-dx,-dy)))score+=d===1?3:2}
  return score;
 }
 function routeVia(ids,net){
  const stops=ids.map(id=>state.stops.find(s=>s.id===id));if(stops.some(s=>!s))return null;
  let path=[];for(let i=1;i<stops.length;i++){let a=cellKey(stops[i-1]),b=cellKey(stops[i]);if(!net.has(a)||!net.has(b))return null;
   const q=[a],prev=new Map([[a,-1]]);for(let j=0;j<q.length&&!prev.has(b);j++)for(let n of neighbors(q[j]))if(net.has(n)&&!prev.has(n)){q.push(n);prev.set(n,q[j])}
   if(!prev.has(b))return null;let part=[];for(let k=b;k!==-1;k=prev.get(k))part.push(point(k));part.reverse();path.push(...(i===1?part:part.slice(1)));
  }return path;
 }
 function attempt(path){
  if(!path.length||path.some(k=>!isCandidate(k)))return false;
  const cut=new Set(path),net=new Set(roads);for(let k of cut)net.delete(k);
  const border=new Set();
  for(let k of cut)for(let n of neighbors(k))if(!cut.has(n)){
   if(net.has(n)){border.add(n);continue}
   let t=state.tiles[n],p=point(n);if((t.asset||t.zone||pending.has(n)||reservedAt(p.x,p.y))&&neighbors(n).some(j=>roads.has(j))&&!neighbors(n).some(j=>net.has(j)))return false;
  }
  // Remove only genuine redundant links: every remaining adjacent road stays
  // connected via a different path; no road spur may be left isolated.
  if(border.size<2)return false;
  const remaining=new Set(border),q=[border.values().next().value],seen=new Set(q);remaining.delete(q[0]);
  for(let i=0;i<q.length&&remaining.size;i++)for(let n of neighbors(q[i]))if(net.has(n)&&!seen.has(n)){q.push(n);seen.add(n);remaining.delete(n)}
  if(remaining.size)return false;
  let nextRoutes=[];
  for(let r of adjustable){let old=reroutes.get(r.id)||r.path;if(!old.some(p=>cut.has(cellKey(p))))continue;let path=routeVia(r.stops,net);if(!path||path.length>Math.max(r.path.length+4,r.path.length*1.35))return false;nextRoutes.push([r.id,path])}
  for(let k of cut){roads.delete(k);removed.add(k)}
  for(let [id,path] of nextRoutes)reroutes.set(id,path);
  segments.push([...cut]);return true;
 }
 // Prefer consecutive parallel street segments across the same row/column.
 // Re-evaluate after each cut, so the other street is never cut as well.
 const lines=new Map();
 for(let k of roads)if(isCandidate(k))for(let axis of [0,1]){
  let dx=axis?0:1,dy=axis?1:0,score=parallel(k,dx,dy);if(!score)continue;
  let p=point(k),key=axis+":"+(axis?p.x:p.y),line=lines.get(key);if(!line)lines.set(key,line={axis,cells:[],score:0});line.cells.push(k);line.score+=score;
 }
 for(let line of [...lines.values()].sort((a,b)=>b.score-a.score)){
  let dx=line.axis?0:1,dy=line.axis?1:0,run=[];
  for(let k of line.cells.sort((a,b)=>a-b)){
   if(!isCandidate(k)||!parallel(k,dx,dy)){if(run.length)flush();continue}
   if(run.length&&offsetCell(run.at(-1),dx,dy)!==k)flush();
   run.push(k);
  }if(run.length)flush();
  function flush(){
   if(removed.size>=70){run=[];return}
   // At crossroads a whole corridor may be unsafe; retry short connected pieces.
   if(run.length<=70-removed.size&&!attempt(run)){
    for(let k of run)if(removed.size<70&&isCandidate(k)&&parallel(k,dx,dy))attempt([k])
   }run=[];
  }
 }
 return {district,allowReroute,tiles:[...removed].sort((a,b)=>a-b),segments,reroutes:[...reroutes],cost:removed.size*.3,month:state.month};
}
function roadReviewPanel(){return '<section class="panel"><h3>Veinett og bystruktur</h3><p class="sub">Få et forslag til opprydding av overflødige, tettliggende veier som tidligere ble bygd automatisk. Ingen veier fjernes uten ditt vedtak.</p><div class="row"><span>Prioritert utbyggingsbydel</span><b>'+esc(state.districts[infraState().roadPriorityDistrict]||"Automatisk etter behov")+'</b></div><div class="actions">'+button("Foreslå opprydding","review-roads","primary")+button("Prioriter annen bydel","road-priority")+'</div></section>'}
function roadReviewStart(){
 const opts=SECTORS.filter(s=>state.progress.unlocked.includes(s.id)).map(s=>[s.id,esc(state.districts[s.id]||s.name)]);
 form("Gjennomgå gamle veier",selectField("Bydel","district",opts,opts[0]?.[0])+check("Tillat omlegging av automatiske bussruter (samme stopp)","reroute",true)+'<p class="sub">Gjennomgangen beskytter bygninger, adkomst, busstopp, manuelle bussruter, bane, bomstasjoner, parkering og øyforbindelser. Eldre automatisk registrerte veier kan vurderes for fjerning.</p>',"Lag forslag",f=>roadReviewDialog(reviewStreetPlan(String(f.get("district")),f.has("reroute"))));
}
function roadReviewMap(plan){
 const s=SECTORS.find(s=>s.id===plan.district);if(!s)return "";
 const removed=new Set(plan.tiles);let cells=[];
 for(let y=s.y*SECTOR;y<(s.y+1)*SECTOR;y++)for(let x=s.x*SECTOR;x<(s.x+1)*SECTOR;x++){let t=tile(x,y),k=y*W+x;cells.push('<span style="aspect-ratio:1;background:'+(removed.has(k)?"#e58b43":t.terrain==="water"?"#83b9c9":t.road?"#52636a":t.asset?"#bba38a":t.zone?"#a4b58a":"#b7d18e")+'"></span>')}
 return '<div style="display:grid;grid-template-columns:repeat(18,1fr);gap:1px;background:#d8e5e4;padding:2px;border-radius:6px;overflow:hidden;max-width:360px;margin:12px auto">'+cells.join("")+'</div><p class="sub">Oransje = foreslått fjernet · mørk grå = beholdt vei</p>';
}
function roadReviewDialog(plan){
 const title=state.districts[plan.district]||SECTORS.find(s=>s.id===plan.district)?.name||"Bydelen";
 modal("Veiplan: "+title,roadReviewMap(plan)+'<div class="row"><span>Veiruter som kan fjernes</span><b>'+plan.tiles.length+'</b></div><div class="row"><span>Busser lagt om med samme stopp</span><b>'+plan.reroutes.length+' linjer</b></div><div class="row"><span>Riving og tilbakeføring</span><b>'+kr(plan.cost)+'</b></div>'+(!plan.tiles.length?'<p class="sub">Fant ingen trygt fjernbare, overflødige veier. Det kan være nødvendig med manuell omlegging hvis nesten alle gatene har viktige funksjoner.</p>':'<p class="sub">Alle eksisterende bygninger og stopp beholdes. Gatene som fjernes blir tilbakeført til ledig grønt areal. Bare du bestemmer om planen skal gjennomføres.</p>')+'<div class="actions">'+(plan.tiles.length?button("Godkjenn opprydding","approve-road-review","primary"):"")+button("Velg annen bydel","select-road-review")+'</div>');
 hook(v=>{if(v==="select-road-review"){roadReviewStart();return}
  const fresh=reviewStreetPlan(plan.district,plan.allowReroute);
  if(JSON.stringify(fresh.tiles)!==JSON.stringify(plan.tiles)||JSON.stringify(fresh.reroutes)!==JSON.stringify(plan.reroutes)){toast("Kartet har endret seg, vurder det oppdaterte forslaget.");roadReviewDialog(fresh);return}
  if(!applyRoadReview(fresh)){toast("Ikke nok investeringsmidler.");return}
  save();closeModal();render();toast("Veinettet er ryddet opp i "+title+".");
 },$("#modalBody"))
}
function applyRoadReview(plan){
 if(!plan.tiles.length)return false;
 if(!spend(plan.cost))return false;
 for(let k of plan.tiles){let t=state.tiles[k];t.road=null;t.terrain="grass";delete t.roadBuilt;delete t.roadOrigin}
 for(let [id,path] of plan.reroutes){let r=state.routes.find(x=>x.id===id);if(r)r.path=path}cleanupRoadFurniture();
 adminLog("traffic","Opprydding i "+(state.districts[plan.district]||plan.district)+": "+plan.tiles.length+" overflødige veiruter fjernet, "+plan.reroutes.length+" busslinjer lagt om",plan.cost);return true;
}

function roadPriorityDialog(){
 let opts=[["auto","Automatisk etter lokalt behov"],...SECTORS.filter(s=>state.progress.unlocked.includes(s.id)).map(s=>[s.id,esc(state.districts[s.id]||s.name)])];
 form("Prioriter veiutbygging",selectField("Utbyggingsområde","district",opts,infraState().roadPriorityDistrict||"auto")+'<p class="sub">Direktøren prioriterer nyttige tiltak i bydelen, men skal ikke bygge tett eller uten behov. På øyer må det finnes et veinett eller en egnet forbindelse.</p>',"Vedta prioritering",f=>{infraState().roadPriorityDistrict=String(f.get("district"));runTransport(true);save();closeModal();render();toast("Ny områdeprioritering vedtatt.")});
}

// Local employment and municipal commercial portfolio.
function laborState(s=state){if(!s.labor){let built=s.tiles.reduce((n,t)=>n+(t.level||0)*(t.zone==="commercial"?67:t.zone==="industry"?94:0),0),staff=s.assets.reduce((n,a)=>n+(a.ops?.staff||0),0),base=Math.round(Math.max(s.progress.base.pop*.36,s.pop*.52*.91-built-staff));s.labor={history:[],monthsHigh:0,last:null,baseJobs:base}}s.labor.baseJobs??=Math.round(s.progress.base.pop*.36);return s.labor}
function laborMarket(){
 let districts=Object.fromEntries(SECTORS.filter(q=>isOpen(q.x*SECTOR,q.y*SECTOR)).map(q=>[q.id,{id:q.id,homes:0,jobs:0,workers:0}])),homes=0,commercial=0,industry=0;
 for(let k=0;k<state.tiles.length;k++){const t=state.tiles[k];if(!t.zone||!t.level)continue;let d=districts[sectorId(k%W,Math.floor(k/W))];if(!d)continue;
 if(t.zone==="residential"){d.homes+=t.level;homes+=t.level}
 if(t.zone==="commercial"){let n=t.level*67;d.jobs+=n;commercial+=n}
 if(t.zone==="industry"){let n=t.level*94;d.jobs+=n;industry+=n}}
 let structural=Math.round(laborState().baseJobs*(.85+.15*marketFactor10())),publicJobs=0,venueJobs=0;
 for(let a of state.assets){let n=a.bankrupt||(a.owner==="private"&&a.business?.open===false)?0:Math.round(assetOps(a).staff+(a.business?.open===false?0:parkStats(a).staff)),d=districts[sectorId(a.x,a.y)];if(d){d.jobs+=n;let h=housingLevel(a);d.homes+=h;homes+=h}if(BUSINESS[a.type]||a.owner==="private")venueJobs+=n;else publicJobs+=n}
 for(let j of [...localGrantJobs09(),...mallJobs10()]){let d=districts[j.id];if(d){d.jobs+=j.jobs;venueJobs+=j.jobs}}
 let busJobs=state.routes.filter(r=>r.active).reduce((n,r)=>n+r.buses*2,0);
 let workforce=Math.round(state.pop*.52);
 let weighted=Object.values(districts).reduce((n,d)=>n+d.homes*regionWeight(d.id),0);for(let d of Object.values(districts)){d.population=Math.round(state.pop*d.homes*regionWeight(d.id)/Math.max(1,weighted));d.workers=Math.round(workforce*d.homes*regionWeight(d.id)/Math.max(1,weighted));d.jobs=Math.round(d.jobs+structural*regionBaseShare(d.id,d.homes,homes));d.gap=Math.max(0,d.workers-d.jobs)}
 let jobs=structural+commercial+industry+publicJobs+venueJobs+busJobs,unemployed=Math.min(workforce,Math.max(Math.round(workforce*.025),workforce-jobs)),rate=unemployed/Math.max(1,workforce),vacancies=Math.max(0,jobs-(workforce-unemployed)),welfare=Math.round(unemployed*.30),cost=welfare*.0035;
 return regionalLabor({workforce,jobs,unemployed,rate,vacancies,welfare,cost,publicJobs,venueJobs,commercial,industry,structural,districts:Object.values(districts).filter(d=>d.homes||d.jobs).sort((a,b)=>b.gap-a.gap)});
}
function updateLabor(m){let l=laborState();l.monthsHigh=m.rate>.07?l.monthsHigh+1:Math.max(0,l.monthsHigh-2);let departures=Math.round(m.unemployed*clamp((m.rate-.055)*.13,0,.018)*Math.min(1,l.monthsHigh/4));if(departures>0&&state.month%3===0)log("Arbeidsmarked: "+fmt(departures)+" innbyggere flytter for å finne jobb. "+fmt(m.welfare)+" mottar kommunal sosialhjelp i spillmodellen.");l.last={month:state.month,rate:m.rate,unemployed:m.unemployed,jobs:m.jobs,welfare:m.welfare,cost:m.cost,departures};l.history.push(l.last);l.history=l.history.slice(-48);return departures}
function laborPanel(){let m=laborMarket(),last=laborState().last;return '<section class="panel"><h2>Arbeidsmarked og NAV</h2><div class="business-stats"><div><small>Arbeidsledighet</small><strong class="'+(m.rate>.07?"bad":"good")+'">'+dec(m.rate*100)+' %</strong></div><div><small>Arbeidsledige</small><strong>'+fmt(m.unemployed)+'</strong></div><div><small>Arbeidsstyrke</small><strong>'+fmt(m.workforce)+'</strong></div><div><small>Arbeidsplasser</small><strong>'+fmt(m.jobs)+'</strong></div><div><small>Ledige stillinger (anslag)</small><strong>'+fmt(m.vacancies)+'</strong></div><div><small>Kommunal sosialhjelp</small><strong>'+kr(m.cost)+'/mnd</strong></div></div><p>'+fmt(m.welfare)+' mottar kommunal økonomisk sosialhjelp i modellen. Ved langvarig høy ledighet søker folk jobb utenfor kommunen og flytter. '+(last?'Sist måned flyttet '+fmt(last.departures)+' av denne årsaken.':'')+'</p><div class="row"><span>Handel, kontor og industri</span><b>'+fmt(m.commercial+m.industry)+'</b></div><div class="row"><span>Virksomheter og turisttilbud</span><b>'+fmt(m.venueJobs)+'</b></div><div class="row"><span>Offentlige bygg</span><b>'+fmt(m.publicJobs)+'</b></div><div class="row"><span>Øvrig lokalt arbeidsliv (grunnmodell)</span><b>'+fmt(m.structural)+'</b></div><p class="sub">Simulerte anslag – ikke faktiske NAV-regler. Folk kan pendle mellom bydelene. Reguler næring og industri, eller gi økonomi og næring mandat til å legge til rette for nye arbeidsplasser.</p><h3>Bydelenes arbeidsplassbalanse</h3>'+m.districts.map(d=>'<div class="grant-row"><div><b>'+esc(state.districts[d.id]||d.id)+'</b><p>'+fmt(d.workers)+' i arbeidsstyrken · '+fmt(d.jobs)+' lokale jobber</p></div><span class="pill '+(d.gap>0?"warn":"good")+'">'+(d.gap>0?"Mangler "+fmt(d.gap):"Jobboverskudd")+'</span></div>').join("")+'</section>'}
function laborDevelopment(){let u=state.admin.units.economy;if(!u.auto||u.priority==="savings")return;let m=laborMarket();if(m.rate<.055&&!growthMandate(u))return;let want=growthMandate(u)?(u.priority==="extreme"?8:4):2;let ready=state.tiles.filter(t=>["commercial","industry"].includes(t.zone)&&!t.level).length;if(ready>=want*3)return;
 let sites=[];for(let k=0;k<state.tiles.length;k++){let t=state.tiles[k];if(t.zone||t.asset||t.road||!campusAllows(k%W,Math.floor(k/W),null)||!landPassable(k)||!neighbors(k).some(j=>state.tiles[j].road&&state.tiles[j].terrain!=="water"))continue;let p=point(k),d=m.districts.find(d=>d.id===sectorId(p.x,p.y));sites.push({k,score:(d?.gap||0)+rng()*300})}
 sites.sort((a,b)=>b.score-a.score);let n=0;for(let {k} of sites.slice(0,want)){if(!unitSpend("economy",.18))break;let t=state.tiles[k];t.zone=n%3===2?"industry":"commercial";t.level=0;t.terrain="grass";n++}
 if(n)adminLog("economy","Regulert "+n+" nærings- og industritomter for å skape arbeidsplasser. Private må bygge før arbeidsplassene oppstår.",n*.18)
}
const COMMERCIAL_DIRECTORS=[
 {id:"finance",name:"Lars Hovden",skill:"Økonomi og effektivisering",salary:1.65,finance:95,marketing:62,service:66},
 {id:"growth",name:"Nora Bergli",skill:"Markedsføring og vekst",salary:1.45,finance:70,marketing:96,service:73},
 {id:"service",name:"Sofie Viken",skill:"Kultur og kvalitet",salary:1.20,finance:62,marketing:74,service:96},
 {id:"balanced",name:"Anders Lund",skill:"Balansert ledelse",salary:1.05,finance:80,marketing:80,service:80}
];
function marketState(s=state){s.market??={director:null,auto:false,mandate:"profit",listings:[],history:[]};return s.market}
function commercialDirector(){return COMMERCIAL_DIRECTORS.find(d=>d.id===marketState().director)}
function directorCost(){return (commercialDirector()?.salary||0)/12}
function activeListing(a){return marketState().listings.find(l=>l.asset===a.id&&l.status==="open")}
function saleValuation(a){let p=venueForecast(a),base=areaCost(a.type,a.capacity,a.quality,a.underground,assetCells(a).length),assetValue=base*(.32+.36*a.condition/100);return Math.max(.1,assetValue+clamp(p.net*24,-assetValue*.55,assetValue*.45))}
function createListing(a,asking,months,guarantee){if(a.owner!=="municipal"||!BUSINESS[a.type]||activeListing(a)||municipalProjects().some(p=>["building","paused"].includes(p.status)&&p.target===a.id)||asking<0)return null;let l={id:state.nextId++,asset:a.id,asking,opened:state.month,due:state.month+months,guarantee,offers:[],status:"open"};marketState().listings.push(l);log(a.name+" lagt ut for salg.");return l}
const BUYERS=[["Fjord Invest AS","finance"],["Nordkyst Drift AS","balanced"],["Horisont Opplevelser AS","growth"],["Vestland Kulturdrift AS","service"],["Sørvik Næring AS","finance"]];
function updateListings(){for(let l of marketState().listings.filter(l=>l.status==="open")){let a=byId(l.asset);if(!a||a.owner!=="municipal"){l.status="cancelled";continue}if(state.month>l.due+6){l.status="expired";log(a.name+": salgsrunden utløp uten vedtak.");continue}if(state.month<=l.opened||state.month>l.due)continue;
 let value=saleValuation(a),possible=BUYERS.filter(b=>!l.offers.some(o=>o.buyer===b[0]));if(!possible.length)continue;
 let count=state.month===l.due?2:1;for(let i=0;i<count&&possible.length;i++){let b=possible.splice(Math.floor(rng()*possible.length),1)[0],amount=Math.round(value*(.75+rng()*.48)*(1-Math.min(.18,l.guarantee*.003))*10)/10;if(amount>=l.asking*.65&&amount>.05){l.offers.push({id:state.nextId++,buyer:b[0],strategy:b[1],amount,month:state.month});log("Bud på "+a.name+": "+kr(amount)+" fra "+b[0]+".")}}
 }}
function acceptSale(l,o){let a=byId(l.asset);if(!a||a.owner!=="municipal"||l.status!=="open"||state.month<l.due||state.month>l.due+6||!l.offers.includes(o))return false;l.status="sold";l.accepted=o.id;l.soldMonth=state.month;a.owner="private";a.privateOwner=o.buyer;a.privateStrategy=o.strategy;a.guaranteeUntil=state.month+l.guarantee;a.delegatedBusiness=false;state.cash+=o.amount;state.fiscal.saleCredit=(state.fiscal.saleCredit||0)+o.amount;for(let e of state.events.filter(e=>!e.resolved&&e.asset===a.id)){e.resolved=true;e.choice="Privat eier overtar ansvaret"}log(a.name+" solgt til "+o.buyer+" for "+kr(o.amount)+".");return true}
function saleDialog(a){if(a.owner!=="municipal")return;let l=activeListing(a);if(!l){form("Legg ut "+a.name+" for salg",field("Prisantydning (mill. kr)","asking",Math.round(saleValuation(a)*10)/10,"number",0,100000,.1)+field("Budrunde (måneder)","months",3,"number",2,6)+selectField("Krav om fortsatt drift","guarantee",[[0,"Ingen garanti"],[12,"1 år"],[24,"2 år"],[36,"3 år"]],"24")+'<p class="sub">Private aktører vurderer beliggenhet, kapasitet, tilstand og lønnsomhet. Du må selv godta et bud. Salget gir kommunen engangsinntekt; fremtidige inntekter og utgifter tilhører kjøperen.</p>',"Legg ut for salg",f=>{if(!createListing(a,+f.get("asking"),+f.get("months"),+f.get("guarantee"))){toast("Kan ikke selge under utvidelse eller pågående salg.");return}save();saleDialog(a);render()});return}
 modal("Budrunde – "+a.name,'<div class="row"><span>Prisantydning</span><b>'+kr(l.asking)+'</b></div><div class="row"><span>Budfrist</span><b>'+date({month:l.due})+'</b></div><div class="row"><span>Driftsgaranti</span><b>'+l.guarantee+' mnd.</b></div>'+([...l.offers].sort((a,b)=>b.amount-a.amount).map(o=>'<div class="grant-row"><div><b>'+esc(o.buyer)+'</b><p>'+kr(o.amount)+'</p></div>'+(state.month>=l.due?button("Vurder bud","offer-"+o.id):'<span class="pill">Mottatt</span>')+'</div>').join("")||'<p>Ingen bud mottatt ennå. La spilltiden gå.</p>')+'<p class="sub">Bud kan aksepteres etter fristen og i seks måneder. Du kan avslå alle bud.</p>'+button("Avbryt salg","cancel-sale","danger"));hook(v=>{if(v==="cancel-sale"){l.status="cancelled";save();openBusiness(a);render();return}let o=l.offers.find(o=>o.id===+v.slice(6));if(!o)return;modal("Godta bud?",'<p>'+esc(o.buyer)+' overtar '+esc(a.name)+' for <b>'+kr(o.amount)+'</b>. Du mister direkte kontroll, men bygget, arbeidsplassene og turisttilbudet blir i byen.</p>'+button("Bekreft salg","accept-sale","primary")+button("Tilbake","back"));hook(v=>{if(v==="back")saleDialog(a);else if(acceptSale(l,o)){save();openBusiness(a);render();toast("Virksomheten er solgt.")}},$("#modalBody"))},$("#modalBody"))
}
function optimizeVenue(a,d,mandate,tour,loc){let original=venueForecast(a,tour,loc),c=businessConfig(a),ops=assetOps(a),b=BUSINESS[a.type];if(!c.open)return null;
 let current={...a,business:{...c},ops:{...ops}},best=original;let score=p=>p.net+(mandate==="growth"?p.visits*b.reference/1e6*.25:mandate==="quality"?p.visits*b.reference/1e6*.12:0);let test=(price,staff,days,marketing,quality)=>{let copy={...current,business:{...current.business,price,staff,days,marketing,quality},ops:{...current.ops,staff}};let p=venueForecast(copy,tour,loc);if(score(p)>score(best)+.0001&&(mandate!=="quality"||p.visits>=original.visits*.85)){current=copy;best=p}};
 let prices=[.82,.92,1,1.1,1.20],staffs=[Math.max(1,Math.floor(ops.staff*(d.finance>85?.60:.75))),Math.max(1,Math.round(ops.staff*.87)),ops.staff,Math.min(businessStaffLimit(a),Math.ceil(ops.staff*1.15))],days=[Math.max(8,c.days-3),c.days,Math.min(31,c.days+2)],marketing=[0,c.marketing,Math.min(.15,c.marketing+.02+(d.marketing>90?.025:0))];
 for(let price of prices)for(let staff of staffs)test(Math.round(clamp(c.price*price,b.reference*.5,b.reference*2.5)),staff,c.days,c.marketing,c.quality);
 for(let day of days)for(let m of marketing)test(current.business.price,current.ops.staff,day,m,mandate==="quality"?Math.min(100,c.quality+3):c.quality);
 if(score(best)<=score(original)+.0001)return null;current.ops.budget=Math.max(.3,Math.ceil(best.cost*12*1.12*10)/10);let after=venueForecast(current,tour,loc);if(score(after)<score(original))return null;return {current,before:original,after}}
function manageBusinesses(){let m=marketState(),d=commercialDirector(),tour=tourismForecast();let gained=0,changed=0;
 for(let a of state.assets.filter(a=>BUSINESS[a.type])){let privateOwn=a.owner==="private",director=privateOwn?COMMERCIAL_DIRECTORS.find(v=>v.id===a.privateStrategy)||COMMERCIAL_DIRECTORS[3]:d;if(!director||(!privateOwn&&(!m.auto||a.owner!=="municipal"||a.delegatedBusiness===false)))continue;
 let plan=optimizeVenue(a,director,privateOwn?"profit":m.mandate,tour,businessLocation(a));if(plan){let old=assetOps(a).staff;Object.assign(a.business,plan.current.business);Object.assign(a.ops,plan.current.ops);a.ops.auto=false;a.lastDirector={month:state.month,before:plan.before.net,after:plan.after.net,staffBefore:old,staffAfter:a.ops.staff,price:a.business.price};if(!privateOwn){gained+=plan.after.net-plan.before.net;changed++}}
 if(privateOwn){a.age+=1/12;let p=venueForecast(a,tour);a.condition=clamp(a.condition+(p.net>0?.12:-.22),20,100)}
 }
 if(changed){m.history.unshift({month:state.month,changed,gained});m.history=m.history.slice(0,24);log(d.name+" justerte "+changed+" virksomheter. Endret prognose: "+money(gained)+"/mnd.")}
}
function portfolioPanel(){let d=commercialDirector(),m=marketState(),rows=businessSummary().rows.filter(r=>r.a.owner==="municipal"),net=rows.reduce((n,r)=>n+r.net,0)-directorCost();return '<section class="panel"><h2>Kommunale virksomheter</h2><div class="row"><span>Kommunens netto inkl. direktørlønn</span><b class="'+(net<0?"bad":"good")+'">'+money(net)+'/mnd</b></div><div class="row"><span>Virksomhetsdirektør</span><b>'+esc(d?.name||"Ingen ansatt")+'</b></div><div class="row"><span>Automatisk drift</span><b>'+(m.auto&&d?"På":"Av")+'</b></div><div class="actions">'+button("Ansett direktør / mandat","portfolio","primary")+'</div><p class="sub">Åpne en virksomhet for å selge, utvide eller velge manuell drift.</p>'+(m.history[0]?'<p>Siste direktørvurdering: '+m.history[0].changed+' endringer · '+money(m.history[0].gained)+' endret månedsprognose.</p>':'')+'</section>'}
function portfolioDialog(){let m=marketState();form("Virksomhetsdirektør",selectField("Ansett eller erstatt direktør","director",[["","Ingen ansatt"],...COMMERCIAL_DIRECTORS.map(d=>[d.id,d.name+" · "+d.skill+" · "+kr(d.salary)+"/år"])],m.director||"")+selectField("Mandat","mandate",[["profit","Lønnsomhet"],["growth","Vekst og besøk"],["quality","Kvalitet og tilgjengelighet"]],m.mandate)+check("La direktøren justere delegerte virksomheter månedlig","auto",m.auto)+'<p>Direktøren vurderer faktiske priser, ansatte, åpningstid og markedsføring; ingen garantert fortjeneste. Manuelt styrte virksomheter kan unntas.</p>',"Vedta",f=>{m.director=f.get("director")||null;m.mandate=f.get("mandate");m.auto=f.has("auto")&&!!m.director;log("Virksomhetsdirektør: "+(commercialDirector()?.name||"ingen")+"; mandat "+m.mandate+".");save();closeModal();render()})}

const PARK_RIDES=[
 {id:"carousel",name:"Klassisk karusell",cost:3.5,months:4,appeal:5,capacity:80,space:1,staff:1,upkeep:.025},
 {id:"wheel",name:"Pariserhjul",cost:14,months:9,appeal:12,capacity:170,space:2,staff:2,upkeep:.07},
 {id:"family",name:"Familiebane",cost:11,months:7,appeal:10,capacity:190,space:2,staff:2,upkeep:.055},
 {id:"coaster",name:"Stor berg-og-dal-bane",cost:65,months:18,appeal:32,capacity:450,space:5,staff:6,upkeep:.20},
 {id:"water",name:"Vannattraksjon",cost:38,months:13,appeal:22,capacity:320,space:4,staff:4,upkeep:.14},
 {id:"drop",name:"Fritt fall-tårn",cost:23,months:10,appeal:18,capacity:260,space:3,staff:3,upkeep:.095},
 {id:"play",name:"Lekeland og familieområde",cost:6,months:5,appeal:8,capacity:140,space:1,staff:2,upkeep:.040},
 {id:"show",name:"Utendørs scene",cost:9,months:5,appeal:9,capacity:180,space:2,staff:2,upkeep:.055}
];
function rideList(a){return a.rides??=[]}
function parkStats(a){if(a.type!=="amusement")return {appeal:0,capacity:0,staff:0,upkeep:0,space:0,total:0};let c={appeal:0,capacity:0,staff:0,upkeep:0,space:0,total:assetCells(a).length*3};for(let r of rideList(a)){let d=PARK_RIDES.find(d=>d.id===r.type);if(!d)continue;c.space+=d.space;if(r.due<=state.month){for(let k of ["appeal","capacity","staff","upkeep"])c[k]+=d[k]}}return c}
function addParkRide(a,type,pending=null){let d=PARK_RIDES.find(d=>d.id===type),q=parkStats(a);if(!d||a.type!=="amusement"||a.owner!=="municipal"||activeListing(a)||q.space+d.space>q.total||!spend(d.cost))return false;rideList(a).push({id:state.nextId++,type:d.id,due:Math.max(pending?.due||0,state.month+d.months),start:state.month,announced:false});log(a.name+": "+d.name+" under bygging for "+kr(d.cost));return true}
function finishParkRides(){for(let a of state.assets.filter(a=>a.type==="amusement"))for(let r of rideList(a))if(!r.announced&&r.due<=state.month){r.announced=true;log(a.name+": "+PARK_RIDES.find(d=>d.id===r.type)?.name+" åpnet!")}}
function parkRideDialog(a,pending=null){let q=parkStats(a);modal("Attraksjoner – "+a.name,'<div class="row"><span>Areal brukt</span><b>'+q.space+' / '+q.total+' attraksjonsplasser</b></div><div class="row"><span>Attraktivitet fra åpne attraksjoner</span><b>+'+q.appeal+'</b></div><div class="row"><span>Ekstra kapasitet / dag</span><b>+'+fmt(q.capacity)+'</b></div><p class="sub">Større anlegg har plass til flere attraksjoner. Driftskostnad og bemanning kommer i tillegg når attraksjoner åpner.</p><h3>Parkens attraksjoner</h3>'+(rideList(a).map(r=>{let d=PARK_RIDES.find(d=>d.id===r.type);return '<div class="grant-row"><div><b>'+esc(d?.name||r.type)+'</b><p>'+(r.due<=state.month&&!pending?'Åpen':'Åpner '+date({month:r.due}))+'</p></div><span class="pill">'+(r.due<=state.month&&!pending?'I drift':'Bygging')+'</span></div>'}).join("")||'<p>Ingen ekstra attraksjoner ennå.</p>')+(a.owner==="municipal"?'<h3>Invester i ny attraksjon</h3>'+PARK_RIDES.map(d=>'<div class="grant-row"><div><b>'+esc(d.name)+'</b><p>'+kr(d.cost)+' · '+d.months+' mnd. · '+d.space+' plasser</p><p>+'+d.appeal+' attraktivitet · +'+fmt(d.capacity)+' kapasitet/dag</p><small>Drift inkl. lønn '+money(d.upkeep+d.staff*.047)+'/mnd.</small></div>'+(q.space+d.space<=q.total?button("Bygg","ride-"+d.id):'<span class="pill warn">Mangler plass</span>')+'</div>').join("")+button("Utvid parken","expand-lots"):"") );hook(v=>{if(v==="expand-lots"){expansionDialog(a,pending);return}if(v.startsWith("ride-")&&addParkRide(a,v.slice(5),pending)){save();parkRideDialog(a,pending);render()}},$("#modalBody"))}

function fleetExpansion(){return fleet08()}
function projectsPanel(){return projectsPanel08()}
