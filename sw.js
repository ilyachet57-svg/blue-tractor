/* The release script stamps a fresh version for every game build.
   Cache only this game's entry point, soundtrack and icons. A connection is preferred
   on each new visit so a new release takes effect without clearing data. */
const ROOT=self.registration.scope
const PREFIX='blue-tractor:'+new URL(ROOT).pathname+':'
const CACHE=PREFIX+'aad20c39bc77a2a7'
const main=new URL('index.html',ROOT).href
const song=new URL('evening.mp3',ROOT).href
// iOS asks for two bytes first, then requests playback and seek ranges.
// Cache the entire response once and synthesize the partial responses locally.
async function audioRange(saved,range){
  const match=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(!match||!match[1]&&!match[2])return saved
  const data=await saved.arrayBuffer(),n=data.byteLength
  const start=match[1]?Number(match[1]):Math.max(n-Number(match[2]),0)
  const end=match[1]&&match[2]?Math.min(Number(match[2]),n-1):n-1
  if(start>end||start>=n)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}})
  return new Response(data.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
    'Content-Range':'bytes '+start+'-'+end+'/'+n}})
}
const assets=['summer.html','evening.mp3','index.html','manifest.webmanifest','icon-192.png','icon-512.png'].map(file=>new URL(file,ROOT).href)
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
    const range=event.request.headers.get('range')
    if(key===song&&saved&&range)return audioRange(saved,range)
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
