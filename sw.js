"use strict";
const CACHE="training-app-shell-v1";
const ASSETS=["./index.html","./manifest.webmanifest","./icon.svg"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("training-app-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 const shell=new URL("./index.html",self.registration.scope).href;
 if(req.mode==="navigate"){
  event.respondWith(fetch(req).then(response=>{if(response.ok&& (url.href===shell||url.href===self.registration.scope)){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(shell,copy)));}return response;}).catch(()=>caches.open(CACHE).then(c=>c.match(shell)).then(r=>r||Response.error())));
 }else if(ASSETS.some(p=>new URL(p,self.registration.scope).href===url.href)){
  event.respondWith(caches.open(CACHE).then(c=>c.match(req)).then(r=>r||fetch(req)));
 }
});
