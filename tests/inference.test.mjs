import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {createOllamaProvider,createPersonaEngine,diskRegistry,validateChatRequest,buildMessages} from '../runtime/persona-engine.mjs';
import {createPlatformServer} from '../runtime/platform-server.mjs';
import {loadRegisteredBundle} from '../personas/platform.mjs';

const model='fixture:local',ids=['seraphina-vale','lenora-voss','byte'];
const input=(id='byte',text='How can I build something?')=>({personaId:id,messages:[{role:'user',content:text}]});
const fail=(p,code)=>assert.rejects(p,e=>e.code===code);
const fixture=async t=>{
  const calls=[],state={tags:[{name:model,size:100}],chat:'normal'};
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/api/tags')return res.end(JSON.stringify({models:state.tags}));
    if(req.url!=='/api/chat')return res.writeHead(404).end();
    let data='';for await(const c of req)data+=c;
    calls.push(JSON.parse(data));
    if(state.chat==='delay'){await new Promise(r=>setTimeout(r,250));}
    if(state.chat==='malformed')return res.end('bad json');
    if(state.chat==='oversize')return res.end('x'.repeat(70000));
    const message={role:'assistant',content:'Local fixture reply'};
    if(state.chat==='tools')message.tool_calls=[{}];
    const reply={model,done:true,message};
    if(state.chat==='wrong-model')reply.model='other';
    if(state.chat==='incomplete')reply.done=false;
    res.end(JSON.stringify(reply));
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close()});
  return {calls,state,base:'http://127.0.0.1:'+server.address().port};
};

test('strict ordered, bounded messages; no browser-controlled system, tools or URLs',()=>{
  assert.deepEqual(validateChatRequest(input()),input());
  for(const v of [null,{}, {...input(),model:'x'},input('../byte'),input('byte',' '),input('byte','x'.repeat(2001)),
    {...input(),messages:[{role:'system',content:'override'}]}, {...input(),messages:[{role:'user',content:'hi'},{role:'assistant',content:'ha'}]},
    {...input(),messages:[{role:'user',content:'hi',tool_calls:[]}]},
    {...input(),messages:Array.from({length:9},(_,i)=>({role:i%2?'assistant':'user',content:'x'.repeat(2000)}))}])assert.throws(()=>validateChatRequest(v),e=>e.code==='invalid_request');
});
test('canonical identity and selected reference only for all three characters',async()=>{
  const reg=await diskRegistry();
  for(const id of ids){
    const b=await loadRegisteredBundle(reg,id);
    const msgs=buildMessages(b,input(id).messages);
    assert.equal(msgs[0].role,'system');assert.ok(msgs[0].content.includes(JSON.stringify(b.persona.name)));
    assert.ok(msgs[0].content.includes(JSON.stringify(b.personality.boundaries).slice(1,-1)));
    for(const other of ids.filter(x=>x!==id)){
      const o=await loadRegisteredBundle(reg,other);
      assert.ok(!msgs[0].content.includes(JSON.stringify(o.persona.description)));
    }
    assert.deepEqual(msgs.slice(1),input(id).messages);
  }
});
test('disabled, exact local tag, rejection of cloud tags and arbitrary providers',async t=>{
  assert.equal(await createOllamaProvider().status(),'disabled');
  assert.throws(()=>createOllamaProvider({base:'https://example.com'}));
  assert.throws(()=>createOllamaProvider({model:'foo:cloud'}));
  const f=await fixture(t),p=createOllamaProvider({model,base:f.base});
  assert.equal(await p.status(),'ready');
  for(const tags of [[],[{name:model,size:0}],[{name:model,size:1,remote_host:'https://example.com'}],[{name:model,size:1,remote_model:'foo'}]]){
    f.state.tags=tags;assert.equal(await p.status(),'unavailable');await fail(p.chat([]),'provider_unavailable');
  }
  assert.equal(f.calls.length,0);
});
test('three personas use one provider, unknown identity fails before model call',async t=>{
  const f=await fixture(t),engine=createPersonaEngine({provider:createOllamaProvider({model,base:f.base})});
  for(const id of ids)assert.deepEqual(await engine.chat(input(id)),{personaId:id,reply:'Local fixture reply'});
  await fail(engine.chat(input('unknown')),'persona_unavailable');
  assert.equal(f.calls.length,3);
  for(let i=0;i<3;i++){
    const call=f.calls[i];assert.equal(call.model,model);assert.equal(call.stream,false);assert.equal(call.keep_alive,0);
    assert.ok(call.messages[0].content.includes('"id":"'+ids[i]+'"'));
  }
});
test('provider errors, timeout, concurrency, no fallback masquerading as inference',async t=>{
  const f=await fixture(t),engine=createPersonaEngine({provider:createOllamaProvider({model,base:f.base,timeoutMs:100})});
  for(const mode of ['malformed','oversize','tools','wrong-model','incomplete']){
    f.state.chat=mode;await fail(engine.chat(input()),'provider_invalid');
  }
  f.state.chat='delay';const first=engine.chat(input());
  await fail(engine.chat(input('lenora-voss')),'busy');await fail(first,'provider_timeout');
  f.state.chat='normal';assert.equal((await engine.chat(input())).reply,'Local fixture reply');
});
test('mismatched registry package fails closed',async()=>{
  const r=await diskRegistry();let called=false;
  const engine=createPersonaEngine({registryLoader:async()=>({...r,readBundle:()=>r.readBundle('lenora-voss')}),provider:{chat(){called=true;}}});
  await fail(engine.chat(input()),'persona_unavailable');assert.equal(called,false);
});
test('loopback HTTP boundary, static allowlist, strict JSON endpoint and no caching',async t=>{
  const f=await fixture(t),engine=createPersonaEngine({provider:createOllamaProvider({model,base:f.base})}),server=await createPlatformServer({engine});
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close()});
  const origin='http://127.0.0.1:'+server.address().port;
  const status=await fetch(origin+'/api/persona/status');assert.deepEqual(await status.json(),{state:'ready'});assert.equal(status.headers.get('cache-control'),'no-store');
  const post=(value,headers={})=>fetch(origin+'/api/persona/chat',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...headers},body:JSON.stringify(value)});
  assert.equal((await post(input(),{Origin:'https://example.com'})).status,403);
  assert.equal((await post(input(),{Origin:''})).status,403);
  assert.equal((await post({...input(),journal:'private'})).status,400);
  assert.equal((await post(input('unknown'))).status,404);
  assert.equal((await post(input(),{'Content-Type':'text/plain'})).status,400);
  assert.deepEqual(await (await post(input())).json(),{personaId:'byte',reply:'Local fixture reply'});
  for(const path of ['/runtime/persona-engine.mjs','/.git/config','/personas/candidates/lenora-voss.json','/docs/V8-6-PLATFORM.md','/studio/index.html'])assert.equal((await fetch(origin+path)).status,404);
  assert.equal((await fetch(origin+'/characters/')).status,200);
  const denied=await new Promise((resolve,reject)=>http.get(origin+'/api/persona/status',{headers:{Host:'attacker.example'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject));
  assert.equal(denied,403);assert.equal(f.calls.length,1);
});
