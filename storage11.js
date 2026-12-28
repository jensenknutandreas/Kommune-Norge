"use strict";
/* v0.11: Each slot has its own atomic IndexedDB record. Legacy saves are read, never deleted. */
const VERSION11="0.11.0", DB11="kommune-norge-storage", STORE11="saves";
let storage11={db:null,ready:false,blocked:false,records:new Map(),active:0,tail:Promise.resolve(),status:new Map(),pending:0,latest:new Map(),seq:0,legacy:{}};
function safeLocal11(k){try{return localStorage.getItem(k)}catch{return null}}
function legacySlots11(){let raw=safeLocal11(SLOTS);if(!raw)return {};let v=JSON.parse(raw);if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Ugyldig eldre lagringsregister");return v}
function request11(r){return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error("Lagring kunne ikke leses"))})}
function openDB11(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB){reject(Error("IndexedDB er utilgjengelig"));return}let r=indexedDB.open(DB11,1),timer=setTimeout(()=>reject(Error("Lagringsdatabasen svarer ikke")),12000);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE11))r.result.createObjectStore(STORE11,{keyPath:"key"})};r.onsuccess=()=>{clearTimeout(timer);resolve(r.result)};r.onblocked=()=>{clearTimeout(timer);reject(Error("Lagringsdatabasen er låst av en annen fane"))};r.onerror=()=>{clearTimeout(timer);reject(r.error||Error("Kunne ikke åpne lagringsdatabasen"))}})}
function allRecords11(db){return request11(db.transaction(STORE11,"readonly").objectStore(STORE11).getAll())}
function writeRecords11(records,expected=null){return new Promise((resolve,reject)=>{let tx,conflict=false;try{try{tx=storage11.db.transaction(STORE11,"readwrite",{durability:"strict"})}catch{tx=storage11.db.transaction(STORE11,"readwrite")}let store=tx.objectStore(STORE11);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||Error("Skriving mislyktes"));tx.onabort=()=>reject(conflict?Error("En annen åpen app har lagret nyere fremdrift. Eksporter denne økten og åpne på nytt."):tx.error||Error("Lagring avbrutt"));function put(){for(let rec of records)store.put(rec)}if(expected){let request=store.get(expected.key);request.onsuccess=()=>{if((request.result?.savedAt??null)!==expected.savedAt){conflict=true;tx.abort();return}put()}}else put()}catch(e){reject(e)}})}
async function encode11(text){if(typeof CompressionStream==="function"&&typeof DecompressionStream==="function"){try{let stream=new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));return {encoding:"gzip",data:await new Response(stream).arrayBuffer()}}catch{}}return {encoding:"json",data:text}}
async function decode11(rec){if(!rec)return null;if(rec.encoding==="json")return JSON.parse(rec.data);if(rec.encoding==="gzip"&&typeof DecompressionStream==="function"){let stream=new Blob([rec.data]).stream().pipeThrough(new DecompressionStream("gzip"));return JSON.parse(await new Response(stream).text())}throw Error("Komprimert fil kan ikke åpnes i denne nettleseren")}
function metadata11(s){return {name:String(s.name||"Kommune"),month:s.month,pop:s.pop,assets:s.assets?.length||0,savedAt:Date.now()}}
async function createRecord11(key,s,raw=null){raw=raw??JSON.stringify(s);return {key,...metadata11(s),...await encode11(raw)}}
function useRecords11(rows){storage11.records=new Map(rows.map(r=>[r.key,r]));storage11.active=Number.isInteger(storage11.records.get("active")?.slot)?storage11.records.get("active").slot:0}
async function initializeStorage11(){
 try{
  storage11.db=await openDB11();storage11.db.onversionchange=()=>{storage11.db.close();storage11.blocked=true;failSave11(Error("Lagringsdatabasen ble endret. Åpne appen på nytt."),state,slot)};
  useRecords11(await allRecords11(storage11.db));
  if(!storage11.records.has("migrated")){
   let legacy=legacySlots11(),rows=[];storage11.legacy=legacy;
   let active=Number(safeLocal11(ACTIVE)||0);if(![0,1,2].includes(active))active=0;
   for(let i=0;i<3;i++){if(legacy[i]){let old=await createRecord11("slot:"+i,legacy[i]);rows.push(old,{...old,key:"migration:"+i})}let prior=safeLocal11(KEY+"-backup-"+i);if(prior){try{rows.push(await createRecord11("legacy-backup:"+i,JSON.parse(prior),prior))}catch{}}}
   rows.push({key:"migrated",at:Date.now()},{key:"active",slot:active});
   await writeRecords11(rows);useRecords11(rows);storage11.justMigrated=!!legacy[active];
  }
  storage11.ready=true;slot=storage11.active;return true;
 }catch(e){storage11.blocked=true;storage11.initError=e;try{storage11.legacy=legacySlots11()}catch{storage11.legacy={};storage11.legacyInvalid=true}slot=Number(safeLocal11(ACTIVE)||0);console.error("Lagring:",e);return false}
}
function readSlots11(){let a={};for(let i=0;i<3;i++){let r=storage11.records.get("slot:"+i)||storage11.legacy[i];if(r)a[i]=r}return a}
function savedStamp11(i=slot){let r=storage11.records.get("slot:"+i);return r?.savedAt?new Date(r.savedAt).toLocaleString("nb-NO",{dateStyle:"short",timeStyle:"short"}):"Ikke bekreftet"}
function saveStatusText11(){if(storage11.blocked)return "Lagring utilgjengelig – eksporter";let o=storage11.status.get(slot);if(o?.error)return "Lagringsfeil – eksporter";if(o?.waiting)return "Lagrer …";let r=storage11.records.get("slot:"+slot);return r?"Lagret "+savedStamp11():"Ikke lagret ennå"}
function showSaveStatus11(){let el=$("#saveStatus11");if(el){el.textContent=saveStatusText11();el.classList.toggle("bad",storage11.blocked||!!storage11.status.get(slot)?.error)}let badge=$("#saveFailure11");if(badge){badge.hidden=!(storage11.blocked||storage11.status.get(slot)?.error);badge.textContent="⚠ Lagring feilet";badge.onclick=saveMenu}if(state&&$("#play"))$("#play").textContent=state.clock.running?"Ⅱ":"▶"}
function failSave11(e,origin,i){console.error("Kommune-Norge lagringsfeil:",e);storage11.status.set(i,{error:String(e?.name||"Feil")+": "+String(e?.message||e)});if(state===origin&&slot===i&&state?.clock){state.clock.running=false;toast("Lagring feilet. Spillet er pauset. Eksporter en sikkerhetskopi.");showSaveStatus11()}}
function saveGame11({forceBackup=false,forceWrite=false}={}){
 if(!state)return Promise.resolve(false);let origin=state,i=slot;
 if(saveBlocked08||storage11.blocked||!storage11.ready){failSave11(storage11.initError||Error("Lagringen er beskyttet eller utilgjengelig"),origin,i);return Promise.resolve(false)}
 let snapshot,raw,meta;try{if(state.context)trackContext();snapshot=packState(state);raw=JSON.stringify(snapshot);meta=metadata11(state)}catch(e){failSave11(e,origin,i);return Promise.resolve(false)}
 let sequence=++storage11.seq;storage11.latest.set(i,sequence);storage11.status.set(i,{waiting:true,sequence});showSaveStatus11();storage11.pending++;
 let job=async()=>{
  try{
   if(!forceBackup&&!forceWrite&&storage11.latest.get(i)!==sequence)return true;
   let r={key:"slot:"+i,...meta,...await encode11(raw)},prev=storage11.records.get(r.key),rows=[r,{key:"active",slot:i}];
   if(prev&&(forceBackup||prev.month!==r.month||!storage11.records.has("previous:"+i)))rows.push({...prev,key:"previous:"+i});
   await writeRecords11(rows,{key:r.key,savedAt:prev?.savedAt??null});
   for(let rec of rows)storage11.records.set(rec.key,rec);
   storage11.active=i;if(storage11.latest.get(i)===sequence)storage11.status.set(i,{savedAt:r.savedAt});
   if(slot===i)showSaveStatus11();return true;
  }catch(e){failSave11(e,origin,i);return false}finally{storage11.pending--}
 };
 let result=storage11.tail.then(job,job);storage11.tail=result.catch(()=>false);return result;
}
async function loadGame11(i=slot,{startup=false}={}){
 let old=null;saveBlocked08=false;
 try{
  if(storage11.records.has("slot:"+i))old=await decode11(storage11.records.get("slot:"+i));
  else if(storage11.blocked){old=storage11.legacy[i];if(!old&&storage11.legacyInvalid)throw Error("Eldre lagringsregister er skadet");if(!old)throw Error("Databasen er utilgjengelig. Start på nytt når den er tilgjengelig.")}
  let s=old?normalizeState(old):initial();if(!valid(s))throw Error("Ugyldig lagring");
  state=s;slot=i;cleanupRoadFurniture();trackContext();seedIntro();
  if(storage11.justMigrated||storage11.blocked){state.clock.running=false;state.clock.lastTick=Date.now()}
  if(!storage11.blocked){let ok=await saveGame11();if(!ok)state.clock.running=false}else failSave11(storage11.initError,state,slot);
  storage11.justMigrated=false;return true;
 }catch(e){console.error(e);saveBlocked08=true;if(startup){window.bootError09?.("Lagringen kunne ikke leses. Originalen er beskyttet. Prøv å åpne igjen.");return false}toast("Spillplassen kunne ikke åpnes. Ingen eksisterende lagring ble overskrevet.");return false}
}
async function importGame11(file){
 if(!file)return;let s;
 try{s=normalizeState(JSON.parse(await file.text()));if(!valid(s))throw Error("Ugyldig lagring")}catch(e){toast("Ugyldig eller inkompatibel sikkerhetskopi.");return false}
 if(!confirm("Erstatte aktivt spill med "+s.name+" fra "+date(s)+"?"))return false;
 if(state?.clock)state.clock.running=false;await storage11.tail;state=s;saveBlocked08=false;state.clock.running=false;state.clock.lastTick=Date.now();cleanupRoadFurniture();invalidateCatchment();invalidateRegion();invalidateMaritime();trackContext();resetView11();
 let ok=await saveGame11({forceBackup:true});closeModal();render();toast(ok?"Sikkerhetskopien er importert og lagret.":"Importert i minnet, men lagring feilet. Behold JSON-filen.");return ok
}
function resetView11(){tab="map";selected=null;category=null;tool="inspect";preview=null;undoSnapshot=null;viewInitialized=false;pan={x:0,y:0}}
async function restoreBackup11(key){let record=storage11.records.get(key);if(!record)return toast("Sikkerhetskopien finnes ikke.");if(!confirm("Gjenopprette "+record.name+" fra "+date(record)+"? Nyere fremdrift blir erstattet."))return;
 try{let s=normalizeState(await decode11(record));if(!valid(s))throw Error("Ugyldig sikkerhetskopi");if(state?.clock)state.clock.running=false;await storage11.tail;state=s;saveBlocked08=false;state.clock.running=false;state.clock.lastTick=Date.now();cleanupRoadFurniture();resetView11();let ok=await saveGame11({forceBackup:true});closeModal();render();toast(ok?"Sikkerhetskopien er gjenopprettet og lagret.":"Gjenopprettet i minnet. Automatisk lagring feilet.")}catch(e){toast("Sikkerhetskopien kunne ikke åpnes.")}
}
function backupsDialog11(){let rows=["previous:","migration:","legacy-backup:"].map(k=>storage11.records.get(k+slot)).filter(Boolean);modal("Lokale sikkerhetskopier",rows.length?rows.map(r=>'<div class="grant-row"><div><b>'+esc(r.key.startsWith("previous:")?"Forrige lagring":r.key.startsWith("migration:")?"Før v0.11":"Eldre migreringskopi")+'</b><p>'+esc(r.name)+' · '+date(r)+' · '+fmt(r.pop||0)+' innb.</p></div>'+button("Gjenopprett","restore11-"+r.key)+'</div>').join("")+'<p class="sub">Eksportert JSON oppbevares separat. Gjenoppretting erstatter aktiv spillplass.</p>':'<p>Ingen lokale kopier funnet. Bruk import av JSON-filen.</p>');hook(v=>{if(v.startsWith("restore11-"))restoreBackup11(v.slice(10))},$("#modalBody"))}
function exportGame11(){try{let current=packState(state),blob=new Blob([JSON.stringify(current)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Kommune-Norge-"+state.name.replace(/[^a-zA-Z0-9æøåÆØÅ-]/g,"-")+"-"+state.month+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),12000);toast("Sikkerhetskopi fra aktiv kommune klargjort.")}catch(e){toast("Eksport feilet. Behold appen åpen.")}}
async function checkUpdates11(){if(!navigator.onLine){toast("Koble til internett for å se etter oppdateringer.");return}try{let res=await fetch("./version.json?check="+Date.now(),{cache:"no-store"});if(!res.ok)throw Error();let v=await res.json();let reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.update();if(v.version===VERSION11){toast("Du har v"+VERSION11+" – siste publiserte versjon.");return}modal("Oppdatering tilgjengelig","<p>Publisert versjon: "+esc(v.version)+". Eksporter lagringen før du åpner appen på nytt.</p>"+button("Eksporter lagring","export11","primary")+button("Last inn på nytt","reload11"));hook(x=>{if(x==="export11")exportGame11();if(x==="reload11")location.reload()},$("#modalBody"))}catch{toast("Kunne ikke kontrollere versjonen akkurat nå.")}}
