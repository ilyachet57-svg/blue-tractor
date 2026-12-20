/* The release script stamps a fresh version for every game build.
   Cache only this game's entry point and icons. A connection is preferred
   on each new visit so a new release takes effect without clearing data. */
const ROOT=self.registration.scope
const PREFIX='blue-tractor:'+new URL(ROOT).pathname+':'
const CACHE=PREFIX+'bbf97dcd8606f8d8'
const main=new URL('index.html',ROOT).href
const assets=['index.html','manifest.webmanifest','icon-192.png','icon-512.png'].map(file=>new URL(file,ROOT).href)
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const store=await caches.open(CACHE)
    await store.addAll(assets.map(url=>new Request(url,{cache:'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  if(url.origin!==self.location.origin)return
  url.search='';url.hash=''
  const key=url.href===ROOT?main:url.href
  if(!assets.includes(key))return
  event.respondWith((async()=>{
    const store=await caches.open(CACHE)
    const saved=await store.match(key)
    if(saved&&key!==main)return saved
    try{
      const page=await fetch(event.request,{cache:'no-cache'})
      if(page.ok)return page
      return saved&&page.status>=500?saved:page
    }catch(error){
      if(saved)return saved
      throw error
    }
  })())
})
