const CACHE='voetbalwissel-offline-v41-tabs';
const ASSETS=['./','./index.html','./app-v41.js?v=41','./style.css?v=41','./themes.js?v=41','./update.js?v=41','./style.css','./update.js','./themes.js','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('voetbalwissel-offline-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',event=>{
  if(event.data&&event.data.type==='SKIP_WAITING')self.skipWaiting();
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  const url=new URL(event.request.url);
  if(/\/(index\.html|app\.js|style\.css|update\.js|themes\.js)$/.test(url.pathname)||url.pathname.endsWith('/')){
    event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));}return response;}).catch(()=>caches.match(event.request)));
  }else event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
