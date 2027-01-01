const root=self.registration.scope;
const C='pixel-farm:v329:'+root; // v32:缓存带版本,activate清旧
const F=['index.html','sea.html','manifest.json','icon.png'].map(name=>new URL(name,root).href);
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))}); // v15:新版本尽快接管,不再卡旧缓存
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('pixel-farm:')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);
 url.search='';
 // 游戏目录和 index.html 共用一份离线页面，只缓存本游戏的资源。
 const key=url.href===root?F[0]:url.href;
 if(!F.includes(key))return;
 const online=fetch(e.request,{cache:'no-cache'}); // v32:绕过HTTP缓存,新版尽快到达
 e.waitUntil(online.then(r=>{
  if(!r.ok)return;
  const copy=r.clone();
  return caches.open(C).then(c=>c.put(key,copy));
 },()=>{}));
 e.respondWith(online.catch(()=>caches.open(C).then(c=>c.match(key))));
});
