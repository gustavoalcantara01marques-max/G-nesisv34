const V='genesis-v34';
const SHELL=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','js/core.js','js/security.js','js/memory.js','js/vr.js','js/pc.js','js/agent.js','js/sensors.js','js/mp.js','js/gestures24.js','js/flow.js','js/arc24.js','js/combat.js','js/watch.js','js/translate24.js','js/memdb.js','js/sys25.js','js/vision25.js','js/slam25.js','js/autonomy25.js','js/hg26.js','js/mapgeo27.js','js/base27.js','js/core27.js','js/work27.js','js/sdf27.wasm','js/kn27.js','js/map26.js','js/clean26.js','js/base28.js','js/world28.js','js/combat28.js','js/ov28.js','js/genesis29.js','js/v31.js','js/v32.js','js/v33.js','js/v34.js','js/sparring.js','js/termux34.js'];
const RUNTIME=['cdn.jsdelivr.net','esm.run','esm.sh','fonts.googleapis.com','fonts.gstatic.com','cdnjs.cloudflare.com'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    /* app: rede primeiro (pega sempre a versão nova), cache se estiver offline */
    e.respondWith(fetch(r).then(res=>{if(res&&res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));}return res;}).catch(()=>caches.match(r).then(h=>h||caches.match('index.html'))));
    return;
  }
  if(!RUNTIME.includes(u.hostname))return;
  /* bibliotecas: cache primeiro (não mudam) */
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));}return res;})));
});
