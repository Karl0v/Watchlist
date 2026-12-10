const C="wl2-v12",I="wl2-img",A=["./","index.html","manifest.json","icon-180.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!==I).map(k=>caches.delete(k)))));self.clients.claim()});
const trim=c=>c.keys().then(k=>{if(k.length>400)c.delete(k[0])});
self.addEventListener("fetch",e=>{const q=e.request,u=new URL(q.url);if(q.method!=="GET")return;
 if(u.origin!==location.origin){if(q.destination==="image")e.respondWith(caches.open(I).then(c=>c.match(q).then(h=>h||fetch(q).then(r=>{if(r.ok||r.type==="opaque"){c.put(q,r.clone());trim(c)}return r}))));return}
 e.respondWith(fetch(q).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(q,cp));return r}).catch(()=>caches.match(q)))});
