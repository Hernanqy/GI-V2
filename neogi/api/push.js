const wp=require('web-push')
const crypto=require('node:crypto')
const config=require('../config.json')
const secret=process.env.VAPID_PRIVATE_KEY
const publicKey=process.env.VAPID_PUBLIC_KEY
const key=secret&&crypto.createHash('sha256').update('neoGI.devices.'+secret).digest()
function seal(obj){
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv)
 const body=Buffer.concat([c.update(JSON.stringify(obj)),c.final()])
 return Buffer.concat([iv,c.getAuthTag(),body]).toString('base64url')
}
function open(str){
 const b=Buffer.from(str,'base64url'),c=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
 c.setAuthTag(b.subarray(12,28))
 return JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString())
}
function safe(sub){
 const url=new URL(sub.endpoint)
 if(url.protocol!=='https:'||url.port||url.username||url.password||!['fcm.googleapis.com','web.push.apple.com','updates.push.services.mozilla.com','push.services.mozilla.com'].includes(url.hostname)&&!url.hostname.endsWith('.notify.windows.com')&&!url.hostname.endsWith('.push.apple.com'))throw Error()
 return {endpoint:url.href,keys:{auth:sub.keys.auth,p256dh:sub.keys.p256dh}}
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method==='GET')return res.json({publicKey:publicKey&&secret?publicKey:null})
 if(req.method!=='POST'||!req.headers.authorization?.startsWith('Bearer '))return res.status(401).end()
 const headers={apikey:config.key,Authorization:req.headers.authorization,'content-type':'application/json'}
 const rpc=async(op,args)=>{
 const r=await fetch(config.url+'/rest/v1/rpc/neogi_v1',{headers,method:'POST',body:JSON.stringify({op,args})})
 if(!r.ok)throw Error()
 return r.json()
 }
 const {op,args}=req.body||{}
 try{
 if(secret&&publicKey)wp.setVapidDetails('https://neogi-cultura-olavarria.vercel.app/',publicKey,secret)
 if(op==='subscribe'||op==='test'){
 if(!secret||!publicKey)return res.status(503).end()
 const {me}=await rpc('sync',{})
 const sub=safe(args.subscription)
 if(op==='subscribe')await rpc('device',{device:args.device,delivery:seal({me,sub})})
 else await wp.sendNotification(sub,JSON.stringify({test:true}),{TTL:60,timeout:4000})
 return res.json({ok:true})
 }
 if(!['send','order','advance','issue','resolve'].includes(op))return res.status(400).end()
 const result=await rpc(op,args)
 const jobs=await Promise.allSettled((result.push||[]).map(async d=>{
 const {me,sub}=open(d.delivery)
 if(me!==d.to)throw Error()
 await wp.sendNotification(safe(sub),JSON.stringify({chat:args.chat,n:d.n}),{TTL:3600,timeout:4500})
 }))
 return res.json({ok:true,failed:jobs.filter(j=>j.status==='rejected').length})
 }catch{return res.status(422).json({ok:false})}
}
