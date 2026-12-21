'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {service,account}=require('./auth.cjs')
async function start(){
 const env=process.env,repo=require('./vault.cjs')(env)
 if(process.argv[2]==='init'){
 const owner=await account(env.FIRST_ADMIN,env.FIRST_PASSWORD,true)
 await repo.write({users:[owner]})
 console.log('Initial directory created. Remove FIRST_ADMIN and FIRST_PASSWORD.')
 return
 }
 if(env.RENDER&&!env.TURSO_DATABASE_URL)throw Error('Persistent database required')
 const api=service(repo,env.TURSO_DATABASE_URL?require('./turso.cjs')(env):env.DB_FILE||'progress.sqlite')
 const cards=env.CARDS_GZIP?require('node:zlib').gunzipSync(Buffer.from(env.CARDS_GZIP,'base64')).toString():fs.readFileSync(env.CARD_FILE||path.join(__dirname,'../web/cards.json'),'utf8')
 if(!JSON.parse(cards).length)throw Error('Missing cards')
 const allowed=new Set(['/login','/logout','/ping','/me','/users','/state','/add','/remove','/role','/reset','/cards.json'])
 const server=http.createServer(async(req,res)=>{
 function reply(code,data){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(typeof data==='string'?data:JSON.stringify(data))}
 if(req.url==='/health'&&req.method==='GET')return reply(200,{online:true})
 if(!allowed.has(req.url)||req.method!=='POST'||req.headers['content-type']!=='application/json'||req.headers.origin)return reply(403,{error:'دسترسی ندارید'})
 try{
 let raw='';req.setEncoding('utf8')
 for await(const part of req){raw+=part;if(raw.length>150000)return reply(413,{error:'حجم زیاد'})}
 const body=JSON.parse(raw),sid=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
 const isCards=req.url==='/cards.json'
 const {code,data}=await api.handle(isCards?'/ping':req.url,body,sid)
 reply(code,isCards&&code===200?cards:data)
 }catch{reply(503,{error:'سرویس حساب‌ها در دسترس نیست. دوباره تلاش کنید.'})}
 })
 server.listen(Number(env.PORT||8080),env.BIND||'127.0.0.1')
}
start().catch(e=>{console.error('Startup failed:',e.message);process.exitCode=1})
