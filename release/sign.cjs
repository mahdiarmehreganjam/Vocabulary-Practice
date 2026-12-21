'use strict'
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path')
const [action,folder,version,repo,origin]=process.argv.slice(2)
const privateFile=path.resolve(folder,'release-private.pem')
if(action==='keygen'){
 fs.mkdirSync(folder,{recursive:true,mode:0o700})
 const pair=crypto.generateKeyPairSync('ed25519')
 fs.writeFileSync(privateFile,pair.privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'})
 console.log('Keep release-private.pem offline, outside the repositories.')
}else{
 const {verify,newer}=require('../desktop/updater.cjs')
 const key=crypto.createPrivateKey(fs.readFileSync(privateFile))
 const publicKey=crypto.createPublicKey(key).export({format:'pem',type:'spki'})
 if(!newer(version,'0.0.0')||!/^[-\w]+\/[-\w.]+$/.test(repo)||!origin.startsWith('https://')||new URL(origin).origin!==origin)throw Error('Invalid release parameters')
 if(action==='config'){
 fs.writeFileSync('build/payload/config.json',JSON.stringify({repo,origin,version,publicKey}))
 }else if(action==='sign'){
 const file=fs.readFileSync('build/Vocabulary-Setup-x64.exe')
 const body=Buffer.from(JSON.stringify({version,platform:'win-x64',repo,size:file.length,sha256:crypto.createHash('sha256').update(file).digest('hex')}))
 const manifest={body:body.toString('base64'),signature:crypto.sign(null,body,key).toString('base64')}
 verify(manifest,{publicKey,repo,version:'0.0.0'})
 fs.writeFileSync('build/update.json',JSON.stringify(manifest))
 }else throw Error('Unknown action')
}
