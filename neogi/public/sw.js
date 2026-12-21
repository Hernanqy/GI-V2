self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',e=>e.waitUntil((async()=>{
 const data=e.data?.json()||{}
 const chat=String(data.chat||'')
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 windows.forEach(w=>w.postMessage({refresh:true}))
 if('setAppBadge' in navigator&&data.n>0)await navigator.setAppBadge(data.n).catch(()=>{})
 await self.registration.showNotification('neoGI · Cultura',{body:data.test?'Los avisos están activos en este equipo.':'Tenés mensajes nuevos.',icon:'/icon-192.png',badge:'/icon-96.png',tag:chat||'prueba',renotify:true,silent:false,data:{chat}})
})()))
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 e.waitUntil((async()=>{
  const chat=e.notification.data?.chat||''
  const w=(await self.clients.matchAll({type:'window',includeUncontrolled:true}))[0]
  if(w){await w.focus();w.postMessage({chat,refresh:true})}
  else await clients.openWindow('/?chat='+encodeURIComponent(chat))
 })())
})
