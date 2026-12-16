'use strict';
const prefix='aww-consultation-'+self.registration.scope+'-',cacheName=prefix+'f2fd8eaff9bd4a03afc96bd44b62e9b10df76efbb196419a7713d6d400a1f5dc';
const shell=['./','index.html','viewer.js','viewer.css','navigation.js','catalog.json','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
// Precache the same versioned assets used by index.html, including offline use.
const preload=shell.map(name=>/^(viewer\.(js|css)|navigation\.js)$/.test(name)?name+'?v=f2fd8eaff9bd4a03afc96bd44b62e9b10df76efbb196419a7713d6d400a1f5dc':name);
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(preload)).then(()=>self.skipWaiting())));
// Same-address migration: remove only the former AWW shell cache for this exact
// scope, once the new consultation shell has installed successfully.
const legacyPrefix='aww:'+self.registration.scope+':';
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName||k.startsWith(legacyPrefix)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;const url=new URL(event.request.url),base=new URL(self.registration.scope);
 if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
 const rel=url.pathname.slice(base.pathname.length);if(!shell.includes(rel||'./')&&!/^data\/[a-f0-9]{64}\.json$/.test(rel))return;
 const immutable=rel.startsWith('data/')||preload.includes(rel+url.search)&&url.search==='?v=f2fd8eaff9bd4a03afc96bd44b62e9b10df76efbb196419a7713d6d400a1f5dc';
 let save;
 const reply=(async()=>{
  const c=await caches.open(cacheName);
  if(immutable){
   const hit=await c.match(event.request);
   if(hit)return hit;
  }
  try{
   const response=await fetch(event.request);
   if(response.ok)save=c.put(event.request,response.clone());
   return response;
  }catch(e){
   const cached=await c.match(event.request);
   if(cached)return cached;
   throw e;
  }
 })();
 event.respondWith(reply);
 event.waitUntil(reply.then(()=>save).catch(()=>{}));
});
