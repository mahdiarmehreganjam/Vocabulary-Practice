'use strict'
const crypto=require('node:crypto')
function vault({ACCOUNT_REPO,ACCOUNT_KEY,ACCOUNT_TOKEN},request=fetch){
 if(!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(ACCOUNT_REPO)||!ACCOUNT_TOKEN||!/^[a-f0-9]{64}$/i.test(ACCOUNT_KEY||''))throw Error('Missing private repository configuration')
 const key=Buffer.from(ACCOUNT_KEY,'hex'),url='https://api.github.com/repos/'+ACCOUNT_REPO
 async function github(suffix,body){
 const res=await request(url+suffix,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+ACCOUNT_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'Vocabulary-Account-Service'},method:body?'PUT':'GET',body:body?JSON.stringify(body):undefined})
 if(!res.ok)throw Error('Account store HTTP '+res.status)
 return res.json()
 }
 async function privateOnly(){
 const repo=await github('')
 if(repo.private!==true||repo.full_name.toLowerCase()!==ACCOUNT_REPO.toLowerCase()||repo.default_branch!=='main')throw Error('Expected private repository with main branch')
 }
 async function read(){
 await privateOnly()
 const file=await github('/contents/accounts.v1?ref=main')
 const raw=Buffer.from(file.content,'base64')
 const d=crypto.createDecipheriv('aes-256-gcm',key,raw.subarray(0,12))
 d.setAAD(Buffer.from(ACCOUNT_REPO));d.setAuthTag(raw.subarray(12,28))
 const users=JSON.parse(Buffer.concat([d.update(raw.subarray(28)),d.final()]).toString())
 if(!Array.isArray(users)||!users.some(u=>u.admin===true))throw Error('Invalid directory')
 return {users,sha:file.sha}
 }
 async function write({users,sha}){
 await privateOnly()
 const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv)
 c.setAAD(Buffer.from(ACCOUNT_REPO))
 const data=Buffer.concat([c.update(JSON.stringify(users)),c.final()])
 if(data.length>700000)throw Error('Directory capacity exceeded')
 const content=Buffer.concat([iv,c.getAuthTag(),data]).toString('base64')
 await github('/contents/accounts.v1',{branch:'main',message:'Update protected directory',sha,content})
 }
 return {read,write}
}
module.exports=vault
