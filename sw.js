const family='training-tracker-'+self.registration.scope+'-';
const cacheName=family+'v8.0.0';
const assets=['./','./index.html','./manifest.json','./icon-180.png','./icon-192.png','./icon-512.png'].map(path=>new URL(path,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(assets.map(url=>new Request(url,{cache:"reload"})));
 await self.skipWaiting()
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(family)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener("fetch",event=>{
 const req=event.request,u=new URL(req.url);u.search="";
 if(req.method!=="GET"||!assets.includes(u.href))return;
 event.respondWith((async()=>{
 const cache=await caches.open(cacheName),key=req.mode==="navigate"?assets[1]:u.href;
 if(req.mode==="navigate"){
 try{
 const res=await fetch(req);if(res.ok){await cache.put(key,res.clone());return res}
 }catch{}
 }
 return (await cache.match(key))||fetch(req)
 })())
})
