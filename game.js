"use strict";
const $=s=>document.querySelector(s), fmt=n=>Math.round(n).toLocaleString("nb-NO"), dec=n=>Number(n).toLocaleString("nb-NO",{maximumFractionDigits:1}), kr=n=>dec(n)+" mill. kr", clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const KEY="kommune-norge-v1", SLOTS=KEY+"-slots", ACTIVE=KEY+"-active";
let slot=Number(localStorage.getItem(ACTIVE)||0), state, tab="map", selected=null, tool="inspect", zoom=1, pan={x:0,y:0}, timer=null, canvas, matrix, toastTimer, category=null, facilityType=null, preview=null, undoSnapshot=null, undoMonth=-1, mapReady=false, viewInitialized=false;
const rand=(x,y)=>{const v=Math.sin(x*112.33+y*71.7)*43758.5453;return v-Math.floor(v)};
function date(s=state){return MONTHS[s.month%12]+" "+(2027+Math.floor(s.month/12))}
function tile(x,y){return state.tiles[y*W+x]}
function byId(id){return state.assets.find(a=>a.id===id)}
function reservedAt(x,y){return state.permits.some(p=>p.status==="pending"&&p.kind!=="toll"&&(p.kind==="road-route"?p.points.some(q=>q.x===x&&q.y===y):p.x===x&&p.y===y))}
function initial(mode="city",name="Solvik kommune"){
 const s={schema:1,name,mode,month:0,cash:mode==="city"?480:mode==="rural"?95:160,debt:mode==="city"?1180:80,pop:mode==="city"?48500:mode==="rural"?3600:800,satisfaction:66,tax:11.5,maintenance:1,tiles:[],assets:[],tolls:[],parking:[],applications:[],permits:[],events:[],history:[],log:[],nextId:1,seed:88741,government:true,lastBudget:null};
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const coast=24+Math.round(1.8*Math.sin(y/3.7))-(y>16?Math.round((y-16)*.9):0), water=x>=coast|| (y>19&&x>14&&x>15+Math.sin(y)*2) ||(y<6&&x===19+Math.round(Math.sin(y*.7)*1.1));
  s.tiles.push({terrain:water?"water":rand(x,y)>.71?"forest":"grass",road:null,zone:null,level:0,asset:null});
 }
 const at=(x,y)=>s.tiles[y*W+x], road=(x,y,t="municipal")=>{const a=at(x,y);a.road=t;a.terrain="grass";a.zone=null},zone=(x,y,z)=>{let a=at(x,y);if(a.terrain!=="water"&&!a.road&&!a.asset){a.zone=z;a.level=1+Math.floor(rand(x,y)*3);a.terrain="grass"}};
 const asset=(x,y,type,name,capacity,condition=80,extra={})=>{const a=at(x,y);a.terrain="grass";a.road=null;a.zone=null;const id=s.nextId++;a.asset=id;s.assets.push({id,x,y,type,name,capacity,condition,age:Math.round((100-condition)*.65),quality:"normal",rate:28,occupancy:65,maintenance:1,owner:"municipal",...extra})};
 if(mode==="city"){
  for(let x=2;x<=23;x++){road(x,10,x<9?"county":"municipal");road(x,16);if(x>9&&x<22)road(x,5,"county")}
  for(let y=2;y<20;y++){road(7,y,"county");road(13,y);if(y>6)road(19,y,"municipal");if(y<11)road(22,y,"state")}
  for(let x=10;x<=21;x++){road(x,7);road(x,13)}
  for(let y=6;y<17;y++)for(let x=9;x<23;x++){if(rand(x,y)>.13)zone(x,y,y<9&&x>17?"industry":x>15&&y<14?"commercial":"residential")}
  for(let y=4;y<19;y++)for(let x=3;x<9;x++)if(rand(x,y)>.37)zone(x,y,y<8?"industry":"residential");
  asset(15,11,"townhall","Solvik rådhus",150,81);asset(11,8,"school","Elvebakken barneskole",400,63);asset(17,14,"school","Strandbakken skole",350,42);asset(5,12,"secondary","Vestbyen ungdomsskole",360,74);asset(16,6,"upper","Solvik videregående",650,76,{owner:"county"});asset(12,14,"club","Brygga fritidsklubb",85,75);asset(8,11,"kind","Fjordgløtt barnehage",95,86);asset(17,8,"care","Solvik omsorgssenter",100,70);asset(4,15,"sports","Vesthallen",250,79);asset(20,11,"parking","Sentrum parkeringshus",260,84);asset(14,14,"library","Solvik bibliotek",150,81);asset(9,6,"fire","Solvik brannstasjon",30,85);asset(21,8,"terminal","Byterminalen",120,80,{owner:"county"});asset(21,15,"park","Havneparken",160,88);asset(15,17,"water","Solvik vannverk",650,75);
  for(let x=10;x<=22;x++)if(x%3===0)s.parking.push({id:s.nextId++,x,y:10,name:"Sentrum",spaces:14,rate:32,from:8,to:17,sat:true,sun:false,occupancy:65,monthlyCap:0});
  s.events.push({id:s.nextId++,kind:"condition",asset:byInitial("Strandbakken skole"),title:"Vedlikehold på Strandbakken skole",text:"Tilstandsrapporten viser betydelig slitasje. Kommunestyret må ta stilling til videre drift.",month:0,resolved:false});
 } else {for(let x=4;x<=18;x++)road(x,10,"county");for(let y=7;y<=15;y++)road(10,y);for(let x=8;x<13;x++)for(let y=8;y<14;y++)if(mode==="rural"||rand(x,y)>.66)zone(x,y,"residential");asset(11,11,"townhall","Kommunehuset",35,85);if(mode==="rural"){asset(9,9,"school","Bygdeskolen",100,70);asset(12,12,"club","Ungdomshuset",35,65)}}
 function byInitial(n){return s.assets.find(a=>a.name===n)?.id}
 s.log.push({month:0,text:"Kommunen er etablert. Du har overtatt økonomi, eiendom og arealplanlegging."});
 return s;
}
function readSlots(){try{return JSON.parse(localStorage.getItem(SLOTS)||"{}")||{}}catch{return {}}}
function valid(s){return s&&s.schema===1&&typeof s.name==="string"&&Number.isFinite(s.month)&&s.month>=0&&Number.isFinite(s.cash)&&Number.isFinite(s.debt)&&Number.isFinite(s.pop)&&Number.isFinite(s.satisfaction)&&Number.isFinite(s.tax)&&Number.isFinite(s.maintenance)&&Number.isFinite(s.nextId)&&Array.isArray(s.tiles)&&s.tiles.length===W*H&&s.tiles.every(t=>t&&["water","grass","forest"].includes(t.terrain))&&["assets","tolls","parking","applications","permits","events","history","log"].every(k=>Array.isArray(s[k]))&&s.assets.every(a=>a&&TYPES[a.type]&&Number.isFinite(a.id)&&Number.isFinite(a.capacity)&&Number.isFinite(a.condition)&&a.x>=0&&a.x<W&&a.y>=0&&a.y<H)}
function save(){try{const a=readSlots();a[slot]=state;localStorage.setItem(SLOTS,JSON.stringify(a));localStorage.setItem(ACTIVE,String(slot));return true}catch(e){toast("Kunne ikke lagre. Eksporter en sikkerhetskopi.");return false}}
function load(){const s=readSlots()[slot];state=valid(s)?s:initial();save()}
function toast(t){const e=$("#toast");e.textContent=t;e.className="show";clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.className="",3400)}
function log(t){state.log.unshift({month:state.month,text:t});state.log=state.log.slice(0,100)}
function spend(n){if(state.cash<n){toast("Ikke nok disponible midler. Ta opp lån eller vent.");return false}state.cash-=n;return true}
function rng(){state.seed=(Math.imul(state.seed,1664525)+1013904223)>>>0;return state.seed/4294967296}
function count(z){return state.tiles.filter(t=>t.zone===z).length}
function buildCost(type,cap,quality="normal",underground=false){let d=TYPES[type];return (d.base+d.cost*cap/1e6*(underground?2:1))*(quality==="high"?1.25:quality==="low"?.85:1)}
function assetIncome(a){if(a.type==="parking")return a.capacity*a.rate*(a.occupancy/100)*9*30/1e6;if(a.type==="energy")return a.capacity*.22;return 0}
function budget(){
 const tax=state.pop*state.tax*.000083, transfers=state.pop*.00265, business=count("commercial")*.085+count("industry")*.12, road=state.tiles.filter(t=>t.road==="municipal").length*.026;
 const park=state.parking.reduce((n,p)=>n+p.spaces*p.rate*(p.occupancy/100)*Math.max(0,p.to-p.from)*(21.67+(p.sat?4.33:0)+(p.sun?4.33:0))/1e6,0);
 const toll=state.tolls.filter(t=>t.status==="active").reduce((n,t)=>{const group=state.tolls.filter(q=>q.status==="active"&&q.group&&q.group===t.group).length;return n+t.rate*Math.max(0,3600*Math.exp(-t.rate*.012))*30/1e6*(t.hourRule&&group>1?.72:1)},0);
 const company=state.assets.filter(a=>a.owner==="municipal").reduce((n,a)=>n+assetIncome(a),0);
 const operation=state.assets.filter(a=>a.owner==="municipal").reduce((n,a)=>n+(TYPES[a.type].op+(a.capacity/TYPES[a.type].capacity)*TYPES[a.type].op*.48)/12*(.8+state.maintenance*.2)*(a.maintenance||1),0);
 const service=state.pop*.0026, interest=state.debt*.047/12;
 const income=[["Kommuneskatt",tax],["Statlige overføringer",transfers],["Næringsinntekter",business],["Gateparkering",park],["Bompenger",toll],["Kommunale selskaper",company]];
 const expense=[["Tjenester og lønn",service],["Eiendomsdrift og vedlikehold",operation],["Veidrift",road],["Renter på gjeld",interest]];
 return {income,expense,totalIn:income.reduce((n,a)=>n+a[1],0),totalOut:expense.reduce((n,a)=>n+a[1],0),net:income.reduce((n,a)=>n+a[1],0)-expense.reduce((n,a)=>n+a[1],0)}
}
function openGrants(){return GRANTS.filter(g=>((g.id+state.month*3)%11)<6||state.applications.some(a=>a.grant===g.id&&a.status==="pending"))}
function advance(){
 undoSnapshot=null;state.month++;let b=budget();state.cash+=b.net;state.lastBudget=b;state.history.push({month:state.month,cash:state.cash,net:b.net,pop:state.pop});state.history=state.history.slice(-48);
 for(const a of state.assets){if(a.owner==="municipal"){a.condition=clamp(a.condition-(.19+Math.max(0,1.15-state.maintenance)*.6)*Math.max(.3,2-(a.maintenance||1)),15,100);a.age+=1/12}}
 let grow=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const t=tile(x,y);if(!t.zone||t.level>=3)continue;const adjacent=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>a>=0&&a<W&&b>=0&&b<H&&tile(a,b).road);if(adjacent&&rng()<.14*(1+state.satisfaction/100)){t.level++;if(t.zone==="residential")grow+=35+Math.floor(rng()*65)}}
 state.pop=Math.max(100,state.pop+grow+Math.round(state.pop*(state.satisfaction-45)/10000));
 const poor=state.assets.filter(a=>a.owner==="municipal"&&a.condition<40).length;state.satisfaction=clamp(state.satisfaction+(state.maintenance>=.9?.04:-.3)-poor*.07-(state.tax-11.5)*.15+(grow?0.12:0),15,96);
 for(const p of state.permits.filter(a=>a.status==="pending"&&a.due<=state.month)){const success=rng()<.78;p.status=success?"approved":"denied";if(p.kind==="toll"){const t=state.tolls.find(a=>a.id===p.target);if(t)t.status=success?"active":"denied"}else if(p.kind==="road"){if(success){let t=tile(p.x,p.y);t.road=p.owner;t.zone=null;t.level=0;t.terrain="grass"}}else if(p.kind==="road-route"){if(success)for(const q of p.points){let t=tile(q.x,q.y);t.road=p.owner;t.zone=null;t.level=0;t.terrain="grass"}}else if(p.kind==="facility"&&success){const g=TYPES[p.type];const t=tile(p.x,p.y);if(t&&!t.asset&&!t.road&&t.terrain!=="water"){let id=state.nextId++;t.asset=id;t.zone=null;t.terrain="grass";state.assets.push({id,x:p.x,y:p.y,type:p.type,name:g.name,condition:100,age:0,capacity:p.capacity,quality:"normal",rate:0,occupancy:65,owner:"county",maintenance:1})}else{p.status="denied";state.cash+=p.contribution||0}}else if(p.kind==="facility"&&!success){state.cash+=p.contribution||0}log(p.name+": "+(p.status==="approved"?"godkjent.":"avslått."));}
 for(const a of state.applications.filter(a=>a.status==="pending"&&a.due<=state.month)){const g=GRANTS[a.grant];const own=g.amount*g.match/(1-g.match);if(state.cash>=own&&rng()<.55+state.satisfaction*.003){state.cash+=g.amount-own;a.status="approved";a.own=own;log(g.name+": innvilget "+kr(g.amount)+". Egenandel avsatt: "+kr(own)+".");}else{a.status="denied";log(g.name+": søknaden ble avslått.")}}
 if(state.month%3===0)makeEvent();
 if(state.month%48===0){let vote=clamp(state.satisfaction/2+18+(rng()-.5)*16,15,75);state.government=vote>=45;state.lastElection={month:state.month,vote,won:state.government};log("Kommunevalg: "+dec(vote)+" % oppslutning. "+(state.government?"Du beholdt styringen.":"Du mistet flertallet; du fortsetter i en forenklet forhandlingsrolle."));}
 if(state.cash<0&&state.month%3===0)log("Underskudd i kommunekassen. Kommunestyret må vurdere lån, inntekter eller innsparing.");
 save();render();if(state.events.some(e=>!e.resolved&&e.month===state.month))toast("Ny sak til kommunestyret!");
}
function makeEvent(){
 const candidates=state.assets.filter(a=>a.owner==="municipal"&&a.type!=="park"&&!state.events.some(e=>!e.resolved&&e.asset===a.id));let a=candidates.sort((a,b)=>a.condition-b.condition)[0];if(!a)return;
 const fire=rng()<.17;if(fire)a.condition=Math.max(15,a.condition-25);else a.condition=Math.max(15,a.condition-5);
 state.events.unshift({id:state.nextId++,kind:fire?"fire":"condition",asset:a.id,title:fire?"Brannskade ved "+a.name:"Tilstandsrapport: "+a.name,text:fire?"Bygget er skadet og deler av virksomheten må flyttes midlertidig. Velg en løsning.":"Ny tilstandsrapport avdekker slitasje. Ta stilling til reparasjon, rehabilitering eller erstatningsbygg.",month:state.month,resolved:false});
}
function resolveEvent(e,choice){let a=byId(e.asset);if(!a)return;let base=buildCost(a.type,a.capacity,a.quality), cost=choice==="repair"?base*.12:choice==="rehab"?base*.43:choice==="replace"?base:0;if(!spend(cost))return;
 if(choice==="repair")a.condition=clamp(a.condition+20,0,100);if(choice==="rehab")a.condition=90;if(choice==="replace"){a.condition=100;a.age=0}if(choice==="defer"){state.satisfaction=clamp(state.satisfaction-3,0,100);a.condition=Math.max(15,a.condition-5)}else state.satisfaction=clamp(state.satisfaction+(choice==="replace"?2:1),0,100);
 e.resolved=true;e.choice={repair:"Reparert",rehab:"Rehabilitert",replace:"Erstatningsbygg",defer:"Utsatt"}[choice];e.cost=cost;log(e.title+": "+e.choice+".");save();closeModal();render();toast("Vedtaket er gjennomført.")}
