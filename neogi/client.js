'use strict'
const $=id=>document.getElementById(id)
const paths={
 search:'M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.2',
 edit:'M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M18 3l3 3-10 10-4 1 1-4Z',
 truck:'M2 17V5h12v12H9M2 17h3m9-9h4l4 5v4h-1m-7 0h3M16 9v4h5M9 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 people:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20c0-8 15-8 15 0m1-16a4 4 0 0 1 0 8m1 3q3 1 3 5',
 building:'M2 9l10-6 10 6H2zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
 down:'M6 9l6 6 6-6',back:'M15 5l-7 7 7 7',more:'M5 12h.4m6.3 0h.4m6.3 0h.4',
 plus:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19L19 5',
 send:'M3 3l19 9L3 21l3-9-3-9zM6 12h10',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V5ZM5 10v2a7 7 0 0 0 14 0v-2m-7 9v3',
 pic:'M3 3h18v18H3zM3 16l6-6 5 5 2-2 5 5M16 7h.2',
 list:'M9 5h11M9 12h11M9 19h11M3 5l1 1 2-3M3 12l1 1 2-3M3 19l1 1 2-3',
 check:'M4 12l5 5L20 6',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 reply:'M9 5l-6 6 6 6v-4c6 0 10 1 12 6 0-7-4-10-12-10z',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 alert:'M12 3l10 17H2zM12 9v5m0 3v.2',copy:'M8 8h13v13H8zM4 16H3V3h13v1'
}
function icon(k,size=21){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?3:1.85)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(b=>b.innerHTML=icon(b.dataset.icon,b.dataset.icon==='plus'?25:20))
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const time=t=>new Date(t).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false})
const day=t=>new Date(t).toDateString()===new Date().toDateString()?'Hoy':new Date(t).toLocaleDateString('es-AR',{day:'numeric',month:'short'})
const taskStates=['Sin tomar','Retiro pendiente','En traslado','Devolución pendiente','Completado']
const verbs=['Tomar pedido','Confirmar retiro','Confirmar entrega','Confirmar devolución']
function btn(act,html,cls='option',id='',label=''){return `<button class="${cls}" data-action="${act}" data-id="${id}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${html}</button>`}
function toast(t){clearTimeout(toastTimeout);$('toast').textContent=t;$('toast').classList.add('on');toastTimeout=setTimeout(()=>$('toast').classList.remove('on'),3400)}
function dialog(t,body){$('modal').innerHTML=`<div class="hd row"><h2>${esc(t)}</h2>${btn('close',icon('close'),'icon','','Cerrar')}</div>${body}`;$('modal').showModal();$('modal').scrollTop=0}
function closeModal(){$('modal').close()}

