
const version='thela-sim-8a430ca8f299d292';
const assets=["chunk-EW4CT2XF.js","app.js","chunk-UGEWZUOD.js","chunk-4INWLFYZ.js","chunk-WHPIIEIZ.js","chunk-QG4RA2DW.js","chunk-VQ5LMTHW.js","chunk-2RFNEOWN.js","chunk-M7UTB53U.js","chunk-WUL4RRO7.js","chunk-OOJM4CTU.js","app.css","map-source.txt","tracks.json","pattanagere.geojson.gz","index.html","maplibre-gl-worker.mjs","schema.sql","preferences.sql","recovery.sql","needs.sql","upgrade.sql","lists.sql","email.sql","seed.sql","neighbours.sql","pglite.wasm","pglite.data","initdb.wasm","walkthrough.html","customer-mobile.png","vendor-mobile.png","admin-desktop.png","produce/0.webp","produce/1.webp","produce/2.webp","produce/3.webp","produce/4.webp","produce/5.webp","produce/6.webp","produce/7.webp","produce/8.webp","produce/9.webp","produce/10.webp","produce/11.webp","produce/12.webp","produce/13.webp","produce/14.webp","produce/15.webp","produce/16.webp","produce/17.webp","produce/18.webp","produce/19.webp","produce/20.webp","produce/21.webp","produce/22.webp","produce/23.webp","produce/24.webp"].map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:"reload"}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith("thela-sim-")&&key!==version)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 const file=new URL(e.request.url);
 if(file.pathname.endsWith('/maplibre-gl-worker.mjs'))file.search='';
 const url=e.request.url===self.registration.scope?new URL('index.html',self.registration.scope).href:file.href;
 if(e.request.method==='GET'&&assets.includes(url))e.respondWith(caches.open(version).then(c=>c.match(url)).then(r=>r||fetch(e.request)));
});