function render(){
 $("#townName").textContent=state.name;$("#date").textContent=date();let b=budget();
 $("#metrics").innerHTML=[
 ["◈","Kasse",kr(state.cash),state.cash<0?"bad":"","finance"],["↗","Per måned",(b.net>=0?"+":"")+kr(b.net),b.net>=0?"good":"bad","finance"],["♟","Innbyggere",fmt(state.pop),"","municipality"],["♥","Tillit",fmt(state.satisfaction)+" %",state.satisfaction>=60?"good":"bad","politics"]].map(([ico,label,value,cls,target])=>'<button class="hud-stat" data-hud="'+target+'"><span class="ico">'+ico+'</span><span><small>'+label+'</small><b class="'+cls+'">'+value+'</b></span></button>').join("");
 $("#metrics").querySelectorAll("[data-hud]").forEach(el=>el.onclick=()=>openPanel(el.dataset.hud));
 const pending=state.events.filter(e=>!e.resolved).length;$("#eventBadge").hidden=!pending;$("#eventBadge").textContent=pending;
 $("#play").textContent=timer?"Ⅱ":"▶";
 renderMap();
 const open=tab!=="map";$("#sheet").hidden=!open;$("#sheetBackdrop").hidden=!open;
 if(open){$("#sheetTitle").textContent=({municipality:"Kommune",finance:"Økonomi",assets:"Eiendommer",traffic:"Samferdsel",grants:"Tilskuddsportalen",politics:"Politikk",events:"Saker til behandling"})[tab]||"Kommune";$("#sheetHome").hidden=tab==="municipality";
 if(tab==="municipality")renderMunicipality();else if(tab==="finance")renderFinance();else if(tab==="assets")renderAssets();else if(tab==="traffic")renderTraffic();else if(tab==="grants")renderGrants();else if(tab==="politics")renderPolitics();else renderEvents();}
 updateTools();
}
function renderMunicipality(){
 const pending=state.events.filter(e=>!e.resolved).length;
 $("#main").innerHTML='<div class="menu-grid">'+[["finance","◈","Økonomi","Budsjett, skatt og lån"],["assets","▤","Eiendommer","Bygg, kapasitet og vedlikehold"],["traffic","⇄","Samferdsel","Bomringer og parkering"],["grants","✦","Tilskudd","Søknader og finansiering"],["politics","⚑","Politikk","Valg, tillit og vedtak"],["events","!","Saker","Dilemmaer og hendelser"]].map(([v,ico,name,sub])=>'<button class="menu-card" data-action="'+v+'"><span class="symbol">'+ico+'</span><b>'+name+'</b><small>'+sub+'</small>'+(v==="events"&&pending?'<span class="count">'+pending+'</span>':"")+'</button>').join("")+'</div><div class="panel" style="margin-top:12px"><h3>Siste nytt</h3>'+state.log.slice(0,4).map(l=>'<div class="history-item"><small>'+date({month:l.month})+'</small><br>'+esc(l.text)+'</div>').join("")+'</div>';
 hook(v=>openPanel(v),$("#main"))
}
function openPanel(v){tab=v;category=null;tool="inspect";selected=null;preview=null;undoSnapshot=null;render();$("#main").scrollTop=0}
function closePanel(){tab="map";render()}
function heading(title,desc,extra=""){return '<div class="section-heading"><div><h1>'+title+'</h1><p>'+desc+'</p></div>'+extra+'</div>'}
const button=(text,action,cls="")=>'<button class="'+cls+'" data-action="'+action+'">'+text+'</button>';
function hook(actions,root=document){root.querySelectorAll("[data-action]").forEach(b=>b.onclick=()=>actions(b.dataset.action,b))}
function modal(title,body){undoSnapshot=null;$("#modalTitle").textContent=title;$("#modalBody").innerHTML=body;let d=$("#dialog");if(!d.open)d.showModal()}
function closeModal(){$("#dialog").close()}
const field=(label,name,value,type="number",min=0,max=100000,step=1)=>'<div class="field"><label for="'+name+'">'+label+'</label><input id="'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+(type==="number"?'min="'+min+'" max="'+max+'" step="'+step+'" required':"required")+'></div>';
const selectField=(label,name,options,value)=>'<div class="field"><label for="'+name+'">'+label+'</label><select id="'+name+'" name="'+name+'">'+options.map(([v,t])=>'<option value="'+v+'" '+(v===value?"selected":"")+'>'+t+'</option>').join("")+'</select></div>';
const check=(label,name,value)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(value?"checked":"")+'> '+label+'</label>';
function form(title,body,submit,cb){modal(title,'<form id="entry">'+body+'<div class="actions"><button type="submit" class="primary">'+submit+'</button><button type="button" id="cancel">Avbryt</button></div></form>');$("#cancel").onclick=closeModal;$("#entry").onsubmit=e=>{e.preventDefault();cb(new FormData(e.target))}}
const TOOL_NAMES={inspect:"Flytt kartet",road:"Kommunal vei",county:"Fylkesvei",state:"Riksvei",residential:"Boligområde",commercial:"Handelsområde",industry:"Industriområde",facility:"Nytt bygg",parking:"Gateparkering",toll:"Bomstasjon",demolish:"Riv / fjern"};
const ZONES=["residential","commercial","industry"], STROKES=["road","county","state","parking","demolish",...ZONES];
const TOOL_ICONS={road:"═",county:"━",state:"╋",residential:"⌂",commercial:"▥",industry:"▧",facility:"＋",parking:"P",toll:"◉",demolish:"✕"};
function setTool(t,type=null){tool=t;facilityType=type;category=null;tab="map";selected=null;preview=null;render()}
function showCategory(c){if(c==="municipality"){openPanel("municipality");return}if(category===c){category=null;updateTools();return}category=c;tool="inspect";facilityType=null;selected=null;preview=null;render()}
function updateTools(){
 const active=tool!=="inspect";$("#toolbox").hidden=!category||tab!=="map";$("#buildMode").hidden=!active||!!category||tab!=="map";$("#statusHint").hidden=active||!!category||!!selected||tab!=="map";
 document.querySelectorAll("[data-category]").forEach(b=>b.classList.toggle("active",b.dataset.category===category||(b.dataset.category==="municipality"&&tab!=="map")||(["road","county","state"].includes(tool)&&b.dataset.category==="roads")||([...ZONES,"facility","demolish"].includes(tool)&&b.dataset.category==="build")||(["parking","toll"].includes(tool)&&b.dataset.category==="traffic")));
 if(active){$("#toolLabel").textContent=facilityType?TYPES[facilityType].name:(TOOL_NAMES[tool]||tool);$("#toolHint").textContent=preview?preview.label:ZONES.includes(tool)?"Dra ut et område. To fingre flytter kartet.":STROKES.includes(tool)?"Dra for å planlegge. Slipp for å plassere.":"Trykk på kartet for å plassere. To fingre flytter kartet.";$("#undoAction").disabled=!undoSnapshot}
 if(category&&tab==="map"){
 const opts=category==="roads"?[["road","Kommunal vei","0,85 mill./rute"],["county","Fylkesvei","Søk om avtale"],["state","Riksvei","Søk om avtale"]]:category==="traffic"?[["parking","Gateparkering","Dra langs vei"],["toll","Bomstasjon","Trykk på veien"],["facility","Parkeringshus","parking"]]:[["residential","Bolig","0,18 mill./rute"],["commercial","Handel","0,18 mill./rute"],["industry","Industri","0,18 mill./rute"],...Object.entries(TYPES).filter(([id])=>id!=="parking").map(([id,d])=>["facility",d.name,id]),["demolish","Riv / fjern","Trykk eller dra"]];
 $("#toolboxTitle").textContent=({roads:"Bygg veinettet",build:"Bygg og reguler",traffic:"Parkering og bompenger"})[category];$("#toolboxSub").textContent=category==="build"?"Bla sidelengs for flere bygninger og områder":category==="roads"?"Velg veitype, dra deretter direkte på kartet":"Velg anlegg eller parkeringsverktøy";
 $("#toolChoices").innerHTML=opts.map(([id,name,value])=>{const d=id==="facility"&&TYPES[value];let icon=d?d.icon:TOOL_ICONS[id],cost=d?"Fra "+kr(buildCost(value,d.capacity)) :value;return '<button class="choice" data-choice="'+id+'" data-type="'+(d?value:"")+'"><span class="symbol">'+icon+'</span><b>'+esc(name)+'</b><span class="price">'+esc(cost)+'</span></button>'}).join("");
 $("#toolChoices").querySelectorAll("[data-choice]").forEach(el=>el.onclick=()=>setTool(el.dataset.choice,el.dataset.type||null));
 }
}
function renderMap(){
 canvas=$("#map");if(!mapReady){initMap();mapReady=true}
 $("#inspector").hidden=!selected||tool!=="inspect"||!!category||tab!=="map";
 draw();if(selected&&tool==="inspect")showTile();
}
function initMap(){
 let rect=canvas.getBoundingClientRect();zoom=1;pan={x:0,y:0};viewInitialized=false;
 const pointers=new Map();let phase=null,drag=null,pinch=null,wasMulti=false;
 function local(e){let r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function cellAt(p){if(!matrix)return null;return{x:Math.floor((p.x-matrix.x)/matrix.cell),y:Math.floor((p.y-matrix.y)/matrix.cell)}}
 function pointDistance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
 function pinchStart(){const [a,b]=Array.from(pointers.values());if(!a||!b)return;let mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};pinch={distance:Math.max(8,pointDistance(a,b)),zoom,world:{x:(mid.x-matrix.x)/matrix.cell,y:(mid.y-matrix.y)/matrix.cell}};phase="pinch";wasMulti=true;preview=null;draw();updateTools()}
 function addPath(to){if(!drag||!to)return;to={x:clamp(to.x,0,W-1),y:clamp(to.y,0,H-1)};if(ZONES.includes(tool)){drag.end=to;return}let last=drag.path[drag.path.length-1];if(!last)return;let x=last.x,y=last.y;while(x!==to.x||y!==to.y){if(Math.abs(to.x-x)>=Math.abs(to.y-y)&&x!==to.x)x+=Math.sign(to.x-x);else if(y!==to.y)y+=Math.sign(to.y-y);drag.path.push({x,y})}drag.end=to}
 function previewUpdate(){if(!drag)return;let path=ZONES.includes(tool)?rectangle(drag.start,drag.end):drag.path;preview=planStroke(path,tool);draw();updateTools()}
 canvas.onpointerdown=e=>{if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);let p=local(e);pointers.set(e.pointerId,p);if(pointers.size>=2){pinchStart();return}wasMulti=false;let hit=cellAt(p);drag={origin:p,pan:{...pan},start:hit,end:hit,path:hit?[hit]:[],moved:false};phase=tool==="inspect"?"pan":STROKES.includes(tool)?"build":"place";if(phase==="build")previewUpdate()};
 canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;let p=local(e);pointers.set(e.pointerId,p);if(phase==="pinch"&&pointers.size>=2){let [a,b]=Array.from(pointers.values()),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance=pointDistance(a,b);zoomTo(pinch.zoom*distance/pinch.distance,mid,pinch.world);return}
 if(!drag||wasMulti)return;let delta={x:p.x-drag.origin.x,y:p.y-drag.origin.y};if(Math.hypot(delta.x,delta.y)>5)drag.moved=true;if(phase==="pan"&&drag.moved){pan={x:drag.pan.x+delta.x,y:drag.pan.y+delta.y};selected=null;$("#inspector").hidden=true;draw()}else if(phase==="build"){addPath(cellAt(p));previewUpdate()}};
 function finish(e,cancel=false){if(!pointers.has(e.pointerId))return;const p=local(e);pointers.delete(e.pointerId);if(pointers.size>=2){pinchStart();return}if(wasMulti){if(!pointers.size){wasMulti=false;phase=null;drag=null;preview=null;draw();updateTools()}return}if(pointers.size)return;const d=drag,currentPhase=phase;drag=null;phase=null;if(cancel){preview=null;draw();updateTools();return}let hit=cellAt(p);if(currentPhase==="build"&&d){let planned=preview;preview=null;if(planned&&d.moved)commitStroke(planned);else if(hit&&hit.x>=0&&hit.x<W&&hit.y>=0&&hit.y<H)beginSingle(hit.x,hit.y);else draw();updateTools()}else if(d&&!d.moved&&hit&&hit.x>=0&&hit.x<W&&hit.y>=0&&hit.y<H){if(currentPhase==="pan"){selected=hit;category=null;render()}else beginSingle(hit.x,hit.y)}else{preview=null;draw();updateTools()}}
 canvas.onpointerup=e=>finish(e);canvas.onpointercancel=e=>finish(e,true);canvas.onlostpointercapture=e=>{if(pointers.has(e.pointerId))finish(e,true)};
 canvas.onwheel=e=>{e.preventDefault();zoomTo(zoom*Math.exp(-e.deltaY*.0017),local(e))};
 $("#zoomIn").onclick=()=>zoomTo(zoom*1.3);$("#zoomOut").onclick=()=>zoomTo(zoom/1.3);$("#resetMap").onclick=()=>{zoom=fitZoom();pan={x:0,y:0};selected=null;renderMap()};$("#minimapToggle").onclick=()=>{$("#minimapWrap").hidden=!$("#minimapWrap").hidden;drawMinimap()};
 $("#minimap").onpointerdown=e=>{e.preventDefault();let r=e.target.getBoundingClientRect(),wx=(e.clientX-r.left)/r.width*W,wy=(e.clientY-r.top)/r.height*H,c=matrix.cell;pan={x:(W/2-wx)*c,y:(H/2-wy)*c};draw()};
 $("#closeInspector").onclick=()=>{selected=null;renderMap()};$("#closeTools").onclick=()=>{category=null;updateTools()};$("#exitTool").onclick=()=>setTool("inspect");$("#undoAction").onclick=undoMap;
 document.querySelectorAll("[data-category]").forEach(el=>el.onclick=()=>showCategory(el.dataset.category));
 $("#sheetClose").onclick=closePanel;$("#sheetHome").onclick=()=>openPanel("municipality");$("#sheetBackdrop").onclick=closePanel;
}
function fitZoom(){return Math.min(canvas.getBoundingClientRect().width/W,canvas.getBoundingClientRect().height/H)/32}
function defaultZoom(){let r=canvas.getBoundingClientRect();return Math.max(fitZoom()*1.22,r.width<600?Math.max(1.12,r.height/(H*32)*1.06):1.25)}
function zoomTo(z,anchor=null,world=null){let r=canvas.getBoundingClientRect();if(!matrix)return;anchor=anchor||{x:r.width/2,y:r.height/2};world=world||{x:(anchor.x-matrix.x)/matrix.cell,y:(anchor.y-matrix.y)/matrix.cell};zoom=clamp(z,fitZoom()*.78,3.6);let c=32*zoom;pan={x:anchor.x-world.x*c-(r.width-W*c)/2,y:anchor.y-world.y*c-(r.height-H*c)/2};draw()}
function rectangle(a,b){if(!a||!b)return [];let path=[];for(let y=clamp(Math.min(a.y,b.y),0,H-1);y<=clamp(Math.max(a.y,b.y),0,H-1);y++)for(let x=clamp(Math.min(a.x,b.x),0,W-1);x<=clamp(Math.max(a.x,b.x),0,W-1);x++)path.push({x,y});return path}
function planStroke(path,t){
 let seen=new Set(),valid=[],invalid=[],cost=0;
 for(let p of path){let {x,y}=p;if(x<0||y<0||x>=W||y>=H||seen.has(x+","+y))continue;seen.add(x+","+y);let a=tile(x,y),reserved=reservedAt(x,y);
 let ok=false,price=0;if(t==="parking"){ok=a.road==="municipal";price=state.parking.some(q=>q.x===x&&q.y===y)?0:.15}else if(t==="demolish"){ok=!!a.zone||a.road==="municipal"||!!(a.asset&&byId(a.asset).owner==="municipal");price=a.asset?2:a.road?.3:0}else if(["road","county","state"].includes(t)){if(a.road===({road:"municipal",county:"county",state:"state"}[t]))continue;ok=!reserved&&a.terrain!=="water"&&!a.asset&&!a.road;price=t==="road"?.85:.35}else{ok=!reserved&&a.terrain!=="water"&&!a.asset&&!a.road;if(a.zone===t)continue;price=.18}
 if(ok){valid.push({x,y,price});cost+=price}else invalid.push({x,y});
 }
 return {valid,invalid,cost,tool:t,label:valid.length+" ruter • "+kr(cost)+(invalid.length?" · "+invalid.length+" blokkert":"")};
}
function rememberMap(){undoSnapshot=JSON.stringify(state);undoMonth=state.month}
function undoMap(){if(!undoSnapshot||state.month!==undoMonth){toast("Kan ikke angre etter at tiden har gått.");undoSnapshot=null;updateTools();return}state=JSON.parse(undoSnapshot);undoSnapshot=null;selected=null;preview=null;save();render();toast("Siste kartendring er angret.")}
function beginSingle(x,y){if(tool==="parking"||tool==="toll"||tool==="facility"){mapAction(x,y);return}if(STROKES.includes(tool)){commitStroke(planStroke([{x,y}],tool));return}selected={x,y};render()}
function commitStroke(p){
 if(!p||!p.valid.length){draw();toast("Ingen gyldige ruter å bygge på.");return}
 if(p.tool==="parking"){bulkParking(p);return}
 if(p.tool==="demolish"){modal("Fjern valgt område",'<p>Fjerne '+p.valid.length+' ruter og eventuelle kommunale bygg? Dette vil koste '+kr(p.cost)+'.</p><div class="actions">'+button("Bekreft riving","confirm","danger")+'</div>');hook(()=>{closeModal();applyStroke(p)},$("#modalBody"));return}
 applyStroke(p);
}
function applyStroke(p){
 if(state.cash<p.cost){toast("Ikke nok penger til hele prosjektet.");draw();return}rememberMap();spend(p.cost);
 const t=p.tool;
 if(t==="county"||t==="state")state.permits.push({kind:"road-route",points:p.valid.map(({x,y})=>({x,y})),owner:t,name:(t==="county"?"Fylkesvei":"Riksvei")+" · "+p.valid.length+" ruter",status:"pending",due:state.month+2});
 for(const {x,y} of p.valid){let a=tile(x,y);
 if(t==="road"){a.road="municipal";a.terrain="grass";a.zone=null;a.level=0}
 else if(t==="county"||t==="state"){/* One agreement for the entire route. */}
 else if(t==="demolish"){if(a.asset){let id=a.asset;state.assets=state.assets.filter(b=>b.id!==id);state.events.filter(e=>e.asset===id&&!e.resolved).forEach(e=>{e.resolved=true;e.choice="Bygg revet"});a.asset=null}a.zone=null;a.level=0;if(a.road==="municipal"){a.road=null;state.tolls=state.tolls.filter(b=>b.x!==x||b.y!==y);state.parking=state.parking.filter(b=>b.x!==x||b.y!==y)}}
 else{a.zone=t;a.level=0;a.terrain="grass"}
 }
 log(TOOL_NAMES[t]+": "+p.valid.length+" ruter planlagt.");save();render();toast((t==="county"||t==="state"?"Søknad sendt: ":"Ferdig: ")+p.valid.length+" ruter.");
}
function bulkParking(p){
 const first=p.valid[0],existing=state.parking.find(a=>a.x===first.x&&a.y===first.y);
 form("Parkeringssone – "+p.valid.length+" veiruter",field("Sonenavn","name",existing?.name||"Ny sone","text")+'<div class="formgrid">'+field("Plasser per veirute","spaces",existing?.spaces??14,"number",1,200)+field("Timepris (kr)","rate",existing?.rate??32,"number",0,150)+field("Fra kl.","from",existing?.from??8,"number",0,23)+field("Til kl.","to",existing?.to??17,"number",1,24)+field("Belegg (%)","occupancy",existing?.occupancy??65,"number",0,100)+'</div>'+check("Betaling lørdager","sat",existing?.sat??true)+check("Betaling søndager","sun",existing?.sun??false)+'<p class="sub">Investering: '+kr(p.cost)+'. Hele strekningen får samme sonenavn og takst.</p>',"Opprett / oppdater sone",f=>{if(+f.get("to")<=+f.get("from")){toast("Ugyldig betalingstid.");return}if(state.cash<p.cost){toast("Ikke nok penger.");return}rememberMap();spend(p.cost);for(let {x,y} of p.valid){let a=state.parking.find(a=>a.x===x&&a.y===y),v={x,y,name:String(f.get("name")).trim(),spaces:+f.get("spaces"),rate:+f.get("rate"),from:+f.get("from"),to:+f.get("to"),occupancy:+f.get("occupancy"),sat:f.has("sat"),sun:f.has("sun")};if(a)Object.assign(a,v);else state.parking.push({id:state.nextId++,...v})}save();closeModal();render();toast("Parkeringssonen er lagret.")})
}
function draw(){
 if(!canvas||!canvas.isConnected)return;const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);if(!r.width||!r.height)return;
 if(!viewInitialized){zoom=defaultZoom();pan={x:0,y:0};viewInitialized=true}
 if(canvas.width!==Math.round(r.width*dpr)||canvas.height!==Math.round(r.height*dpr)){canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr)}
 let c=canvas.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);let cell=32*zoom;
 pan.x=clamp(pan.x,-Math.max(0,W*cell/2-r.width*.12),Math.max(0,W*cell/2-r.width*.12));
 pan.y=clamp(pan.y,-Math.max(0,H*cell/2-r.height*.12),Math.max(0,H*cell/2-r.height*.12));
 let x0=(r.width-W*cell)/2+pan.x,y0=(r.height-H*cell)/2+pan.y;matrix={x:x0,y:y0,cell};
 c.fillStyle="#76a8b6";c.fillRect(0,0,r.width,r.height);c.save();c.translate(x0,y0);c.scale(cell,cell);
 const x1=clamp(Math.floor(-x0/cell)-1,0,W-1),y1=clamp(Math.floor(-y0/cell)-1,0,H-1),x2=clamp(Math.ceil((r.width-x0)/cell)+1,0,W-1),y2=clamp(Math.ceil((r.height-y0)/cell)+1,0,H-1);
 const each=(fn)=>{for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++)fn(x,y,tile(x,y))};
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function circle(x,y,rr,color){c.fillStyle=color;c.beginPath();c.arc(x,y,rr,0,Math.PI*2);c.fill()}
 function poly(points,color){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()}
 function tree(x,y,size=.13,v=0){circle(x+size*.26,y+size*.35,size*1.08,"#2c544b42");circle(x,y,size,v>.5?"#537a50":"#426a52");circle(x-size*.23,y-size*.24,size*.73,v>.5?"#73945e":"#60895e");circle(x-size*.42,y-size*.38,size*.22,"#96b17b")}
 function roof(x,y,w,h,color,side,style=0){
  rect(x+.035,y+.065,w+.045,h+.035,"#3749444c");rect(x,y,w,h,side);rect(x+.018,y+.012,w-.036,h-.06,color);
  if(style===0){poly([[x+.018,y+.012],[x+w*.5,y-.017],[x+w-.018,y+.012],[x+w*.5,y+h*.44]],color);poly([[x+.018,y+.012],[x+w*.5,y+h*.44],[x+.018,y+h-.06]],"#ffffff21");poly([[x+w-.018,y+.012],[x+w-.018,y+h-.06],[x+w*.5,y+h*.44]],"#172f3620");rect(x+w*.47,y+.027,w*.055,h*.49,"#ffffff39")}
  else{rect(x+.045,y+.04,w-.09,h*.06,"#e8e3cf");if(w>.34){rect(x+w*.17,y+h*.24,w*.18,h*.16,"#6e7770");rect(x+w*.20,y+h*.22,w*.13,h*.055,"#b8c9ba")}}
  rect(x+.04,y+h-.035,w-.08,.025,"#273f3b47")
 }
 each((x,y,t)=>{let v=rand(x,y),grove=t.terrain==="forest";
  rect(x,y,1.005,1.005,t.terrain==="water"?(v>.45?"#79b6c8":"#7cb9ca"):grove?(v>.45?"#abc680":"#aac47e"):(v>.48?"#aec983":"#b0cb86"));
  if(t.terrain==="water"){
   if(v>.28){rect(x+.13+v*.22,y+.23,.3,.016,"#b2d8df82");if(v>.67)rect(x+.08,y+.78,.5,.013,"#c7e5e67a")}
   for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H&&tile(x+dx,y+dy).terrain!=="water"){if(dx===-1)rect(x,y,.075,1,"#b3d7cd");if(dx===1)rect(x+.925,y,.075,1,"#b3d7cd");if(dy===-1)rect(x,y,1,.075,"#b3d7cd");if(dy===1)rect(x,y+.925,1,.075,"#b3d7cd")}
   return;
  }
  if(!t.asset&&!t.road&&!t.zone){
   if(grove){for(let i=0;i<6;i++){let xx=x+.13+rand(x*3+i,y)*.75,yy=y+.14+rand(x,y*3+i)*.73;tree(xx,yy,.085+rand(i+x,y)*.10,rand(x+i,y))}}
   else if(v>.58){for(let i=0;i<3;i++)tree(x+.14+rand(x+i,y)*.72,y+.14+rand(x,y+i)*.72,.055+v*.055,v)}
   else{rect(x+.17,y+.81,.18,.013,"#8ca96b55")}
  }
  if(t.zone){let z=t.zone,developed=t.level>0;
   rect(x+.045,y+.045,.91,.91,z==="residential"?"#9ebd7c":z==="commercial"?"#c6b486":"#a4afa0");rect(x+.07,y+.075,.86,.85,"#ffffff12");
   if(!developed){c.strokeStyle=z==="residential"?"#567f43":z==="commercial"?"#ae8d4c":"#74817b";c.lineWidth=.035;c.setLineDash([.075,.06]);c.strokeRect(x+.12,y+.12,.76,.76);c.setLineDash([])}
   else if(z==="residential"){for(let i=0;i<Math.min(4,t.level+1);i++){let bx=x+.09+(i%2)*.47,by=y+.11+Math.floor(i/2)*.45;let rv=rand(x+i,y+3),color=rv>.65?"#8a9292":rv>.32?"#b47456":"#bf9b73";rect(bx-.01,by+.22,.34,.065,"#d4d0aa");roof(bx,by,.31,.29,color,"#eee4ca");tree(bx+.35,by+.25,.045,rv)}}
   else if(z==="commercial"){let n=t.level>=3?3:2;for(let i=0;i<n;i++){let bx=x+.08+(i%2)*.45,by=y+.11+Math.floor(i/2)*.45;roof(bx,by,.37,.36,v>.55?"#b6b6a5":"#c2c9b8","#d3d3c0",1);rect(bx+.03,by+.32,.30,.035,"#5b7777");rect(bx+.08,by+.33,.023,.025,"#e1bc75")}rect(x+.1,y+.91,.78,.04,"#c4cbbc")}
   else{roof(x+.10,y+.10,.77,.57,"#929f9d","#d7d5ba",1);for(let j=0;j<3;j++)rect(x+.17+j*.22,y+.13,.04,.47,"#b7c0b3");rect(x+.12,y+.73,.73,.16,"#818f89");rect(x+.17,y+.76,.15,.08,"#e2c7a1");rect(x+.39,y+.76,.16,.08,"#93aea5")}
  }
  if(t.asset){let a=byId(t.asset),d=a&&TYPES[a.type];if(!d)return;
   rect(x+.025,y+.025,.95,.95,"#c5cea8");
   if(a.type==="park"){rect(x+.08,y+.08,.84,.84,"#8ab476");rect(x+.45,y+.10,.08,.8,"#ded5b3");rect(x+.1,y+.45,.8,.08,"#ded5b3");for(let i=0;i<7;i++)tree(x+.15+rand(x+i,y)*.69,y+.14+rand(x,y+i)*.71,.085,v);circle(x+.73,y+.69,.11,"#67aebb")}
   else if(a.type==="parking"){rect(x+.07,y+.11,.83,.76,"#718185");rect(x+.09,y+.10,.80,.6,"#8c9f9e");for(let i=0;i<6;i++)rect(x+.12+i*.115,y+.13,.016,.18,"#e8dfc8");for(let i=0;i<5;i++)rect(x+.15+i*.13,y+.58,.019,.10,"#e4dbc7");rect(x+.12,y+.38,.70,.045,"#b6c1b2");rect(x+.12,y+.76,.7,.08,"#d5d3be")}
   else{roof(x+.08,y+.13,.80,.67,d.color,"#dfdbc4",1);rect(x+.16,y+.76,.68,.10,"#d3d1b7");for(let i=0;i<5;i++)rect(x+.13+i*.15,y+.735,.08,.025,"#547473");tree(x+.90,y+.14,.06,v);tree(x+.1,y+.9,.065,v)}
   if(cell>=17){circle(x+.50,y+.46,.18,"#1a4c48c9");c.fillStyle="#fff";c.font="bold .23px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText(a.type==="parking"?"P":a.type==="school"?"S":a.type==="secondary"?"S":a.type==="upper"?"V":a.type==="townhall"?"R":a.type==="club"?"F":a.type==="care"?"+":a.type==="park"?"✦":a.type==="energy"?"⚡":a.type==="fire"?"B":a.type==="terminal"?"T":a.type==="water"?"W":d.name[0],x+.5,y+.46)}
  }
 });
 // Roads: render connected sidewalks and asphalt in separate passes to avoid seams.
 const neighborRoads=(x,y)=>[[0,-1],[1,0],[0,1],[-1,0]].map(([dx,dy])=>x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H&&tile(x+dx,y+dy).road);
 const roadWidth=t=>t==="state"?.78:t==="county"?.67:.53;
 for(let layer=0;layer<2;layer++)each((x,y,t)=>{if(!t.road)return;let n=neighborRoads(x,y),w=roadWidth(t.road),width=w+(layer===0?.16:0),col=layer===0?"#d4d7bd":t.road==="state"?"#526365":t.road==="county"?"#626e6d":"#6c7770";
  rect(x+.5-width/2,y+.5-width/2,width,width,col);
  n.forEach((v,i)=>{if(!v)return;let endWidth=Math.max(width,roadWidth(v)+(layer===0?.16:0));
   if(i===0){rect(x+.5-endWidth/2,y,endWidth,.51,col)}if(i===1){rect(x+.49,y+.5-endWidth/2,.51,endWidth,col)}if(i===2){rect(x+.5-endWidth/2,y+.49,endWidth,.51,col)}if(i===3){rect(x,y+.5-endWidth/2,.51,endWidth,col)}
  });
 });
 each((x,y,t)=>{if(!t.road)return;let n=neighborRoads(x,y);
  n.forEach((v,i)=>{if(!v)return;let color=t.road==="municipal"?"#dedbc4":"#e8ce86";if(i%2===0)rect(x+.486,y+(i===0?.075:.70),.028,.205,color);else rect(x+(i===3?.075:.70),y+.486,.205,.028,color)});
  if(n.filter(Boolean).length===2&&rand(x,y)>.82&&cell>=17){let v=rand(x+3,y),vert=n[0]&&n[2];if(vert){rect(x+.60,y+.16,.095,.20,"#263d3f60");rect(x+.59,y+.13,.095,.20,v>.5?"#e1d4ae":"#5d9dab");rect(x+.60,y+.17,.075,.045,"#c8d8cb")}else if(n[1]&&n[3]){rect(x+.38,y+.62,.2,.095,"#273e3e66");rect(x+.35,y+.60,.2,.095,v>.5?"#e2d3a8":"#b36a56");rect(x+.40,y+.61,.05,.075,"#d0dfd8")}}
 });
 // Pending infrastructure and overlays.
 for(let p of state.permits.filter(p=>p.status==="pending"&&["road","road-route"].includes(p.kind)))for(let q of p.kind==="road-route"?p.points:[p]){rect(q.x+.15,q.y+.15,.7,.7,"#dbaa4d86");c.strokeStyle="#f4d286";c.lineWidth=.04;c.setLineDash([.10,.06]);c.strokeRect(q.x+.12,q.y+.12,.76,.76);c.setLineDash([])}
 for(const p of state.parking){rect(p.x+.08,p.y+.055,.84,.105,"#5fa7ea");if(cell>=15){c.fillStyle="#fff";c.font="bold .20px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("P",p.x+.5,p.y+.18)}}
 for(const t of state.tolls){circle(t.x+.5,t.y+.5,.24,t.status==="active"?"#166c99":"#dc9c40");c.fillStyle="white";c.font="bold .26px sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("B",t.x+.5,t.y+.5)}
 // Subtle construction grid, labels and previews.
 if(tool!=="inspect"){c.strokeStyle="#3157481b";c.lineWidth=.018;for(let x=x1;x<=x2+1;x++){c.beginPath();c.moveTo(x,y1);c.lineTo(x,y2+1);c.stroke()}for(let y=y1;y<=y2+1;y++){c.beginPath();c.moveTo(x1,y);c.lineTo(x2+1,y);c.stroke()}}
 if(state.mode==="city"&&cell>=13){c.font="bold .37px system-ui,sans-serif";c.textAlign="center";c.textBaseline="middle";for(const [label,x,y] of [["VESTBYEN",4.4,2.2],["ELVEBAKKEN",12,3.5],["SENTRUM",17,12.7],["HAVNA",21.4,18.5]]){c.strokeStyle="#f1f5df";c.lineWidth=.09;c.strokeText(label,x,y);c.fillStyle="#365d50";c.fillText(label,x,y)}}
 if(preview){let color=ZONES.includes(preview.tool)?({residential:"#70d37488",commercial:"#f0bb5388",industry:"#a6aacc99"}[preview.tool]):preview.tool==="demolish"?"#f3a45db8":"#52ded2a8";
  for(let a of preview.valid){rect(a.x+.04,a.y+.04,.92,.92,color);c.strokeStyle="#f4ffde";c.lineWidth=.045;c.strokeRect(a.x+.045,a.y+.045,.91,.91);if(["road","state","county"].includes(preview.tool))rect(a.x+.28,a.y+.28,.44,.44,"#2c736e90")}
  for(let a of preview.invalid){rect(a.x+.04,a.y+.04,.92,.92,"#c65b5380");c.strokeStyle="#fff0d7";c.lineWidth=.06;c.beginPath();c.moveTo(a.x+.25,a.y+.25);c.lineTo(a.x+.75,a.y+.75);c.moveTo(a.x+.75,a.y+.25);c.lineTo(a.x+.25,a.y+.75);c.stroke()}
 }
 if(selected&&tool==="inspect"){c.strokeStyle="#fffbe0";c.lineWidth=.12;c.strokeRect(selected.x+.025,selected.y+.025,.95,.95);c.strokeStyle="#0d6656";c.lineWidth=.045;c.strokeRect(selected.x+.025,selected.y+.025,.95,.95)}
 c.restore();drawMinimap();
}
function drawMinimap(){
 if($("#minimapWrap").hidden||!matrix)return;let m=$("#minimap"),r=m.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);m.width=Math.round(r.width*d);m.height=Math.round(r.height*d);let c=m.getContext("2d");c.scale(m.width/W,m.height/H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){let t=tile(x,y);c.fillStyle=t.terrain==="water"?"#7fb6c6":t.road?"#5f6f6b":t.asset?"#e4d7ae":t.zone?"#b7bc8e":t.terrain==="forest"?"#658c62":"#a6c386";c.fillRect(x,y,1.03,1.03)}
 let rect=canvas.getBoundingClientRect();c.strokeStyle="#fffce1";c.lineWidth=.23;c.strokeRect(-matrix.x/matrix.cell,-matrix.y/matrix.cell,rect.width/matrix.cell,rect.height/matrix.cell);
}
function showTile(){
 const box=$("#tileInfo");if(!box)return;if(!selected){box.innerHTML='<h3>Kartdetaljer</h3><p class="sub">Velg en bygning, vei eller tomt. Du kan inspisere, bygge, oppgradere eller regulere.</p><div class="row"><span>Kommunale eiendommer</span><b>'+state.assets.filter(a=>a.owner==="municipal").length+'</b></div><div class="row"><span>Boligområder</span><b>'+count("residential")+'</b></div>';return}
 let {x,y}=selected,t=tile(x,y),a=byId(t.asset),p=state.parking.find(a=>a.x===x&&a.y===y),b=state.tolls.find(a=>a.x===x&&a.y===y);
 box.innerHTML='<h3>'+(a?esc(a.name):t.road?({municipal:"Kommunal vei",county:"Fylkesvei",state:"Riksvei"}[t.road]):t.zone?({residential:"Boligområde",commercial:"Handelsområde",industry:"Industriområde"}[t.zone]):t.terrain==="water"?"Sjøområde":"Ledig tomt")+'</h3><p class="sub">Rute '+(x+1)+' / '+(y+1)+'</p>'+(a?'<div class="row"><span>Kapasitet</span><b>'+fmt(a.capacity)+' '+TYPES[a.type].unit+'</b></div><div class="row"><span>Tilstand</span><b>'+fmt(a.condition)+' %</b></div><div class="bar"><i style="width:'+a.condition+'%;background:'+(a.condition<50?"#c18741":"#087c66")+'"></i></div>'+button("Åpne eiendom","asset-"+a.id,"primary"):"")+(t.zone?'<div class="row"><span>Utviklingsnivå</span><b>'+t.level+' / 3</b></div>':"")+(p?'<div class="line"></div><div class="row"><span>Parkering</span><b>'+p.rate+' kr/t</b></div>'+button("Rediger parkering","p-"+p.id):"")+(b?'<div class="line"></div><div class="row"><span>Bomstasjon</span><b>'+b.rate+' kr</b></div>'+button("Rediger bom","t-"+b.id):"");
 hook(v=>{if(v.startsWith("asset-"))assetDetail(byId(+v.slice(6)));if(v.startsWith("p-"))parkingForm(x,y,p);if(v.startsWith("t-"))tollForm(x,y,b)},box)
}
function mapAction(x,y){
 selected={x,y};let t=tile(x,y);if(tool==="inspect"){draw();showTile();return}
 if(t.terrain==="water"){toast("Du kan ikke bygge i sjøen i denne versjonen.");return}
 if(reservedAt(x,y)){toast("Ruten er reservert for en søknad under behandling.");return}
 if(tool==="facility"){if(t.road||t.asset){toast("Velg en ledig tomt.");return}facilityForm(x,y);draw();return}
 if(tool==="parking"){if(t.road!=="municipal"){toast("Gateparkering kan bare anlegges på kommunal vei.");return}parkingForm(x,y,state.parking.find(p=>p.x===x&&p.y===y));return}
 if(tool==="toll"){if(!t.road){toast("Velg en veirute.");return}tollForm(x,y,state.tolls.find(p=>p.x===x&&p.y===y));return}
 if(tool==="demolish"){if(t.asset){let a=byId(t.asset);if(!a||a.owner!=="municipal"){toast("Bygget eies ikke av kommunen.");return}if(!confirm("Rive "+a.name+"?"))return;if(!spend(2))return;state.assets=state.assets.filter(a=>a.id!==t.asset);state.events.filter(e=>e.asset===t.asset&&!e.resolved).forEach(e=>{e.resolved=true;e.choice="Bygg revet"});t.asset=null}else if(t.road){if(t.road!=="municipal"){toast("Veien eies av en annen forvaltning.");return}if(!spend(.3))return;state.tolls=state.tolls.filter(a=>a.x!==x||a.y!==y);state.parking=state.parking.filter(a=>a.x!==x||a.y!==y);t.road=null}else {t.zone=null;t.level=0}save();render();return}
 if(t.asset||t.road){toast("Ruten er allerede i bruk.");return}
 if(tool==="road"){if(!spend(.85))return;t.road="municipal";t.zone=null;t.level=0;t.terrain="grass";log("Kommunal vei bygget.")}
 else if(tool==="county"||tool==="state"){if(state.permits.some(p=>p.kind==="road"&&p.x===x&&p.y===y&&p.status==="pending")){toast("Søknad er allerede sendt.");return}if(!spend(.35))return;state.permits.push({kind:"road",x,y,owner:tool,name:(tool==="county"?"Fylkesvei":"Riksvei")+" "+(x+1)+"/"+(y+1),status:"pending",due:state.month+2});toast("Søknad sendt til veimyndigheten.")}
 else{if(!spend(.18))return;t.zone=tool;t.level=0;t.terrain="grass";toast("Området er regulert. Utvikles over tid ved vei.")}
 save();render();
}
function facilityForm(x,y){
 const opts=Object.entries(TYPES).map(([id,d])=>[id,d.name+(d.county?" (fylkeskommune)":"")]);
 form("Nytt bygg eller anlegg",selectField("Bygningstype","type",opts,facilityType||"school")+field("Navn","name","Ny barneskole","text")+field("Kapasitet","capacity",300,"number",1,5000)+selectField("Standard","quality",[["low","Rimelig"],["normal","Normal"],["high","Høy"]],"normal")+'<div id="parkExtra"></div><div class="notice" id="costEstimate"></div>',"Bygg / søk",f=>{
 let type=f.get("type"),d=TYPES[type],cap=+f.get("capacity"),quality=f.get("quality"),underground=f.get("structure")==="below",cost=buildCost(type,cap,quality,underground),contribution=d.county?cost*.18:cost;
 if(state.cash<contribution){toast("Ikke nok disponible midler.");return}rememberMap();spend(contribution);
 let t=tile(x,y);if(t.asset||t.road){state.cash+=contribution;toast("Ruten er opptatt.");return}
 if(d.county){state.permits.push({kind:"facility",x,y,type,capacity:cap,contribution,name:"Avtale om "+d.name,status:"pending",due:state.month+3});log("Samarbeidsforslag til fylkeskommunen: "+d.name);toast("Samarbeidsforslag sendt.")}
 else{let id=state.nextId++;t.zone=null;t.asset=id;t.terrain="grass";state.assets.push({id,x,y,type,name:String(f.get("name")).trim()||d.name,capacity:cap,condition:100,age:0,quality,owner:"municipal",maintenance:1,rate:28,occupancy:65,underground,charging:+(f.get("charging")||0)});state.satisfaction=clamp(state.satisfaction+.3,0,100);log(d.name+" etablert for "+kr(cost)+".");toast("Anlegget er oppført.")}
 closeModal();save();render();
 });
 const update=(change=false)=>{let type=$("#type").value,d=TYPES[type];if(change){$("#name").value="Ny "+d.name.toLowerCase();$("#capacity").value=d.capacity;$("#parkExtra").innerHTML=type==="parking"?selectField("Anleggstype","structure",[["above","Over bakken"],["below","Under bakken"]],"above")+field("Andel ladeplasser (%)","charging",20,"number",0,100):""}let cost=buildCost(type,+$("#capacity").value||0,$("#quality").value,$("#structure")?.value==="below");$("#costEstimate").textContent=d.county?"Anslått kommunal medfinansiering: "+kr(cost*.18)+" (avtale må godkjennes)":"Estimert investering: "+kr(cost)};
 $("#type").onchange=()=>update(true);$("#entry").oninput=()=>update(false);update(true)
}
function parkingForm(x,y,p){
 form("Gateparkering",field("Sonenavn","name",p?.name||"Sentrum","text")+'<div class="formgrid">'+field("Antall plasser","spaces",p?.spaces||14,"number",1,200)+field("Timepris (kr)","rate",p?.rate??32,"number",0,150)+field("Fra klokken (0–23)","from",p?.from??8,"number",0,23)+field("Til klokken (1–24)","to",p?.to??17,"number",1,24)+field("Belegg (%)","occupancy",p?.occupancy??65,"number",0,100)+'</div>'+check("Betaling lørdager","sat",p?.sat??true)+check("Betaling søndager","sun",p?.sun??false)+'<p class="sub">Soner med samme navn kan konfigureres samlet via Samferdsel. Ny parkeringsrute koster 0,15 mill. kr.</p>',"Lagre sone",f=>{if(+f.get("to")<=+f.get("from")){toast("Sluttiden må være etter starttiden.");return}if(!p&&!spend(.15))return;let a={id:p?.id||state.nextId++,x,y,name:String(f.get("name")).trim(),spaces:+f.get("spaces"),rate:+f.get("rate"),from:+f.get("from"),to:+f.get("to"),occupancy:+f.get("occupancy"),sat:f.has("sat"),sun:f.has("sun")};if(p)Object.assign(p,a);else state.parking.push(a);closeModal();save();render();toast("Parkeringssonen er lagret.")})
}
function tollForm(x,y,p){
 form("Bomstasjon",field("Navn","name",p?.name||"Bom "+(state.tolls.length+1),"text")+field("Takst (kr)","rate",p?.rate??25,"number",0,100)+field("Bomring / ordning (tom = individuell)","group",p?.group||"Ytre ring","text").replace("required","")+check("Felles timesregel innen samme bomring","hourRule",p?.hourRule??true)+field("Månedlig passeringstak (0 = ingen)","cap",p?.cap??60,"number",0,200)+field("Elbilrabatt (%)","ev",p?.ev??50,"number",0,100)+'<p class="sub">Veimyndigheten behandler nye bomstasjoner. Timesregel modelleres som redusert inntekt for stasjoner i samme bomring. Tak og elbilrabatt er foreløpig registrerte vilkår.</p>',"Lagre / søk",f=>{if(!p&&!spend(1.5))return;let a={id:p?.id||state.nextId++,x,y,name:String(f.get("name")),rate:+f.get("rate"),group:String(f.get("group")).trim(),hourRule:f.has("hourRule"),cap:+f.get("cap"),ev:+f.get("ev"),status:p?.status==="active"?"active":"pending"};if(p)Object.assign(p,a);else state.tolls.push(a);if(!p||a.status==="pending"&&!state.permits.some(v=>v.kind==="toll"&&v.target===a.id&&v.status==="pending"))state.permits.push({kind:"toll",target:a.id,name:"Bompengeavtale: "+a.name,status:"pending",due:state.month+2});closeModal();save();render();toast(a.status==="active"?"Bomtaksten er lagret.":"Avtalesøknad sendt.")})
}
function assetDetail(a){
 if(!a)return;let d=TYPES[a.type],base=buildCost(a.type,a.capacity,a.quality,a.underground),own=a.owner==="municipal";
 modal(a.name,'<div class="row"><span class="pill">'+d.name+'</span><span class="pill '+(a.condition<50?"warn":"good")+'">'+(own?"Kommunal":"Fylkeskommunal")+'</span></div><div class="line"></div><div class="row"><span>Kapasitet</span><b>'+fmt(a.capacity)+' '+d.unit+'</b></div><div class="row"><span>Alder</span><b>'+fmt(a.age)+' år</b></div><div class="row"><span>Bygningstilstand</span><b>'+fmt(a.condition)+' %</b></div><div class="bar"><i style="width:'+a.condition+'%;background:'+(a.condition<50?"#d29c50":"#087c66")+'"></i></div><div class="row"><span>Anslått erstatningskostnad</span><b>'+kr(base)+'</b></div>'+(a.type==="parking"?'<div class="row"><span>Månedlige parkeringsinntekter</span><b>'+kr(assetIncome(a))+'</b></div><div class="row"><span>Timepris / belegg</span><b>'+a.rate+' kr / '+a.occupancy+' %</b></div>':"")+'<div class="line"></div>'+(own?'<div class="stack">'+button("Reparasjon · "+kr(base*.1),"repair")+button("Rehabilitering · "+kr(base*.42),"rehab")+button("Bygg nytt · "+kr(base),"replace")+button("Endre kapasitet / oppgrader","expand","primary")+button("Driftsinnstillinger","settings")+'</div>':'<p class="notice">Fylkeskommunen eier bygget. Du har ikke myndighet til å utføre oppgraderinger direkte.</p>')+'<div class="actions">'+button("Vis på kart","locate")+'</div>');
 hook(v=>{
 if(v==="locate"){selected={x:a.x,y:a.y};tab="map";tool="inspect";closeModal();render();return}
 if(v==="expand"){form("Oppgrader "+a.name,field("Ny kapasitet ("+d.unit+")","capacity",a.capacity,"number",a.capacity,5000)+selectField("Standard","quality",[["low","Rimelig"],["normal","Normal"],["high","Høy"]],a.quality)+'<div class="notice" id="estimate"></div>',"Gjennomfør oppgradering",f=>{let cap=+f.get("capacity"),quality=f.get("quality"),cost=Math.max(1,buildCost(a.type,cap,quality,a.underground)-base)+base*.08;if(!spend(cost))return;a.capacity=cap;a.quality=quality;a.condition=Math.min(100,a.condition+10);log(a.name+" oppgradert.");save();closeModal();render();toast("Oppgradering gjennomført.")});let update=()=>$("#estimate").textContent="Investering: "+kr(Math.max(1,buildCost(a.type,+$("#capacity").value,$("#quality").value,a.underground)-base)+base*.08);$("#entry").oninput=update;update();return}
 if(v==="settings"){form("Driftsinnstillinger",field("Navn","name",a.name,"text")+selectField("Vedlikehold","maintenance",[["0.6","Minimum"],["1","Normalt"],["1.5","Forsterket"]],String(a.maintenance||1))+(a.type==="parking"?field("Timepris (kr)","rate",a.rate,"number",0,150)+field("Belegg (%)","occupancy",a.occupancy,"number",0,100)+field("Ladeplasser (%)","charging",a.charging||0,"number",0,100):""),"Lagre",f=>{a.name=String(f.get("name"));a.maintenance=+f.get("maintenance");if(a.type==="parking"){a.rate=+f.get("rate");a.occupancy=+f.get("occupancy");a.charging=+f.get("charging")}save();closeModal();render();toast("Driftsinnstillinger lagret.")});return}
 const cost=v==="repair"?base*.1:v==="rehab"?base*.42:base;if(!spend(cost))return;a.condition=v==="repair"?Math.min(100,a.condition+20):v==="rehab"?95:100;if(v==="replace")a.age=0;log(a.name+" oppgradert for "+kr(cost)+".");save();closeModal();render();toast("Tiltaket er gjennomført.");
 },$("#modalBody"))
}
function renderAssets(){
 $("#main").innerHTML=heading("Kommunale eiendommer","Tilstand, kapasitet, vedlikehold og investeringer",button("Plasser nytt bygg","new","primary"))+'<div class="cards">'+state.assets.map(a=>{let d=TYPES[a.type];return '<article class="card"><div class="row"><span class="pill">'+d.icon+' '+d.name+'</span><span class="pill '+(a.condition<50?"warn":"good")+'">'+fmt(a.condition)+' %</span></div><h3 style="margin-top:9px">'+esc(a.name)+'</h3><p>'+fmt(a.capacity)+' '+d.unit+' · '+(a.owner==="county"?"Fylkeskommunal":"Kommunal")+'</p><div class="bar"><i style="width:'+a.condition+'%;background:'+(a.condition<50?"#d19d4e":"#087c66")+'"></i></div><div class="row"><small>Tilstand</small>'+button("Administrer","a-"+a.id)+'</div></article>'}).join("")+'</div>';
 hook(v=>{if(v==="new"){setTool("facility")}else assetDetail(byId(+v.slice(2)))},$("#main"))
}
function renderFinance(){
 let b=budget();const rows=a=>a.map(([n,v])=>'<tr><td>'+n+'</td><td>'+kr(v)+'</td></tr>').join("");
 $("#main").innerHTML=heading("Kommuneøkonomi","Månedlig budsjett • alle beløp er simulerte.")+'<div class="layout"><div class="stack"><section class="panel"><h2>Driftsbudsjett</h2><table class="table"><thead><tr><th>Inntekter</th><th>Per måned</th></tr></thead><tbody>'+rows(b.income)+'<tr><td><b>Sum inntekter</b></td><td><b>'+kr(b.totalIn)+'</b></td></tr></tbody></table><div class="line"></div><table class="table"><thead><tr><th>Utgifter</th><th>Per måned</th></tr></thead><tbody>'+rows(b.expense)+'<tr><td><b>Sum utgifter</b></td><td><b>'+kr(b.totalOut)+'</b></td></tr></tbody></table><div class="line"></div><div class="row"><b>Netto driftsresultat</b><strong class="'+(b.net>=0?"good":"bad")+'">'+kr(b.net)+'</strong></div></section><section class="panel"><h2>Kommunekassens utvikling</h2>'+(state.history.length?'<div class="chart">'+state.history.slice(-18).map(v=>'<div style="height:'+clamp(20+v.cash/Math.max(1,...state.history.map(a=>a.cash))*80,3,100)+'%" title="'+kr(v.cash)+'"></div>').join("")+'</div><div class="row"><small>'+date({month:state.history[0].month})+'</small><small>'+date()+'</small></div>':'<p class="sub">Gå til neste måned for å se utviklingen.</p>')+'</section></div><div class="stack"><section class="panel"><h3>Budsjettvedtak</h3><div class="row"><span>Skattesats (spillmodell)</span><b>'+dec(state.tax)+' %</b></div><div class="row"><span>Vedlikeholdsnivå</span><b>'+fmt(state.maintenance*100)+' %</b></div><div class="actions">'+button("Endre budsjett","budget","primary")+'</div></section><section class="panel"><h3>Gjeld og lån</h3><div class="row"><span>Gjeld</span><b>'+kr(state.debt)+'</b></div><div class="row"><span>Spillrente</span><b>4,7 %</b></div><div class="actions">'+button("Ta opp lån","loan")+button("Nedbetal gjeld","pay")+'</div></section></div></div>';
 hook(v=>{if(v==="budget")form("Budsjettvedtak",field("Skattesats (%)","tax",state.tax,"number",5,18,.1)+field("Vedlikeholdsnivå (%)","maintenance",state.maintenance*100,"number",40,160,5),"Vedta",f=>{state.tax=+f.get("tax");state.maintenance=+f.get("maintenance")/100;log("Nytt driftsbudsjett vedtatt.");save();closeModal();render()});else form(v==="loan"?"Ta opp lån":"Nedbetal gjeld",field("Beløp (mill. kr)","amount",50,"number",1,v==="loan"?2000:Math.max(1,Math.floor(state.debt))),"Bekreft",f=>{let n=+f.get("amount");if(v==="loan"){state.cash+=n;state.debt+=n}else{if(n>state.debt||!spend(n))return;state.debt-=n}log((v==="loan"?"Nytt lån: ":"Nedbetalt gjeld: ")+kr(n)+".");save();closeModal();render()})},$("#main"))
}
function renderTraffic(){
 let groups={};for(const p of state.parking)(groups[p.name]??=[]).push(p);
 $("#main").innerHTML=heading("Samferdsel og parkering","Veinett, bomringer og parkeringsinntekter")+'<div class="layout"><div class="stack"><section class="panel"><div class="row"><h2>Gateparkering</h2>'+button("Plasser sone","parking","primary")+'</div>'+(Object.entries(groups).map(([name,ps])=>'<div class="grant-row"><div><h3>'+esc(name)+'</h3><p>'+ps.length+' veiruter · '+fmt(ps.reduce((n,p)=>n+p.spaces,0))+' plasser</p><p>'+ps[0].from+'–'+ps[0].to+' · '+ps[0].rate+' kr/time (første rute)</p></div><div>'+button("Rediger sone","group-"+ps[0].id)+'</div></div>').join("")||'<p class="sub">Ingen parkeringssoner.</p>')+'</section><section class="panel"><div class="row"><h2>Bomstasjoner</h2>'+button("Plasser bom","toll","primary")+'</div>'+(state.tolls.map(a=>'<div class="grant-row"><div><h3>'+esc(a.name)+'</h3><p>'+esc(a.group||"Individuell")+' · '+a.rate+' kr · '+(a.hourRule?"Timesregel":"Enkeltpassering")+'</p><span class="pill '+(a.status==="active"?"good":"warn")+'">'+({active:"Aktiv",pending:"Til behandling",denied:"Avslått"}[a.status])+'</span></div>'+button("Rediger","t-"+a.id)+'</div>').join("")||'<p class="sub">Ingen bomstasjoner ennå.</p>')+'</section><section class="panel"><h2>Parkeringshus</h2>'+(state.assets.filter(a=>a.type==="parking").map(a=>'<div class="grant-row"><div><h3>'+esc(a.name)+'</h3><p>'+fmt(a.capacity)+' plasser · '+a.rate+' kr/time</p><b class="good">'+kr(assetIncome(a))+'/mnd</b></div>'+button("Administrer","a-"+a.id)+'</div>').join("")||'<p class="sub">Ingen parkeringshus.</p>')+'</section></div><section class="panel"><h2>Avtaler og veimyndigheter</h2><p class="sub">Fylkesvei, riksvei, skoler og nye bomstasjoner krever behandling i spillmodellen.</p>'+(state.permits.slice().reverse().map(a=>'<div class="history-item"><b>'+esc(a.name)+'</b><div>'+({approved:"Godkjent",pending:"Behandles innen "+date({month:a.due}),denied:"Avslått"}[a.status])+'</div></div>').join("")||'<p class="empty">Ingen avtaler sendt.</p>')+'</section></div>';
 hook(v=>{if(v==="parking"||v==="toll"){setTool(v)}else if(v.startsWith("a-"))assetDetail(byId(+v.slice(2)));else if(v.startsWith("t-")){let a=state.tolls.find(a=>a.id===+v.slice(2));tollForm(a.x,a.y,a)}else{let p=state.parking.find(a=>a.id===+v.slice(6)),old=p.name;form("Endre hele sonen",field("Sonenavn","name",p.name,"text")+field("Timepris (kr)","rate",p.rate,"number",0,150)+field("Fra kl.","from",p.from,"number",0,23)+field("Til kl.","to",p.to,"number",1,24)+check("Lørdag","sat",p.sat)+check("Søndag","sun",p.sun),"Lagre alle ruter",f=>{if(+f.get("to")<=+f.get("from")){toast("Ugyldig betalingstid.");return}for(let q of state.parking.filter(p=>p.name===old))Object.assign(q,{name:String(f.get("name")),rate:+f.get("rate"),from:+f.get("from"),to:+f.get("to"),sat:f.has("sat"),sun:f.has("sun")});save();closeModal();render();toast("Hele sonen er oppdatert.")})}},$("#main"))
}
function renderGrants(){
 let available=openGrants();
 $("#main").innerHTML=heading("Tilskuddsportalen","36 fiktive ordninger • utlysninger varierer fra måned til måned.")+'<div class="layout"><section class="panel"><h2>Åpne utlysninger</h2><div class="grant-list">'+available.map(g=>{let a=state.applications.find(a=>a.grant===g.id&&a.status==="pending");return '<div class="grant-row"><div><span class="pill">'+g.sector+'</span><h3>'+g.name+'</h3><p>Egenandel '+fmt(g.match*100)+' % av prosjektet · behandling 2–3 mnd.</p><small>'+(TYPES[g.type]?.name||({road:"Veinett",residential:"Boligområder",industry:"Næringsareal",commercial:"Sentrum"}[g.type]||"Kommunalt prosjekt"))+'</small></div><div class="stack" style="text-align:right"><span class="amount">'+kr(g.amount)+'</span>'+ (a?'<span class="pill warn">Til behandling</span>':button("Søk","g-"+g.id,"primary"))+'</div></div>'}).join("")+'</div></section><section class="panel"><h2>Mine søknader</h2>'+(state.applications.slice().reverse().map(a=>'<div class="history-item"><b>'+GRANTS[a.grant].name+'</b><div class="'+(a.status==="approved"?"good":a.status==="denied"?"bad":"")+'">'+({approved:"Innvilget",denied:"Avslått",pending:"Svar innen "+date({month:a.due})}[a.status])+'</div></div>').join("")||'<p class="empty">Du har ikke søkt på tilskudd ennå.</p>')+'<div class="notice" style="margin-top:12px">I denne versjonen avregnes tilskudd og egenandel direkte når søknaden innvilges. Prosjektbinding og rapportering kommer senere.</div></section></div>';
 hook(v=>{let g=GRANTS[+v.slice(2)],own=g.amount*g.match/(1-g.match);modal("Søk: "+g.name,'<p>Kommunen søker om midler til prosjektet. Innvilgelse avhenger av kommunens tillit, tilgjengelig egenandel og en simulert konkurranse.</p><div class="row"><span>Tilskudd</span><b>'+kr(g.amount)+'</b></div><div class="row"><span>Kommunal egenandel</span><b>'+kr(own)+'</b></div><div class="row"><span>Total prosjektverdi</span><b>'+kr(g.amount+own)+'</b></div><div class="actions">'+button("Send søknad","submit","primary")+'</div>');hook(()=>{state.applications.push({grant:g.id,status:"pending",due:state.month+2+Math.floor(rng()*2)});save();closeModal();render();toast("Søknad sendt.")},$("#modalBody"))},$("#main"))
}
function renderPolitics(){
 const next=48-state.month%48;
 $("#main").innerHTML=heading("Politikk og kommunestyre","Tillit, valg og prioriteringer")+'<div class="cards"><section class="card"><h3>Innbyggernes tillit</h3><strong class="big">'+fmt(state.satisfaction)+' %</strong><div class="bar"><i style="width:'+state.satisfaction+'%"></i></div><p>Påvirkes av skattesats, vedlikehold og beslutninger.</p></section><section class="card"><h3>Kommunevalg</h3><strong class="big">'+fmt(next)+' måneder</strong><p>Til neste valg</p><span class="pill '+(state.government?"good":"warn")+'">'+(state.government?"Styrende flertall":"Forhandlingsrolle")+'</span>'+(state.lastElection?'<p>Sist valg: '+dec(state.lastElection.vote)+' %.</p>':'')+'</section><section class="card"><h3>Politisk handlingsrom</h3><p>Velg et tiltak som påvirker tilliten. Investeringer trekkes fra kommunekassen.</p><div class="stack">'+button("Innbyggermøte · 0,15 mill.","meeting")+button("Nærmiljøløft · 5 mill.","community")+button("Gratis fritidstilbud · 2 mill.","youth")+'</div></section></div><section class="panel" style="margin-top:12px"><h2>Siste vedtak og hendelser</h2>'+state.log.slice(0,25).map(l=>'<div class="history-item"><small>'+date({month:l.month})+'</small><br>'+esc(l.text)+'</div>').join("")+'</section>';
 hook(v=>{const data={meeting:[.15,.7,"Innbyggermøte"],community:[5,2.5,"Nærmiljøløft"],youth:[2,1.8,"Gratis fritidstilbud"]}[v];if(!spend(data[0]))return;state.satisfaction=clamp(state.satisfaction+data[1],0,100);log(data[2]+" gjennomført.");save();render();toast("Tiltak vedtatt.")},$("#main"))
}
function renderEvents(){
 let active=state.events.filter(e=>!e.resolved),closed=state.events.filter(e=>e.resolved);$("#main").innerHTML=heading("Saker til behandling","Dilemmaer og hendelser med reelle konsekvenser i spillet.")+'<div class="cards">'+(active.map(e=>'<article class="card"><span class="pill '+(e.kind==="fire"?"bad":"warn")+'">'+(e.kind==="fire"?"Hastesak":"Tilstandsrapport")+'</span><h3 style="margin-top:9px">'+esc(e.title)+'</h3><p>'+esc(e.text)+'</p><div class="row"><small>'+date({month:e.month})+'</small>'+button("Behandle sak","e-"+e.id,"primary")+'</div></article>').join("")||'<div class="panel empty">Ingen saker til behandling akkurat nå. Nye saker oppstår over tid.</div>')+'</div>'+(closed.length?'<div class="panel" style="margin-top:12px"><h2>Tidligere vedtak</h2>'+closed.map(e=>'<div class="history-item"><b>'+esc(e.title)+'</b><div>'+esc(e.choice||"Avsluttet")+(e.cost!=null?" · "+kr(e.cost):"")+'</div></div>').join("")+'</div>':"");
 hook(v=>{let e=state.events.find(e=>e.id===+v.slice(2)),a=byId(e.asset);if(!a){toast("Bygget finnes ikke lenger.");return}let cost=buildCost(a.type,a.capacity,a.quality);modal(e.title,'<p>'+esc(e.text)+'</p><div class="row"><span>Bygningstilstand</span><b>'+fmt(a.condition)+' %</b></div><div class="bar"><i style="width:'+a.condition+'%;background:#d39743"></i></div><div class="stack">'+button("Reparer · "+kr(cost*.12),"repair")+button("Full rehabilitering · "+kr(cost*.43),"rehab")+button("Riv og bygg nytt · "+kr(cost),"replace")+button("Utsett tiltaket · 0 kr","defer","danger")+'</div><p class="sub">Utsettelse kan redusere tillit og forverre byggets tilstand.</p>');hook(v=>resolveEvent(e,v),$("#modalBody"))},$("#main"))
}
function stop(){if(timer){clearInterval(timer);timer=null}}
function exportGame(){let blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Kommune-Norge-"+state.name.replace(/[^a-zA-Z0-9æøåÆØÅ-]/g,"-")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function newGame(target){form("Nytt spill",field("Navn på kommunen","name","Solvik kommune","text")+selectField("Startscenario","mode",[["city","Etablert kystkommune"],["rural","Distriktskommune"],["scratch","Ny kommune fra bunnen"]],"city"),"Start nytt spill",f=>{if(readSlots()[target]&&!confirm("Erstatte det eksisterende spillet i plass "+(target+1)+"?"))return;stop();slot=target;state=initial(String(f.get("mode")),String(f.get("name")).trim()||"Solvik kommune");tab="map";selected=null;tool="inspect";category=null;undoSnapshot=null;viewInitialized=false;pan={x:0,y:0};save();closeModal();render()})}
function saveMenu(){
 stop();category=null;selected=null;render();const slots=readSlots();modal("Lagring og innstillinger",'<p class="sub">Fremdrift lagres automatisk på enheten etter hvert vedtak og hver måned. Eksporter en kopi før sletting av nettstedsdata.</p><div class="slots">'+[0,1,2].map(i=>'<div class="slot"><div><b>'+(slots[i]?esc(slots[i].name):"Tom spillplass "+(i+1))+'</b><small>'+(slots[i]?date(slots[i]):"Ingen lagring")+(i===slot?" · Aktiv":"")+'</small></div><div class="actions" style="margin:0">'+(slots[i]&&i!==slot?button("Åpne","load-"+i):"")+button("Nytt","new-"+i)+'</div></div>').join("")+'</div><div class="line"></div><div class="actions">'+button("Eksporter lagring","export","primary")+button("Importer lagring","import")+'</div><input type="file" id="importFile" accept=".json,application/json" hidden><p class="sub" style="margin-top:12px">Kommune-Norge 0.2 • Kartbasert nettapp, lokal lagring. Ingen reklamer.</p>');
 hook(v=>{if(v==="export"){exportGame();return}if(v==="import"){$("#importFile").click();return}let i=+v.split("-")[1];if(v.startsWith("new"))newGame(i);else{slot=i;load();tab="map";selected=null;tool="inspect";category=null;undoSnapshot=null;viewInitialized=false;pan={x:0,y:0};closeModal();render()}},$("#modalBody"));
 $("#importFile").onchange=async e=>{try{let s=JSON.parse(await e.target.files[0].text());if(!valid(s))throw Error();if(!confirm("Erstatte aktivt spill med sikkerhetskopien?"))return;state=s;selected=null;category=null;undoSnapshot=null;viewInitialized=false;save();closeModal();render();toast("Sikkerhetskopien er gjenopprettet.")}catch{toast("Ugyldig eller inkompatibel sikkerhetskopi.")}};
}
$("#dialog").addEventListener("close",()=>{});$("#modalClose").onclick=closeModal;
$("#next").onclick=()=>{stop();advance()};$("#play").onclick=()=>{if(timer){stop();render()}else{timer=setInterval(()=>{if(!$("#dialog").open&&!preview&&tab==="map"&&!category)advance()},11000);render()}};$("#saveMenu").onclick=saveMenu;
window.addEventListener("resize",()=>{draw()});document.addEventListener("visibilitychange",()=>{if(document.hidden){stop();save();if($("#play"))$("#play").textContent="▶"}});window.addEventListener("pagehide",()=>save());
load();render();
if("serviceWorker" in navigator&&location.protocol!=="file:"){navigator.serviceWorker.register("./sw.js").catch(()=>{})}
