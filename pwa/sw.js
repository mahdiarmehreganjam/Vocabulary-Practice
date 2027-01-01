const cacheName='vocab44-2'
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','index.html','style.css','study.js','app.js','font.woff2','public.der','cards.bin','manifest.webmanifest','192.png','512.png'])))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onmessage=e=>{if(e.data==='apply')self.skipWaiting()}
self.onfetch=e=>{if(e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cacheName).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))}

