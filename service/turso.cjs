module.exports=({TURSO_DATABASE_URL:url,TURSO_AUTH_TOKEN:authToken},factory=require('@libsql/client/web').createClient)=>{
 if(!authToken||! /^(libsql|https):\/\/[a-zA-Z0-9-]+\.([a-zA-Z0-9-]+\.)*turso\.io$/.test(url))throw Error('Invalid Turso settings')
 const client=factory({url,authToken})
 return {
 exec:sql=>client.execute(sql),
 prepare:sql=>({
 run:async(...args)=>({changes:(await client.execute({sql,args})).rowsAffected}),
 get:async(...args)=>(await client.execute({sql,args})).rows[0]
 }),
 close:()=>client.close()
 }
}
