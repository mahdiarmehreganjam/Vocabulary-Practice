const el=id=>document.getElementById(id),bytes=async path=>{let r=await fetch(path);if(!r.ok)throw Error();return new Uint8Array(await r.arrayBuffer())},enc=s=>new TextEncoder().encode(s),sub=crypto.subtle
let active=false
async function license(){
 const alg={name:'ECDSA',namedCurve:'P-256'},key=await sub.importKey('spki',await bytes('public.der'),alg,false,['verify'])
 async function valid(v){return v&&Number.isSafeInteger(v.rev)&&await sub.verify({...alg,hash:'SHA-256'},key,Uint8Array.from(atob(v.sig),c=>c.charCodeAt(0)),enc('vocabulary-3.1|'+v.rev+'|'+v.state))}
 let v
 try{let old=JSON.parse(localStorage.getItem('vp44:license'));if(await valid(old))v=old}catch{}
 for(const url of ['https://raw.githubusercontent.com/mahdiarmehreganjam/Vocabulary-Practice/main/license/status.json','./status.json'])try{let r=await fetch(url+'?t='+Math.floor(Date.now()/60000),{cache:'no-store',signal:AbortSignal.timeout(4500)}),n=await r.json();if(await valid(n)&&(!v||n.rev>=v.rev)){v=n;localStorage.setItem('vp44:license',JSON.stringify(v));break}}catch{}
 return v?.state==='ACTIVE'
}
el('unlock').onsubmit=async e=>{
 e.preventDefault();el('go').disabled=true;let msg=el('notice');msg.textContent='بررسی مجوز…'
 try{
 if(!await license()){msg.textContent='مجوز فعال دریافت نشد. اتصال اینترنت را بررسی کن.';return}
 const b=await bytes('cards.bin'),p=await sub.importKey('raw',enc(el('pass').value.trim()),'PBKDF2',false,['deriveKey'])
 const k=await sub.deriveKey({name:'PBKDF2',salt:b.slice(0,16),hash:'SHA-256',iterations:600000},p,{name:'AES-GCM',length:256},false,['decrypt'])
 const raw=await sub.decrypt({name:'AES-GCM',iv:b.slice(16,28)},k,b.slice(28))
 const rows=new TextDecoder().decode(raw).split('\n').map(s=>{const [subject,lesson,category,id,front,back,level]=s.split('\t');return {subject,lesson,category,id,front,back,level}})
 const profile='vp44:user:'+el('person').value.trim();let saved={}
 try{saved=JSON.parse(localStorage.getItem(profile))||{}}catch{}
 el('pass').value='';el('gate').hidden=true;el('app').hidden=false
 study(rows.slice(0,872),saved,(key,val)=>{saved[key]=val;try{localStorage.setItem(profile,JSON.stringify(saved));return true}catch{return false}},rows.slice(872))
 active=true
 }catch(err){if(el('gate').hidden)throw err;msg.textContent=err.name==='OperationError'?'رمز درست نیست.':'خواندن داده‌ها ممکن نشد.'}finally{el('go').disabled=false}
}
async function refreshLicense(){if(active&&!await license())location.reload()}
addEventListener('online',refreshLicense);setInterval(refreshLicense,180000)
addEventListener('beforeinstallprompt',e=>{e.preventDefault();el('install').hidden=false;el('install').onclick=()=>e.prompt()})
if('serviceWorker' in navigator){
 const sw=navigator.serviceWorker
 sw.register('./sw.js').then(r=>{
 const offer=()=>{if(!r.waiting)return;el('update').hidden=false;el('update').onclick=()=>{sw.addEventListener('controllerchange',()=>location.reload(),{once:true});r.waiting.postMessage('apply')}}
 offer();r.onupdatefound=()=>{const worker=r.installing;worker.onstatechange=()=>{if(worker.state==='installed')offer()}}
 setInterval(()=>r.update().catch(()=>{}),3600000)
 })
}

