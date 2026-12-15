// Training Tracker v10.0.2 – iOS app shell layout fix and video path compatibility.
const scope=self.registration.scope;
const family='training-tracker-'+scope+'-';
const cacheName=family+'v10.0.2';
const assets=['./','./index.html','./manifest.json','./icon-180.png','./icon-192.png','./icon-512.png'].map(path=>new URL(path,scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(family)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
function isVideo(res){return res.status===200&&/^video\/mp4(?:\s*;|$)/i.test(res.headers.get('content-type')||'')}
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);u.search='';
 if(req.method!=='GET')return;
 const relative=u.href.startsWith(scope)?u.href.slice(scope.length):'';
 const clip=relative.match(/^(?:clips\/)?([a-zA-Z0-9_-]+\.mp4)$/);
 if(clip){
  event.respondWith((async()=>{
   const root=new URL(clip[1],scope).href;
   const folder=new URL('clips/'+clip[1],scope).href;
   const range=req.headers.has('Range');
   const cache=await caches.open(cacheName);
   if(!range){const saved=await cache.match(root);if(saved)return saved;}
   let last=null;
   // Existing iPhone uploads place the files at the root. Also support the original folder.
   for(const target of [root,folder]){
    try{
     const headers=new Headers(req.headers);
     const res=await fetch(new Request(target,{headers,credentials:'same-origin'}));
     last=res;
     if(range&&res.status===206)return res;
     if(isVideo(res)){
      if(!range)try{await cache.put(root,res.clone())}catch{}
      return res;
     }
    }catch{}
   }
   return last||new Response('Video unavailable',{status:503});
  })());return;
 }
 if(!assets.includes(u.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName),key=req.mode==='navigate'?assets[1]:u.href;
  if(req.mode==='navigate'){
   try{const res=await fetch(req);if(res.ok){try{await cache.put(key,res.clone())}catch{}return res;}}catch{}
  }
  return (await cache.match(key))||fetch(req);
 })());
});
