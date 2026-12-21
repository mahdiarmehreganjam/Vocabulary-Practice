'use strict'
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {spawn}=require('node:child_process')
function newer(a,b){
 const parse=v=>{if(!/^(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})$/.test(v))throw Error('version');return v.split('.').map(Number)}
 const x=parse(a),y=parse(b)
 for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i]
 return false
}
function verify(envelope,config){
 const body=Buffer.from(envelope.body,'base64')
 if(!crypto.verify(null,body,config.publicKey,Buffer.from(envelope.signature,'base64')))throw Error('signature')
 const info=JSON.parse(body)
 if(info.repo!==config.repo||info.platform!=='win-x64'||!Number.isSafeInteger(info.size)||info.size<1||info.size>150000000||!/^[a-f0-9]{64}$/.test(info.sha256))throw Error('manifest')
 if(!newer(info.version,config.version))return null
 return info
}
function checkFile(buf,info){
 if(buf.length!==info.size||crypto.createHash('sha256').update(buf).digest('hex')!==info.sha256)throw Error('integrity')
}
async function download(url,max){
 const res=await fetch(url,{signal:AbortSignal.timeout(180000),redirect:'follow'})
 if(!res.ok||new URL(res.url).protocol!=='https:'||Number(res.headers.get('content-length'))>max)throw Error('download')
 const pieces=[];let total=0
 for await(const chunk of res.body){total+=chunk.length;if(total>max)throw Error('size');pieces.push(chunk)}
 return Buffer.concat(pieces)
}
async function latest(config){
 const base='https://github.com/'+config.repo+'/releases/latest/download/update.json'
 return verify(JSON.parse(await download(base,16384)),config)
}
async function apply(info,config){
 const url='https://github.com/'+config.repo+'/releases/download/v'+info.version+'/Vocabulary-Setup-x64.exe'
 const buf=await download(url,info.size)
 checkFile(buf,info)
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'Vocabulary-'))
 const file=path.join(folder,'Vocabulary-Setup-x64.exe')
 fs.writeFileSync(file,buf,{flag:'wx'})
 checkFile(fs.readFileSync(file),info)
 const child=spawn(file,['--apply',String(process.pid)],{detached:true,stdio:'ignore',windowsHide:false})
 await new Promise((ok,no)=>{child.once('spawn',ok);child.once('error',no)})
 child.unref()
}
module.exports={latest,apply,verify,newer,checkFile}
