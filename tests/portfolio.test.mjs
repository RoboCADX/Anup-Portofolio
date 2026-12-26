import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {cadHandler} from '../api/cad.js'
import contact from '../api/contact.js'
import {seeds,seedRoot} from '../server/storage.js'

test('API with simulated Supabase Auth, database and private storage',async t=>{
  delete process.env.VERCEL
  const env={VITE_EMAILJS_SERVICE_ID:'test',VITE_EMAILJS_TEMPLATE_ID:'test',VITE_EMAILJS_PUBLIC_KEY:'public',
    VITE_SUPABASE_URL:'https://example.invalid',VITE_SUPABASE_PUBLISHABLE_KEY:'publishable'}
  const server=createServer((req,res)=>{
    req.portfolioEnv=env
    return req.url==='/contact'?contact(req,res):cadHandler(req,res,true)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const request=globalThis.fetch
  let cookie=''
  const call=(path,body,source=origin)=>request(origin+path,{
    method:body?'POST':'GET',body,headers:{origin:source,cookie,
      ...(typeof body==='string'?{'Content-Type':'application/json'}:{})}
  })
  const api=(action,body,source)=>call('/?action='+action,body,source)
  const post=(action,data)=>api(action,JSON.stringify(data))
  const list=async()=>await (await api('list')).json()
  const records=new Map((await seeds()).map(m=>[m.id,m]))
  const objects=new Map()
  const password=randomUUID()
  const sessionFor=sub=>'test.'+Buffer.from(JSON.stringify({sub,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.signature'
  const jwt=sessionFor('240b6aaf-71c8-4a01-ac4d-e8cc74193a87')
  const other=sessionFor(randomUUID())
  let loggedIn=false, migrated=false, corruptRead=false, failRead=false
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const path=new URL(url).pathname
    const {method,body,headers}=options
    assert.equal(headers.apikey,env.VITE_SUPABASE_PUBLISHABLE_KEY)
    const owner=loggedIn&&headers.Authorization==='Bearer '+jwt
    if(path==='/auth/v1/token'){
      const data=JSON.parse(body)
      if(data.password!==password)return Response.json({},{status:400})
      loggedIn=data.email==='owner@example.org'
      return Response.json({access_token:loggedIn?jwt:other,expires_in:3600})
    }
    if(path==='/auth/v1/logout'){loggedIn=false;return new Response()}
    // Simulate a stale, overly permissive RPC for another signed-in user.
    if(path==='/rest/v1/rpc/is_cad_owner')return Response.json(owner||headers.Authorization==='Bearer '+other)
    if(method!=='GET'&&!owner)return Response.json({},{status:403})
    if(path==='/rest/v1/cad_models'){
      if(!migrated)return Response.json({code:'PGRST205'},{status:404})
      if(method==='GET')return Response.json([...records.values()].filter(m=>owner||m.visible).map(data=>({data})))
      if(method==='DELETE')records.delete(new URL(url).searchParams.get('id').slice(3))
      if(method==='POST'){const row=JSON.parse(body);records.set(row.id,row.data)}
    }else{
      assert(path.startsWith('/storage/v1/object/'))
      const name=path.split('/').pop()
      if(method==='GET'&&failRead){
        failRead=false
        return new Response(null,{status:503})
      }
      if(method==='GET')return new Response(corruptRead?'incomplete':objects.get(name))
      if(method==='POST')objects.set(name,body)
      if(method==='DELETE')JSON.parse(body).prefixes.forEach(n=>objects.delete(n))
    }
    return new Response()
  })
  // A missing cloud catalog must never publish fallback records.
  assert.equal((await api('list')).status,503)
  migrated=true
  const first=(await seeds())[0]
  const id='&id='+first.id
  const signedOut=await api('session')
  assert.equal(signedOut.status,200)
  assert.equal(await signedOut.json(),null)
  for(const action of ['manage','save','save'+id,'import'+id,'delete'+id]){
    assert.equal((await api(action,action==='manage'?null:new FormData())).status,401)
  }
  for(const model of await seeds()){
    const file=await api('download&id='+model.id)
    assert.equal(file.status,200)
    assert.match(file.headers.get('content-disposition'),/^attachment;/)
    assert.deepEqual(Buffer.from(await file.arrayBuffer()),await readFile(join(seedRoot,model.id,model.source)))
  }
  assert.equal((await api('login','{}','https://example.org')).status,403)
  const email='owner@example.org'
  assert.equal((await post('login',{email,password:'invalid'})).status,401)
  assert.equal((await post('login',{email:'other@example.org',password})).status,403)
  const result=await post('login',{email,password})
  assert.equal(result.status,200)
  assert.match(result.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/)
  cookie=result.headers.get('set-cookie').split(';')[0]
  assert.equal((await result.json()).token,undefined)
  assert.equal((await api('session')).status,200)
  // A corrupt read must leave the original record intact and remove new objects.
  corruptRead=true
  assert.equal((await api('import'+id,new FormData())).status,502)
  assert.equal(objects.size,0)
  assert.equal(records.get(first.id).source,first.source)
  corruptRead=false
  for(const model of await seeds()){
    const query='&id='+model.id
    const copied=await api('import'+query,new FormData())
    assert.equal(copied.status,200)
    assert.equal((await copied.json()).bundled,false)
    for(const key of ['source','thumbnail','mesh']){
      assert.deepEqual(objects.get(records.get(model.id)[key]),await readFile(join(seedRoot,model.id,model[key])))
    }
    assert.equal(records.get(model.id).visible,model.visible)
    assert.equal(records.get(model.id).download,model.download)
  }
  assert.equal(objects.size,15)
  assert.equal((await api('import'+id,new FormData())).status,200)
  assert.equal(objects.size,15)
  failRead=true
  assert.deepEqual(Buffer.from(await (await api('download'+id)).arrayBuffer()),await readFile(join(seedRoot,first.id,first.source)))
  const data=new FormData()
  for(const key of ['title','description','software'])data.set(key,'Test')
  data.set('format','obj')
  data.set('model',new Blob(['bad']),'invalid.obj')
  const thumbnail=await readFile(join(seedRoot,first.id,first.thumbnail))
  data.set('thumbnail',new Blob([thumbnail]),'image.png')
  assert.equal((await api('save',data)).status,400)
  const obj='v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3'
  data.set('model',new Blob([obj]),'triangle.obj')
  const saved=await (await api('save',data)).json()
  assert.ok(saved.id)
  const item='&id='+saved.id
  assert.equal((await (await api('manage')).json()).length,6)
  assert.equal((await list()).length,5)
  assert.equal((await api('preview'+item)).status,404)
  data.delete('model')
  data.delete('thumbnail')
  data.set('title','Triangle')
  data.set('visible','on')
  assert.equal((await api('save'+item,data)).status,200)
  assert.equal((await list()).find(m=>m.id===saved.id).title,'Triangle')
  assert.equal((await api('preview'+item)).status,200)
  assert.equal((await api('download'+item)).status,404)
  data.set('download','on')
  assert.equal((await api('save'+item,data)).status,200)
  assert.equal(await (await api('download'+item)).text(),obj)
  assert.equal((await api('delete'+item,new FormData())).status,200)
  assert.equal((await api('download'+item)).status,404)
  data.delete('visible')
  assert.equal((await api('save'+id,data)).status,200)
  for(const action of ['mesh','preview','download'])assert.equal((await api(action+id)).status,404)
  assert.equal((await api('logout',new FormData())).status,200)
  assert.equal((await api('manage')).status,403)
  for(let i=0;i<2;i++)assert.equal((await post('login',{email,password:'incorrect'})).status,401)
  assert.equal((await post('login',{email,password:'incorrect'})).status,429)
  const params={name:'Example',email:'test@example.org',message:'Test'}
  for(let i=0;i<7;i++)assert.equal((await call('/contact','{}')).status,400)
  const submit=message=>call('/contact',JSON.stringify({...params,message}))
  const preflight=await submit(params.message)
  assert.equal(preflight.status,202)
  const reply=await preflight.json()
  assert.equal(reply.sent,undefined)
  assert.deepEqual(reply.submission.template_params,params)
  assert.equal((await submit(params.message)).status,409)
  for(let i=1;i<5;i++)assert.equal((await submit('message '+i)).status,202)
  assert.equal((await submit('next')).status,429)
})
