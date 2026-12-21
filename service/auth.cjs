'use strict'
const crypto=require('node:crypto'),scrypt=require('node:util').promisify(crypto.scrypt)
const {DatabaseSync}=require('node:sqlite')
const token=()=>crypto.randomBytes(32).toString('hex')
const valid=name=>typeof name==='string'&&/^[\p{L}\p{N}_.-]{2,32}$/u.test(name)
const password=p=>typeof p==='string'&&p.length>=12&&p.length<=128
async function derive(pass,salt){
 return (await scrypt(pass,salt,64,{N:32768,r:8,p:3,maxmem:67108864})).toString('hex')
}
async function account(name,pass,admin){
 if(!valid(name)||!password(pass))throw Error('Invalid credentials format')
 const salt=token()
 return {name,id:crypto.randomUUID(),admin,salt,digest:await derive(pass,salt)}
}
function service(repo,filename){
 const db=typeof filename==="string"?new DatabaseSync(filename):filename
 const ready=db.exec("CREATE TABLE IF NOT EXISTS progress (id TEXT PRIMARY KEY, rev INTEGER DEFAULT 0, state TEXT DEFAULT '{}')")
 const sessions=new Map(),rates=new Map()
 const bad=(code,error)=>({code,data:{error}})
 const ok=(data={})=>({code:200,data})
 const denied=()=>bad(403,'اجازه دسترسی ندارید')
 const expired=()=>bad(401,'دوباره وارد شوید')
 function revoke(id){for(const [k,s] of sessions)if(s.id===id)sessions.delete(k)}
 function clean(){for(const [k,s] of sessions)if(s.until<=Date.now())sessions.delete(k)
 for(const [k,r] of rates)if(r.until<=Date.now())rates.delete(k)}
 const timer=setInterval(clean,60000);timer.unref()
 let busy=0,writes=Promise.resolve()
 function publicInfo({id,name,admin}){return {id,name,admin}}
 async function run(path,b,key){
 await ready
 const name=typeof b.name==='string'?b.name.trim().normalize('NFC'):''
 if(path==='/login'){
 if(!valid(name)||!password(b.pass))return bad(401,'نام کاربری یا رمز اشتباه است')
 const limit=rates.get(name)||{count:0,until:Date.now()+60000}
 if(++limit.count>8||busy>=4||rates.size>=5000)return bad(429,'کمی بعد تلاش کنید')
 rates.set(name,limit);busy++
 try{
 const {users}=await repo.read()
 const u=users.find(x=>x.name===name)
 const check=await derive(b.pass,u?.salt||token())
 if(!u||!crypto.timingSafeEqual(Buffer.from(check,'hex'),Buffer.from(u.digest,'hex')))return bad(401,'نام کاربری یا رمز اشتباه است')
 const sid=token()
 sessions.set(sid,{...publicInfo(u),until:Date.now()+28800000})
 await db.prepare('INSERT OR IGNORE INTO progress(id) VALUES(?)').run(u.id)
 return ok({sid})
 }finally{busy--}
 }
 const u=sessions.get(key)
 if(!u||u.until<=Date.now())return expired()
 if(path==='/logout'){sessions.delete(key);return ok()}
 if(path==='/ping')return ok({id:u.id})
 if(path==='/me')return ok({...publicInfo(u),...await db.prepare('SELECT state,rev FROM progress WHERE id=?').get(u.id)})
 if(path==='/state'){
 if(!Number.isSafeInteger(b.rev)||!b.state||typeof b.state!=='object'||Array.isArray(b.state))return bad(400,'داده نامعتبر')
 if(!(await db.prepare('UPDATE progress SET state=?,rev=rev+1 WHERE id=? AND rev=?').run(JSON.stringify(b.state),u.id,b.rev)).changes)return bad(409,'تغییر هم‌زمان در صفحه دیگر. صفحه را تازه کنید.')
 return ok()
 }
 if(!u.admin)return denied()
 const dir=await repo.read()
 const users=dir.users
 if(!users.some(x=>x.id===u.id&&x.admin))return denied()
 if(path==='/users')return ok(users.map(publicInfo))
 if(path==='/add'){
 if(!valid(name)||!password(b.pass)||typeof b.admin!=='boolean')return bad(400,'نام یا رمز نامعتبر است')
 if(users.some(x=>x.name===name))return bad(409,'این نام قبلاً ثبت شده است')
 users.push(await account(name,b.pass,b.admin))
 }else{
 const target=users.find(x=>x.id===b.id)
 if(!target)return bad(404,'حساب پیدا نشد')
 if(path==='/remove'||path==='/role'){
 if(path==='/role'&&typeof b.admin!=='boolean')return denied()
 if(target.admin&&users.filter(x=>x.admin).length===1&&(path==='/remove'||!b.admin))return bad(409,'آخرین مدیر باید باقی بماند')
 if(path==='/remove')users.splice(users.indexOf(target),1)
 else target.admin=b.admin
 }else if(path==='/reset'&&password(b.pass)){
 target.salt=token();target.digest=await derive(b.pass,target.salt)
 }else return denied()
 }
 await repo.write(dir)
 if(path!=='/add')revoke(b.id)
 if(path==='/remove')await db.prepare('DELETE FROM progress WHERE id=?').run(b.id)
 return ok()
 }
 let generation=0
 async function handle(path,b,key){
 if(path==='/login'){
 const before=generation
 const result=await run(path,b,key)
 if(before!==generation&&result.data.sid){sessions.delete(result.data.sid);return expired()}
 return result
 }
 if(!['/add','/remove','/reset','/role'].includes(path))return run(path,b,key)
 const next=writes.then(async()=>{const result=await run(path,b,key);if(result.code===200)generation++;return result})
 writes=next.catch(()=>{});return next
 }
 return {handle,close(){clearInterval(timer);db.close()}}
}
module.exports={service,account}
