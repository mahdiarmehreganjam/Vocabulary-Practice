'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),http=require('node:http')
const config=require('./config.json'),updater=require('./updater.cjs')
if(new URL(config.origin).origin!==config.origin||!config.origin.startsWith('https://')||!/^[-\w]+\/[-\w.]+$/.test(config.repo))throw Error('invalid configuration')
const local=crypto.randomBytes(24).toString('hex')
let origin,remoteKey,available,installing=false,checking,checked=0
const routes=['/state','/users','/role','/reset','/add','/remove','/login','/logout','/ping','/me','/cards.json']
const server=http.createServer(async(req,res)=>{
 function reply(code,data,type='application/json'){
 res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'"})
 res.end(typeof data==='string'?data:JSON.stringify(data))
 }
 try{
 const p=req.url
 if(req.headers.host!==new URL(origin).host)return reply(403,{})
 if(req.method==='GET'&&p==='/open/'+local){
 res.writeHead(303,{'Set-Cookie':'vp'+server.address().port+'='+local+'; HttpOnly; SameSite=Strict; Path=/','Location':'/','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});return res.end()
 }
 if(!req.headers.cookie?.split('; ').includes('vp'+server.address().port+'='+local))return reply(403,'برنامه را از میانبر ویندوز باز کنید.','text/plain')
 if(req.method==='GET'){
 const files={'/':[remoteKey?'study.html':'login.html','text/html'],'/style.css':['style.css','text/css'],'/account.js':['account.js','text/javascript']}
 if(remoteKey)files['/study.js']=['study.js','text/javascript']
 if(Object.hasOwn(files,p))return reply(200,fs.readFileSync(__dirname+'/'+files[p][0],'utf8'),files[p][1])
 return reply(404,{})
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403,{})
 let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;if(raw.length>150000)return reply(413,{})}
 const body=JSON.parse(raw)
 if(p==='/update'){
 if(Date.now()-checked>60000){
 checking??=updater.latest(config).finally(()=>checking=null)
 available=await checking;checked=Date.now()
 }
 return reply(200,{version:available?.version||null,current:config.version})
 }
 if(p==='/apply'){
 if(!available||body.version!==available.version||installing)return reply(409,{error:'نسخه معتبر نیست'})
 installing=true
 try{await updater.apply(available,config)}catch(e){installing=false;throw e}
 reply(200,{});setTimeout(()=>process.exit(0),1000);return
 }
 if(!routes.includes(p))return reply(404,{})
 if(!remoteKey&&p==='/me')return reply(200,{})
 if(!remoteKey&&p!=='/login')return reply(401,{error:'ورود لازم است'})
 const key=remoteKey
 if(p==='/logout')remoteKey=undefined
 const response=await fetch(config.origin+p,{method:'POST',redirect:'error',signal:AbortSignal.timeout(110000),headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:raw})
 const data=await response.json()
 if(p==='/login'&&response.ok){
 if(!/^[a-f0-9]{64}$/.test(data.sid))throw Error()
 remoteKey=data.sid;return reply(200,{})
 }
 if(response.status===401&&key===remoteKey)remoteKey=undefined
 reply(response.status,data)
 }catch{reply(503,{error:'ارتباط یا اعتبارسنجی ناموفق بود. اتصال به اینترنت را بررسی کنید.'})}
})
server.listen(0,'127.0.0.1',()=>{origin='http://127.0.0.1:'+server.address().port;console.log(origin+'/open/'+local)})
process.stdin.resume();process.stdin.on('end',()=>process.exit(0))
