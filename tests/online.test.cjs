const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const vault=require('../service/vault.cjs'),{account,service}=require('../service/auth.cjs')
const {verify,newer,checkFile}=require('../desktop/updater.cjs')
const pass=crypto.randomUUID()
function fake(){
 let state={private:true,down:false,sha:0}
 const env={ACCOUNT_KEY:crypto.randomBytes(32).toString('hex'),ACCOUNT_REPO:'test/private',ACCOUNT_TOKEN:'test'}
 const request=async(url,opts)=>{
 if(state.down)throw Error('offline')
 if(!url.includes('/contents/'))return Response.json({private:state.private,default_branch:'main',full_name:'test/private'})
 if(opts.body){
 const body=JSON.parse(opts.body)
 if(state.sha&&body.sha!==String(state.sha))return new Response(null,{status:409})
 state.sha++;state.content=body.content
 }
 return Response.json({content:state.content,sha:String(state.sha)})
 }
 return {state,repo:vault(env,request)}
}
test('reject public or unavailable storage, corrupted ciphertext, duplicate bootstrap and stale write',async()=>{
 const {repo,state}=fake()
 const dir={users:[await account('owner',pass,true)]}
 await repo.write(dir)
 assert.ok(!Buffer.from(state.content,'base64').includes('owner'))
 await assert.rejects(repo.write(dir))
 const copy=await repo.read()
 assert.deepEqual(copy.users,dir.users)
 await repo.write(copy);await assert.rejects(repo.write(copy))
 state.private=false;await assert.rejects(repo.read());await assert.rejects(repo.write(dir))
 state.private=true;const buf=Buffer.from(state.content,'base64');buf[30]^=1;state.content=buf.toString('base64')
 await assert.rejects(repo.read())
 state.down=true;await assert.rejects(repo.read())
})
test('mandatory online login, equal administrators, no registration, immediate revocation',async t=>{
 const {repo,state}=fake(),root=await account('admin',pass,true)
 await repo.write({users:[root]})
 const api=service(repo,':memory:');t.after(()=>api.close())
 async function call(path,code,b={},sid){
 const r=await api.handle('/'+path,b,sid);assert.equal(r.code,code,path);return r.data
 }
 await call('setup',401);await call('register',401);await call('me',401)
 await call('login',401,{name:'admin',pass:crypto.randomUUID()})
 const a=(await call('login',200,{name:'admin',pass})).sid
 state.down=true;await assert.rejects(call('login',200,{name:'admin',pass}));state.down=false
 await call('remove',409,{id:root.id},a);await call('role',409,{id:root.id,admin:false},a)
 await call('add',200,{name:'second',pass,admin:true},a)
 const b=(await call('login',200,{name:'second',pass})).sid
 await call('add',200,{name:'pupil',pass,admin:false},b)
 await call('add',409,{name:'pupil',pass,admin:true},a)
 let c=(await call('login',200,{name:'pupil',pass})).sid
 for(const route of ['add','remove','role','reset','users'])await call(route,403,{id:root.id,admin:true},c)
 const student=await call('me',200,{},c)
 assert.equal(student.admin,false)
 await call('state',200,{rev:0,state:{progress:1,admin:true}},c)
 await call('state',409,{rev:0,state:{}},c)
 await call('users',403,{},c)
 assert.ok(!(await call('users',200,{},b)).some(x=>x.digest||x.salt))
 const n=crypto.randomUUID()
 await call('reset',200,{id:student.id,pass:n},a);await call('me',401,{},c)
 await call('login',401,{name:'pupil',pass})
 c=(await call('login',200,{name:'pupil',pass:n})).sid
 await call('role',200,{id:student.id,admin:true},b);await call('me',401,{},c)
 c=(await call('login',200,{name:'pupil',pass:n})).sid
 await call('users',200,{},c)
 await call('remove',200,{id:student.id},b);await call('ping',401,{},c)
 await call('login',401,{name:'pupil',pass:n})
 await call('logout',200,{},a);await call('users',401,{},a)
})
test('signature, platform, hash, version downgrade and tampering',()=>{
 const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519'),repo='example/practice'
 const config={publicKey,repo,version:'1.9.9'},bytes=Buffer.from('test')
 const info={version:'1.10.0',repo,platform:'win-x64',sha256:crypto.createHash('sha256').update(bytes).digest('hex'),size:4}
 const body=Buffer.from(JSON.stringify(info))
 const signed={body:body.toString('base64'),signature:crypto.sign(null,body,privateKey).toString('base64')}
 checkFile(bytes,verify(signed,config))
 assert.throws(()=>checkFile(Buffer.from('fake'),info))
 assert.throws(()=>verify({...signed,body:Buffer.from('{}').toString('base64')},config))
 assert.throws(()=>verify(signed,{...config,repo:'other/repo'}))
 assert.equal(verify(signed,{...config,version:'2.0.0'}),null)
 assert.equal(newer('2.0.0','2.0.0'),false)
 assert.throws(()=>newer('../3','1.0.0'))
})
test('persistent progress through async database adapter',async t=>{
 const db=new (require('node:sqlite').DatabaseSync)(':memory:')
 const adapter=require('../service/turso.cjs')({TURSO_DATABASE_URL:'libsql://sample.turso.io',TURSO_AUTH_TOKEN:'fake'},()=>({
 async execute(q){if(typeof q==='string')return db.exec(q)
 const stmt=db.prepare(q.sql)
 return q.sql.startsWith('SELECT')?{rows:stmt.all(...q.args)}:{rowsAffected:stmt.run(...q.args).changes}},
 close(){db.close()}
 }))
 const {repo}=fake()
 await repo.write({users:[await account('owner',pass,true)]})
 const api=service(repo,adapter);t.after(()=>api.close())
 const {data:{sid}}=await api.handle('/login',{name:'owner',pass})
 assert.equal((await api.handle('/state',{rev:0,state:{count:17}},sid)).code,200)
 assert.equal(JSON.parse((await api.handle('/me',{},sid)).data.state).count,17)
})
