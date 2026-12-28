"use strict";
// Amounts are in millions of simulated NOK. Staffing is measured in full-time equivalents.
const OPS_PROFILE={
 school:[1/12,.071,.20,"welfare"],secondary:[1/11,.074,.20,"welfare"],
 kind:[1/5,.065,.24,"welfare"],club:[1/19,.062,.27,"welfare"],
 care:[.88,.080,.24,"welfare"],sports:[1/55,.062,.42,"culture"],
 culture:[1/45,.068,.40,"culture"],townhall:[.42,.081,.19,"economy"],
 fire:[.95,.081,.33,"property"],library:[1/25,.066,.32,"culture"],
 parking:[1/110,.062,.56,"traffic"],park:[1/85,.058,.40,"property"],
 energy:[.32,.089,.48,"utilities"],water:[1/95,.078,.55,"utilities"],sewer:[1/110,.078,.52,"utilities"],
 upper:[1/13,.076,.24,"welfare"],terminal:[1/35,.070,.40,"traffic"]
};
function money(v){return Math.abs(v)<1?fmt(v*1e6)+" kr":kr(v)}
function opDirector(a){return BUSINESS[a.type]?"culture":(OPS_PROFILE[a.type]?.[3]||"property")}
function recommendation(a){
 const d=TYPES[a.type],b=BUSINESS[a.type],p=OPS_PROFILE[a.type];
 const scale=b?Math.max(a.capacity/d.capacity,a.type==="amusement"?Math.sqrt(assetCells(a).length):0):1;
 const staffing=Math.max(1,Math.round(b?b.staff*Math.pow(scale,.72):a.capacity*p[0]));
 const salary=b ? .047 : p[1];
 const nonStaff=b?(.035+a.capacity/b.days*.001+.03+staffing*.047*.55):Math.max(.035,staffing*salary*p[2]+d.op/12*.15);
 return {staff:staffing,salary,nonStaff,budget:Math.ceil((staffing*salary+nonStaff)*12*10)/10};
}
// Scale by the actual completed facility rather than the old universal 150-FTE limit.
function businessStaffLimit(a,month=state?.month??0){
 const d=TYPES[a.type],capacityScale=Math.max(1,a.capacity/Math.max(1,d.capacity)),areaScale=Math.sqrt(Math.max(1,assetCells(a).length));
 const rideStaff=a.type==="amusement"?(a.rides||[]).filter(r=>r.due<=month).reduce((n,r)=>n+(PARK_RIDES.find(x=>x.id===r.type)?.staff||0),0):0;
 const limit=Math.ceil((150*Math.max(capacityScale,areaScale)+rideStaff*2)/10)*10;
 // Retain older saves with a staffing figure above the new size-dependent limit.
 return Math.max(limit,Math.ceil(a.ops?.staff||a.business?.staff||0));
}
function staffingContext(a){const regular=assetOps(a).staff,extra=a.type==="amusement"&&businessConfig(a).open?parkStats(a).staff:0;return {regular,extra,total:regular+extra,limit:BUSINESS[a.type]?businessStaffLimit(a):null,recommended:recommendation(a).staff}}
function assetOps(a){
 let r=recommendation(a);a.ops??={staff:BUSINESS[a.type]?businessConfig(a).staff:r.staff,budget:r.budget,auto:!BUSINESS[a.type],last:null};
 if(!Number.isFinite(a.ops.staff))a.ops.staff=r.staff;
 if(!Number.isFinite(a.ops.budget))a.ops.budget=r.budget;
 if(BUSINESS[a.type])businessConfig(a).staff=a.ops.staff;
 return a.ops;
}
function opResources(a,staff,budget){
 const r=recommendation(a),salary=staff*r.salary,available=Math.max(0,budget/12-salary);
 const supply=Math.min(r.nonStaff*1.5,Math.max(r.nonStaff*.42,available));
 const staffing=Math.min(1.2,staff/r.staff),funding=Math.min(1.15,supply/r.nonStaff);
 const quality=clamp(Math.round(a.condition*.21+staffing*59+funding*20),0,100);
 return {r,staff,salary,supply,quality,staffing,funding};
}
function opQuality(a){let o=assetOps(a);return opResources(a,o.staff,o.budget).quality}
function operatingReport(a,override=null,tour=null){
 const o=override||assetOps(a),q=opResources(a,o.staff,o.budget),d=TYPES[a.type];let income=0,other=q.supply,salary=q.salary;
 if(BUSINESS[a.type]){
  let c={...businessConfig(a),staff:o.staff};let copy={...a,business:c,ops:{...o}},p=venueForecast(copy,tour||tourismForecast());
  income=p.gross;salary=p.salary??(c.open?q.salary:q.salary*.25);other=Math.max(0,p.cost-salary);
 } else {
  if(REGION_TYPES[a.type]){let z=regionalOperating(a,q);income=z.income;other+=z.extra}
  if(a.type==="parking")income=assetIncome(a)*Math.min(1,q.quality/85);
  if(a.type==="energy")income=assetIncome(a)*Math.min(1,q.quality/85);
  if(a.type==="kind")income=a.capacity*.0015*Math.min(1,q.staffing);
  if(a.type==="care")income=a.capacity*.0035*Math.min(1,q.staffing);
  if(a.type==="sports"||a.type==="culture")income=a.capacity*.0006*Math.min(1,q.quality/85);
  if(a.type==="water"||a.type==="sewer")income=a.capacity*.001*Math.min(1,q.staffing);
  other*=((.8+.2*(a.maintenance||1))*(.8+.2*state.maintenance));
 }
 const costs=salary+other;
 const rideStaff=a.type==="amusement"&&businessConfig(a).open?parkStats(a).staff:0;
 return {income,costs,salary,other,net:income-costs,quality:q.quality,staff:o.staff,rideStaff,totalStaff:o.staff+rideStaff,budget:o.budget,recommended:q.r,over:costs-o.budget/12};
}
function ordinaryIncome(s=state){return s.pop*(s.tax*.000083+.00265)*12}
function normalizeFinance(s){
 s.fiscal??={year:Math.floor(s.month/12),limit:Math.max(12,ordinaryIncome(s)*.085),used:0,carry:0,grant:0,loanCredit:0,lastYear:null};
 for(let a of s.assets)assetOps(a);
 return s;
}
function fiscalRoll(){
 let f=state.fiscal,y=Math.floor(state.month/12);
 if(f.year===y)return;
 f.lastYear={year:f.year,used:f.used,limit:f.limit+f.carry+f.grant+f.loanCredit+(f.saleCredit||0)};
 f.carry=Math.min(ordinaryIncome()*.035,Math.max(0,f.limit+f.carry-f.used));
 f.year=y;f.used=0;f.grant=0;f.loanCredit=0;f.saleCredit=0;f.limit=Math.max(12,ordinaryIncome()*(city08().capitalPolicy??.085));
 log("Nytt budsjettår. Investerings- og tiltaksrammen er fornyet.");
}
function fiscalStatus(b=null){
 b=b||monthlyReserve08||budget();let f=state.fiscal;
 const factor=state.difficulty==="relaxed"?.75:state.difficulty==="difficult"?1.4:1.1;
 const reserve=Math.max(5,b.totalOut*factor),available=Math.max(0,state.cash-reserve);
 const remaining=Math.max(0,f.limit+f.carry+f.grant+f.loanCredit+(f.saleCredit||0)-f.used);
 const debtRoom=Math.max(0,ordinaryIncome()* .83-state.debt);
 return {reserve,available,remaining,free:Math.min(available,remaining),debtRoom,maxLimit:Math.max(12,ordinaryIncome()*.14),recommended:Math.max(12,ordinaryIncome()*.085)};
}
function authorizeExpense(n){
 if(!Number.isFinite(n)||n<0)return false;if(n===0)return true;
 fiscalRoll();const f=fiscalStatus();
 if(n>f.available+.00001){toast("For lite fri likviditet. Driftsreserven er skjermet.");return false}
 if(n>f.remaining+.00001){toast("Årsrammen er brukt opp. Åpne Økonomi for å vedta ny ramme eller lån.");return false}
 state.cash-=n;state.fiscal.used+=n;return true;
}
function settleOperations(){
 let tour=tourismForecast();
 for(let a of state.assets){let o=assetOps(a),r=operatingReport(a,null,tour);
 o.last={month:state.month,...r};if(a.owner==="municipal"&&o.auto&&state.month%12===0){o.staff=r.recommended.staff;o.budget=r.recommended.budget;if(state.admin?.units[opDirector(a)]?.priority==="savings"||state.lastBudget?.net<0){o.staff=Math.max(1,Math.round(o.staff*.85));o.budget=Math.round(o.budget*.85*100)/100}}}
}
function opDetail(a){
 if(!a)return;
 let o=assetOps(a),r=operatingReport(a),d=r.recommended,dir=DIRECTORS[opDirector(a)],own=a.owner==="municipal",last=o.last;
 const row=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>';
 modal(a.name,'<div class="row"><span class="pill">'+TYPES[a.type].name+'</span><span class="pill '+(r.quality>=70?"good":"warn")+'">'+r.quality+' % tjenestekvalitet</span></div><h3>Månedlig driftsregnskap</h3><div class="business-stats"><div><small>Inntekter</small><strong>'+money(r.income)+'</strong></div><div><small>Utgifter</small><strong>'+money(r.costs)+'</strong></div><div><small>Netto resultat</small><strong class="'+(r.net>=0?"good":"bad")+'">'+money(r.net)+'</strong></div><div><small>Årsverk totalt</small><strong>'+dec(r.totalStaff)+'</strong></div></div>'+(a.type==="amusement"?row("Grunnbemanning (du velger)",dec(r.staff))+row("Bemanning på åpne attraksjoner",dec(r.rideStaff)):"")+row("Lønn inkl. sosiale kostnader",money(r.salary))+row("Varer, drift og vedlikehold",money(r.other))+row("Vedtatt årsbudsjett",money(o.budget))+row("Forventede årsutgifter",money(r.costs*12))+row("Forventet budsjettavvik",'<span class="'+(r.over>0?"bad":"good")+'">'+money(-r.over*12)+'</span>')+(last?'<p class="sub">Forrige måned: '+money(last.income)+' inn, '+money(last.costs)+' ut. Kvalitet '+last.quality+' %.</p>':'<p class="sub">Prognose. Første regnskap kommer neste måned.</p>')+utilizationHtml(a)+grantVenueHtml09(a)+'<div class="line"></div><h3>Direktørens budsjettforslag</h3><p>'+esc(dir)+' · '+ADMIN_UNITS.find(u=>u.id===opDirector(a)).name+'</p>'+row("Anbefalt årsbudsjett (grunnbemanning)",money(d.budget))+row("Anbefalt grunnbemanning",dec(d.staff)+" årsverk")+row("Myndighet",o.auto?"Delegert (årlig)":"Manuelt vedtak")+'<p class="sub">Lønn må betales selv om vedtatt ramme er lavere. Små driftsrammer gir dårligere tilbud; for lav bemanning påvirker kvalitet og innbyggertilfredshet. Offentlige tjenester får normalt finansiering gjennom kommunens samlede skatte- og overføringsinntekter.</p>'+(own?'<div class="actions">'+button("Vedta budsjett og bemanning","edit","primary")+button("Godta direktørens forslag","accept")+'</div>':'<p class="notice">Ekstern eier – kun innsyn.</p>')+'<div class="actions">'+button("Bygg og kapasitet","building")+(BUSINESS[a.type]?button("Priser, program og besøk","business"):REGION_TYPES[a.type]?button("Virksomhetsdrift","port"):"")+'</div>');
 hook(v=>{if(v==="port")portDialog(a);if(v==="building")assetDetailStandard(a);if(v==="business")openBusiness(a);if(v==="edit")editOperations(a);if(v==="accept"&&own){if(BUSINESS[a.type])a.delegatedBusiness=false;o.staff=d.staff;o.budget=d.budget;o.auto=false;save();opDetail(a);render();toast("Direktørens forslag er vedtatt.")}},$("#modalBody"));
}
function editOperations(a){if(a.owner!=="municipal")return;
 let o=assetOps(a),d=recommendation(a);
 form("Driftsbudsjett – "+a.name,field(a.type==="amusement"?"Grunnbemanning (årsverk)":"Årsverk","staff",o.staff,"number",0,BUSINESS[a.type]?businessStaffLimit(a):Math.max(10000,d.staff*3,o.staff),.5)+budgetSliderField11("Årsbudsjett (mill. kr)","opbudget",o.budget,d.budget,Math.max(10000,d.budget*4,o.budget),.01)+check("La direktøren vedta neste års budsjett og bemanning automatisk","autoOps",false)+(a.type==="amusement"?'<p class="sub">Attraksjonene legger automatisk til '+fmt(parkStats(a).staff)+' årsverk når de er åpne. Bemanningsgrensen vokser med parkens kapasitet og areal.</p>':"")+'<p class="sub">Direktøren anbefaler '+dec(d.staff)+' årsverk og '+money(d.budget)+' årlig. Ved manuell styring beholdes tallene til du vedtar noe nytt. Automatisk drift vurderes ved årsskiftet og følger etatens mandat.</p><div class="notice" id="opPreview"></div>',"Vedta",f=>{if(BUSINESS[a.type])a.delegatedBusiness=false;o.staff=BUSINESS[a.type]?clamp(+f.get("staff"),0,businessStaffLimit(a)):+f.get("staff");o.budget=+f.get("opbudget");o.auto=f.has("autoOps");log(a.name+": ny driftsramme "+money(o.budget)+", "+dec(o.staff)+" årsverk.");save();opDetail(a);render();toast("Driftsbudsjett vedtatt.")});
 let update=()=>{let r=operatingReport(a,{staff:+$("#staff").value,budget:+$("#opbudget").value});$("#opPreview").innerHTML="Anslått tjenestekvalitet: <b>"+r.quality+" %</b><br>Utgifter "+money(r.costs)+"/mnd · netto "+money(r.net)+"/mnd<br>Årsavvik mot budsjettert drift: "+money(-r.over*12)};
 $("#entry").oninput=update;update();
}
function fiscalPanel(b){
 let f=fiscalStatus(b),s=state.fiscal;
 return '<section class="panel"><h3>Økonomisk handlingsrom</h3><div class="row"><span>Kommunekasse</span><b>'+kr(state.cash)+'</b></div><div class="row"><span>Skjermet driftsreserve</span><b>'+kr(f.reserve)+'</b></div><div class="row"><span>Fri likviditet</span><b>'+kr(f.available)+'</b></div><div class="row"><span>Årsramme inkl. overføring, tilskudd, salg og lån</span><b>'+kr(s.limit+s.carry+s.grant+s.loanCredit+(s.saleCredit||0))+'</b></div><div class="row"><span>Brukt i år</span><b>'+kr(s.used)+'</b></div><div class="row"><span>Disponibelt til nye vedtak</span><b class="'+(f.free>0?"good":"bad")+'">'+kr(f.free)+'</b></div><div class="bar"><i style="width:'+clamp(s.used/Math.max(1,s.limit+s.carry+s.grant+s.loanCredit+(s.saleCredit||0))*100,0,100)+'%"></i></div><p class="sub">Kassebeholdning er ikke det samme som penger til nye tiltak. Løpende drift og avdrag kommer først. Årsrammen følger kommunens ordinære inntekter.</p>'+button("Vedta årsramme","capital","primary")+'</section>';
}
function capitalForm(){let f=fiscalStatus();form("Vedta årsramme",field("Ramme til investeringer og tiltak (mill. kr)","amount",Math.floor(Math.min(state.fiscal.limit,f.maxLimit)*10)/10,"number",0,Math.max(.01,Math.floor(f.maxLimit*10)/10),.1)+'<p class="sub">Økonomidirektøren anbefaler '+kr(f.recommended)+'. Øvre ramme er '+kr(f.maxLimit)+'. Godkjente lån, tilskudd og overført ramme kommer i tillegg. Driftsreserven kan ikke brukes til frivillige tiltak.</p>',"Vedta",v=>{let n=+v.get("amount");if(n>fiscalStatus().maxLimit+.001)return;state.fiscal.limit=n;save();closeModal();render()})}
function debtForm(v){let f=fiscalStatus(),max=v==="loan"?f.debtRoom:Math.min(state.debt,f.available);if(max<.1){toast(v==="loan"?"Gjeldstaket er nådd.":"Ingen fri likviditet til ekstra nedbetaling.");return}form(v==="loan"?"Ta opp investeringslån":"Ekstra nedbetaling",field("Beløp (mill. kr)","amount",Math.min(50,Math.floor(max*10)/10),"number",.1,Math.floor(max*10)/10,.1)+'<p class="sub">'+(v==="loan"?"Maksimal ny gjeld: "+kr(max)+". Lånet øker investeringsrammen, men gir renter og månedlige avdrag.":"Disponibelt etter driftsreserve: "+kr(max)+".")+'</p>',"Bekreft",f=>{let n=+f.get("amount"),s=fiscalStatus();if(v==="loan"){if(n>s.debtRoom+.00001)return;state.cash+=n;state.debt+=n;state.fiscal.loanCredit+=n}else{if(n>state.debt||n>s.available)return;state.cash-=n;state.debt-=n;state.fiscal.loanCredit=Math.max(0,state.fiscal.loanCredit-n)}log((v==="loan"?"Investeringslån: ":"Ekstra nedbetaling: ")+kr(n));save();closeModal();render()})}