const config=require('./config.json')
const db=require('@supabase/supabase-js').createClient(config.url,config.key,{auth:{storageKey:'neogi-session',detectSessionInUrl:false}})
let me='',users={},rooms=[],chat='neo',posts=[],answers=[],toastTimeout,installer,working=false,syncing=false,epoch=0,older=false
const drafts={},uuid=()=>crypto.randomUUID()
const person=id=>users[id]||'Perfil inactivo'
const title=r=>r.name||person(r.members.find(x=>x!==me))
const room=()=>rooms.find(r=>r.id===chat)
const label=m=>m.task.issue||taskStates[m.task.step]
const iconCircle=i=>'<span class="ava" style="background:#e0f2ec;color:#006859">'+icon(i)+'</span>'
const err=()=>toast('No se pudo confirmar. Verificá la conexión y el estado del pedido.')
const rpc=async(op,args={})=>{
 const {data,error}=await db.rpc('neogi_v1',{op,args})
 if(error)throw error
 return data
}
async function api(op,args){
 const {data:{session}}=await db.auth.getSession()
 if(!session)throw Error()
 const r=await fetch('/api/push',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({op,args})})
 if(!r.ok)throw Error()
 const result=await r.json()
 if(result.failed)toast('Se guardó el mensaje. Algún dispositivo no recibió el aviso.')
}
function sidebar(){
 const q=norm($('search').value)
 const rows=[{name:'NEO',id:'neo',members:[]},...rooms]
 $('rooms').innerHTML=rows.filter(r=>norm(title(r)).includes(q)).map(r=>btn('enter',iconCircle(r.id==='neo'?'list':r.name?'people':'mic')+'<div class="grow"><b class="ellipsis" style="display:block">'+esc(title(r))+'</b><small>'+(r.id==='neo'?'Consultas privadas de GI':r.name?r.members.length+' integrantes':'Mensaje privado')+'</small></div>'+(r.unread?'<span class="badge">'+r.unread+'</span>':''),'room '+(chat===r.id?'active':''),r.id)).join('')
 $('sideProfile').innerHTML=btn('help',icon('info')+'<div class="grow"><b>'+esc(person(me))+'</b><small>Instalación y avisos</small></div>','row')
 const n=rooms.reduce((sum,r)=>sum+r.unread,0)
 document.title=(n?'('+n+') ':'')+'neoGI · Cultura'
 if(navigator.setAppBadge)(n?navigator.setAppBadge(n):navigator.clearAppBadge()).catch(()=>{})
}
function task(m){
 const t=m.task
 if(!t)return /^Pedido #/.test(m.body)?'':btn('order',icon('plus',16)+'Crear pedido',/traslad|llev|retir|devolv|entreg|transport/i.test(m.body)?'primary':'secondary',m.id)
 let a=btn('detail',esc(label(m))+' · '+esc(person(t.assignee)),'state',m.id)
 if(t.assignee===me&&t.step<4)a+='<div class="actions">'+(t.issue?btn('resolve','Resolver inconveniente','primary',m.id):btn('advance',verbs[t.step],'primary',m.id)+btn('issue',icon('alert',18),'secondary',m.id,'Informar demora'))+'</div>'
 return '<div class="task">'+a+'</div>'
}
function render(bottom=true){
 const neo=chat==='neo',r=room()
 $('head').innerHTML=btn('list',icon('back'),'icon mobile','','Chats')+btn(neo?'neo':'members','<div class="grow"><b>'+esc(neo?'NEO':title(r))+'</b><small class="ellipsis">'+(neo?'Solo vos ves las respuestas':r.members.length+' participantes')+'</small></div>','title')+(neo?'':btn('pending',icon('list',18)+'Pendientes','pill'))+btn('help',icon('info'),'icon','','Instalación y avisos')
 const old=$('thread').scrollTop
 const hint='<div class="date">Consultá los datos de GI con tus permisos.</div><div class="actions">'+['Agenda','Pendientes GI','Dependencias','Espacios','Mis pedidos'].map(q=>btn('ask',q,'primary',q)).join('')+'</div>'
 $('flow').innerHTML=(neo?hint:older?btn('older','Cargar anteriores','secondary'):'')+(neo?answers:posts).map(m=>'<article class="msg '+(m.author===me?'me':'')+'"><div class="bubble"><div class="by">'+esc(m.author==='neo'?'NEO':m.author===me?'Vos':person(m.author))+'</div><p>'+esc(m.body)+'</p><div class="meta"><time>'+day(m.sent)+' · '+time(m.sent)+'</time></div>'+(neo?'':task(m))+'</div></article>').join('')||'<div class="date">Escribí el primer mensaje</div>'
 $('thread').scrollTop=bottom?$('thread').scrollHeight:old
 $('msg').placeholder=neo?'Consultá a NEO':'Mensaje o @Neo agenda'
 $('submit').innerHTML=icon('send');$('submit').setAttribute('aria-label','Enviar')
 sidebar()
}
function viewing(){return !document.hidden&&$('chat').offsetWidth>0}
async function seen(){
 const r=room(),last=posts.at(-1)?.id
 if(!r?.unread||!last||!viewing()||$('thread').scrollHeight-$('thread').scrollTop-$('thread').clientHeight>50)return
 await rpc('seen',{chat,last})
 if(last===r.last){r.unread=0;sidebar()}
 if(navigator.serviceWorker){const reg=await navigator.serviceWorker.getRegistration();(await reg?.getNotifications({tag:r.id})||[]).forEach(n=>n.close())}
}
async function enter(id){
 drafts[chat]=$('msg').value;const seq=++epoch
 selected=null;pendingRows=[];const rows=id==='neo'?[]:await rpc('history',{chat:id})
 if(seq!==epoch)return
 chat=id;posts=rows;older=rows.length===80;$('msg').value=drafts[id]||''
 $('app').classList.remove('list');closeModal();render();await seen()
}
async function sync(force=false){
 if(!me||syncing&&!force)return
 const seq=epoch
 syncing=true
 try{
 const result=await rpc('sync')
 if(seq!==epoch)return
 users=Object.fromEntries(result.users.map(u=>[u.id,u.name]));rooms=result.rooms
 if(chat!=='neo'&&!room())return enter('neo')
 const r=room()
 if(r&&(force||r.last!==(posts.at(-1)?.id??null))){
 const rows=await rpc('history',{chat})
 if(seq!==epoch)return
 const bottom=force||$('thread').scrollHeight-$('thread').scrollTop-$('thread').clientHeight<80
 const earlier=force?[]:posts.filter(m=>m.id<rows[0]?.id)
 posts=[...earlier,...rows];older=earlier.length?older:rows.length===80
 render(bottom)
 }
 sidebar();await seen()
 }catch(e){if(e.code==='42501'||e.code==='PGRST301')return exit();throw e}
 finally{syncing=false}
}
async function start(){
 const {data:{session}}=await db.auth.getSession()
 if(!session)return
 try{
 const result=await rpc('sync')
 me=result.me;users=Object.fromEntries(result.users.map(u=>[u.id,u.name]));rooms=result.rooms
 $('start').hidden=true;$('app').hidden=false;$('password').value=''
 render()
 const requested=new URLSearchParams(location.search).get('chat')
 if(rooms.some(r=>r.id===requested))await enter(requested)
 history.replaceState(null,'','/')
 }catch(e){$('error').textContent=e.code==='42501'?'Tu perfil de GI no está activo.':'Falta conectar el chat a GI o la base no responde. No se modificaron tus datos.'}
}
$('login').onsubmit=async e=>{
 e.preventDefault();$('signin').disabled=true;$('error').textContent='Ingresando…'
 try{
 let email=$('user').value.trim().toLowerCase()
 if(!email.includes('@'))email+='@usuarios.gi-cultura.app'
 const {error}=await db.auth.signInWithPassword({email,password:$('password').value})
 if(error)throw error
 await start()
 }catch{$('error').textContent='No se pudo ingresar. Revisá tu usuario de GI, contraseña y conexión.'}
 finally{$('signin').disabled=false}
}
async function ask(q){
 if(chat!=='neo')await enter('neo')
 const s=norm(q)
 let lines=[]
 if(s.includes('pedido')){
 for(const r of rooms){for(const m of await rpc('pending',{chat:r.id}))if(m.task.assignee===me||m.author===me)lines.push(title(r)+' · '+label(m)+' · '+m.body)}
 }else{
 let query
 if(/agenda|evento|reunion/.test(s))query=db.from('entries').select('title,starts_at').in('kind',['evento','reunion']).neq('status','cancelado').gte('starts_at',new Date().toISOString()).order('starts_at')
 else if(/pendiente|gestion/.test(s))query=db.from('entries').select('title,due_date').eq('status','pendiente').order('due_date')
 else if(/dependencia|area/.test(s))query=db.from('areas').select('name').eq('active',true).order('name')
 else if(/espacio|sala/.test(s))query=db.from('spaces').select('name,locality').eq('active',true).order('name')
 if(query){
 const {data,error}=await query.limit(31)
 if(error)throw error
 lines=data.slice(0,30).map(x=>[x.starts_at&&new Date(x.starts_at).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires'}),x.title||x.name,x.locality,x.due_date].filter(Boolean).join(' · '))
 if(data.length>30)lines.push('Se muestran los primeros 30 resultados.')
 }else lines=['Probá con agenda, pendientes GI, espacios, dependencias o mis pedidos.']
 }
 answers.push({author:me,body:q,sent:Date.now()},{author:'neo',body:lines.join('\n\n')||'No encontré registros visibles para esta consulta.',sent:Date.now()})
 render()
}
$('composer').onsubmit=async e=>{
 e.preventDefault()
 const text=$('msg').value.trim()
 if(!text||working)return
 working=true;$('submit').disabled=true
 try{
 if(chat==='neo'||/^@neo\b/i.test(text)){ $('msg').value='';await ask(text) }
 else{
 const id=chat
 const key=id+'|'+text
 if(sendKey!==key){sendKey=key;nonce=uuid()}
 await api('send',{chat:id,text,nonce})
 sendKey=''
 if(chat===id&&$('msg').value.trim()===text){$('msg').value='';$('msg').oninput()}else if(drafts[id]?.trim()===text)drafts[id]=''
 await sync(true)
 }
 }catch{err()}finally{working=false;$('submit').disabled=false}
}
let sendKey,nonce
$('msg').oninput=()=>{const m=$('msg');m.style.height='auto';m.style.height=Math.min(m.scrollHeight,125)+'px'}
$('msg').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&innerWidth>760){e.preventDefault();$('composer').requestSubmit()}}
$('search').oninput=sidebar


