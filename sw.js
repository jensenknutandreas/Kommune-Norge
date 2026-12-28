const CACHE="kommune-norge-0.10.0";
const FILES=["./","./index.html","./style.css","./data.js","./systems.js","./finance.js","./townmodel.js","./regional.js","./v08.js","./v09.js","./v10.js","./game.js","./manifest.webmanifest","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("kommune-norge-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).catch(()=>e.request.mode==="navigate"?caches.match("./index.html"):Response.error())));
});
