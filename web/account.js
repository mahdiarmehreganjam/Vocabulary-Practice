'use strict'
const get=id=>document.getElementById(id)
async function api(url,body={}){
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await res.json()
 if(!res.ok){
 if(res.status===401&&get('logout'))location.replace('/')
 throw Error(data.error||'درخواست انجام نشد')
 }
 return data
}
let saving=Promise.resolve(),version,store,failed=false,me
function persist(key,value){
 store[key]=value
 const state=structuredClone(store)
 saving=saving.then(async()=>{
 await api('/state',{state,rev:version});version++;failed=false;get('warning').hidden=true
 }).catch(e=>{failed=true;get('warning').hidden=false;get('warning').textContent='ذخیره نشد. '+e.message})
 return true
}
function notice(s){get('notice').textContent=s}
async function people(){
 const list=get('people'),rows=await api('/users')
 list.replaceChildren()
 const role=get('group').value
 const selected=rows.filter(u=>role==='all'||u.admin===(role==='admins'))
 get('total').textContent=selected.length.toLocaleString('fa-IR')+' حساب'
 for(const user of selected){
 const li=document.createElement('li')
 li.textContent=user.name+(user.admin?' · مدیر':' · دانش‌آموز')
 function button(label,fn){
 const b=document.createElement('button');b.textContent=label;b.className='outline-button'
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){notice(e.message)}finally{b.disabled=false}}
 li.append(b)
 }
 const edit=async(path,fields={})=>{
 await api(path,{id:user.id,...fields})
 if(user.id===me.id)return location.replace('/')
 notice('تغییر ثبت شد.');await people()
 }
 button(user.admin?'تبدیل به دانش‌آموز':'ارتقا به مدیر',async()=>{
 if(confirm('سطح دسترسی '+user.name+' تغییر کند؟ نشست‌های فعال او بسته می‌شود.'))await edit('/role',{admin:!user.admin})
 })
 button('تغییر رمز',()=>{
 get('resetTitle').textContent='رمز جدید برای '+user.name
 get('resetBox').showModal()
 get('resetForm').onsubmit=async e=>{
 e.preventDefault()
 const pass=get('newPass').value;get('resetForm').reset();get('resetBox').close()
 try{await edit('/reset',{pass})}catch(err){notice(err.message)}
 }
 })
 button('حذف',async()=>{if(confirm('حساب '+user.name+' و پیشرفت آن حذف شود؟'))await edit('/remove')})
 list.append(li)
 }
}
async function init(){
 me=await api('/me')
 const form=get('credentials')
 if(!me.id){
 if(get('logout'))return location.replace('/')
 }else{
 if(!get('logout'))return location.replace('/')
 store=JSON.parse(me.state);version=me.rev
 get('logout').onclick=async()=>{
 await saving
 if(failed&&!confirm('تغییرات ذخیره نشده است. خارج می‌شوید؟'))return
 try{await api('/logout')}finally{location.replace('/')}
 }
 if(me.admin){
 get('manage').hidden=false
 get('manage').onclick=()=>{get('panel').showModal();people().catch(e=>notice(e.message))}
 get('group').onchange=()=>people().catch(e=>notice(e.message))
 get('closePanel').onclick=()=>get('panel').close()
 get('cancelReset').onclick=()=>get('resetBox').close()
 get('resetBox').onclose=()=>get('resetForm').reset()
 }else{get('panel').remove();get('resetBox').remove()}
 study(await api('/cards.json'),store,persist)
 setInterval(async()=>{try{if((await api('/ping')).id!==me.id)location.replace('/')}catch{get('warning').hidden=false;get('warning').textContent='اتصال به سرور قطع است. ذخیره را بررسی کنید.'}},20000)
 }
 if(!me.id||me.admin)form.onsubmit=async e=>{
 e.preventDefault();get('submitUser').disabled=true
 try{
 const payload={name:get('username').value,pass:get('password').value}
 if(me.id){
 payload.admin=get('role').value==='admin'
 if(payload.admin&&!confirm('این حساب اختیار کامل مدیریت کاربران را خواهد داشت. ادامه می‌دهید؟'))return
 }
 await api(me.id?'/add':'/login',payload);form.reset()
 if(!me.id)return location.replace('/')
 get('group').value='all';notice('حساب ساخته شد.');await people()
 }catch(err){notice(err.message)}finally{get('submitUser').disabled=false}
 }
}
let announced
async function updates(manual){
 const button=get('update'),msg=get('updateNote')
 button.disabled=true
 try{
 const u=await api('/update')
 if(!u.version){if(manual)msg.textContent='نسخهٔ '+u.current+' آخرین نسخه است.';return}
 msg.textContent='نسخهٔ '+u.version+' آماده است.'
 if(!manual&&announced===u.version)return
 announced=u.version
 if(!confirm('نسخهٔ '+u.version+' منتشر شده است. دانلود و نصب شود؟ تمرین جاری بسته می‌شود و باید دوباره وارد شوید.'))return
 await saving
 if(failed)throw Error('پیش از نصب، مشکل ذخیره را برطرف کنید.')
 msg.textContent='در حال دانلود و بررسی امضای نسخه…'
 await api('/apply',{version:u.version})
 msg.textContent='نصب شروع شد. این صفحه را ببندید.'
 }catch(err){if(manual||announced)msg.textContent=err.message}finally{button.disabled=false}
}
get('update').onclick=()=>updates(true)
updates(false);setInterval(()=>updates(false),14400000)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
init().catch(()=>{const msg=get('warning')||get('notice');msg.hidden=false;msg.textContent='دریافت اطلاعات ناموفق بود. اتصال را بررسی کرده و صفحه را تازه کنید.'})