const device=()=>localStorage.getItem('neogi-device-'+me)
async function off(){
 const reg=await navigator.serviceWorker?.getRegistration()
 const sub=await reg?.pushManager?.getSubscription()
 if(sub)await sub.unsubscribe()
 if(device())await rpc('off',{device:device()}).catch(()=>{})
 localStorage.removeItem('neogi-device-'+me)
 await navigator.clearAppBadge?.().catch(()=>{})
}
async function exit(){
 try{await off()}finally{await db.auth.signOut({scope:'local'});location.replace('/')}
}
function help(){
 dialog('neoGI en tu celular',
 '<p class="desc">Instalá la app y abrila desde el ícono. El sonido y la insignia dependen de los permisos y el modo de sonido del teléfono.</p>'+
 btn('install','Instalar en el celular','secondary full')+btn('share','Compartir enlace','secondary full')+
 btn('enable','Activar notificaciones','primary full')+btn('test','Probar aviso en este equipo','secondary full')+btn('disable','Desactivar avisos','secondary full')+btn('exit','Cerrar sesión','warn full'))
}
function notes(body){dialog('Avisos de neoGI','<p>'+esc(body)+'</p>')}
async function push(test){
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return notes('En iPhone usá iOS 16.4 o posterior y abrí neoGI desde la pantalla de inicio. En Android usá Chrome actualizado.')
 if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted')return notes('Habilitá las notificaciones de neoGI en los ajustes del celular.')
 const reg=await navigator.serviceWorker.ready
 const {publicKey}=await (await fetch('/api/push')).json()
 if(!publicKey)return notes('Faltan configurar las claves de notificaciones en Vercel.')
 let sub=await reg.pushManager.getSubscription()
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),v=>v.charCodeAt(0))})
 const id=device()||uuid()
 await api('subscribe',{subscription:sub,device:id})
 localStorage.setItem('neogi-device-'+me,id)
 if(test)await api('test',{subscription:sub})
 notes(test?'Se envió la prueba. Comprobá la notificación y el sonido en tu teléfono.':'Avisos activados. Podés probarlos desde Instalación y avisos.')
}
let selected
const people=ids=>ids.map(x=>btn('assign',esc(person(x)),'option',x)).join('')
async function action(a,id){
 const m=posts.find(x=>String(x.id)===id)||selected
 if(a==='close')return closeModal()
 if(a==='install'){
 if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return notes('Ya estás usando neoGI como aplicación.')
 if(installer){await installer.prompt();installer=null;return}
 return dialog('Instalar neoGI','<p><b>Android</b><br>Abrí el enlace con Chrome. Tocá ⋮ y elegí Instalar aplicación o Agregar a la pantalla principal.</p><p><b>iPhone</b><br>Abrí el enlace en Safari. Tocá Compartir y elegí Agregar a inicio. Si aparece la opción, activá Abrir como app web.</p><small>Abrí el ícono nuevo, ingresá con tu usuario de GI y tocá el botón de información para activar los avisos.</small>')
 }
 if(a==='share'){
 if(navigator.share)return navigator.share({title:'neoGI · Cultura',url:location.origin})
 await navigator.clipboard.writeText(location.origin);closeModal();return toast('Enlace copiado')
 }
 if(!me)return
 switch(a){
 case 'help':return help()
 case 'exit':return exit()
 case 'enable':case 'test':return push(a==='test')
 case 'disable':await off();return notes('Notificaciones desactivadas.')
 case 'list':$('app').classList.add('list');return
 case 'enter':return enter(id)
 case 'neo':return enter('neo')
 case 'ask':return ask(id)
 case 'members':return dialog(title(room()),room().members.map(x=>'<p>'+esc(person(x))+'</p>').join(''))
 case 'older':{
 const r=await rpc('history',{chat,before:posts[0].id})
 const h=$('thread').scrollHeight;posts.unshift(...r);older=r.length===80;render(false);$('thread').scrollTop+=$('thread').scrollHeight-h;return
 }
 case 'compose':{
 const ids=Object.keys(users).filter(x=>x!==me)
 return dialog('Nuevo chat',ids.length?'<p class="desc">Para un mensaje privado elegí una persona. Para un grupo, agregá también un nombre.</p><input id="group" type="text" maxlength="60" placeholder="Nombre del grupo (opcional)">'+ids.map(x=>'<label class="row"><input type="checkbox" value="'+x+'">'+esc(person(x))+'</label>').join('')+btn('group','Abrir conversación','primary full'):'<p>Se necesita otro perfil activo en GI.</p>')
 }
 case 'group':{
 const members=[...$('modal').querySelectorAll('input:checked')].map(n=>n.value)
 const title=$('group').value.trim()
 if(!members.length||members.length>1&&!title)return notes('Elegí integrantes y agregá un nombre si hay más de uno.')
 const c=await rpc('group',{members,title});await sync(true);return enter(c)
 }
 case 'pending':{
 const rows=await rpc('pending',{chat})
 selected=null
 pendingRows=rows
 return dialog('Pedidos abiertos',rows.map(x=>btn('detail','<div><b>#'+x.id+' · '+esc(label(x))+'</b><small>'+esc(x.body)+'</small></div>','option',x.id)).join('')||'<p>No hay pedidos abiertos.</p>')
 }
 case 'detail':{
 const p=posts.find(x=>String(x.id)===id)||pendingRows.find(x=>String(x.id)===id)
 selected=p
 return dialog('Pedido #'+p.id,'<p>'+esc(p.body)+'</p><p>Responsable · '+esc(person(p.task.assignee))+'</p>'+p.task.log.map(x=>'<p>'+esc(x.event)+'<small>'+esc(person(x.by))+' · '+day(x.at)+' '+time(x.at)+'</small></p>').join('')+task(p).replace(/<button class="state".*?<\/button>/,''))
 }
 case 'order':selected=m;return dialog('¿Quién se ocupa?', '<p class="desc">Incluye retiro, entrega y devolución.</p>'+people(room().members.filter(x=>users[x])))
 case 'issue':selected=m;return dialog('Informar demora','<input id="reason" type="text" maxlength="160" placeholder="¿Qué pasó?">'+btn('report','Guardar','primary full'))
 case 'assign':case 'report':case 'advance':case 'resolve':{
 const p=a==='assign'||a==='report'?selected:m
 const reason=$('reason')?.value.trim()
 if(a==='report'&&!reason)return
 await api(a==='assign'?'order':a==='report'?'issue':a,{chat,post:p.id,assignee:a==='assign'?id:undefined,reason,step:p.task?.step})
 closeModal();selected=null;pendingRows=[];await sync(true);return
 }
 }
}
let pendingRows=[]
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]')
 if(!b||b.disabled)return
 b.disabled=true
 try{await action(b.dataset.action,b.dataset.id)}
 catch(error){if(error.name!=='AbortError')notes('No se pudo completar la acción. Verificá la conexión y los permisos del dispositivo.')}
 finally{b.disabled=false}
})
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e})
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('/sw.js').catch(()=>toast('No se pudo activar el servicio de avisos.'))
 navigator.serviceWorker.addEventListener('message',async({data})=>{
 if(!me)return
 try{await sync(true);if(data.chat&&rooms.some(r=>r.id===data.chat))await enter(data.chat)}catch{err()}
 })
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync().catch(err)})
setInterval(()=>{if(!document.hidden&&me)sync().catch(()=>{document.title='Sin conexión · neoGI'})},5500)
db.auth.onAuthStateChange((kind,session)=>{if(me&&(kind==='SIGNED_OUT'||(session&&session.user.id!==me)))location.replace('/')})
start().catch(()=>{$('error').textContent='No se pudo conectar a GI.'})

