import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadRegistry, validateKnowledge } from '../personas/registry.mjs';

const response = data => ({ok:true,json:async()=>data});
const api = await loadRegistry(async url => response(JSON.parse(await readFile(url))));
const library = await api.loadKnowledge();
const id = library.personaId;
const first = library.entries[0];

test('reference library matches package, is immutable and covers each category',async()=>{
  assert.equal(id,(await api.load()).id);
  assert.deepEqual([...new Set(library.entries.map(e=>e.kind))].sort(),['behavior','lore','reference']);
  assert.ok([library,library.entries,...library.entries].every(Object.isFrozen));
});
for (const [key,patch] of Object.entries({
  identity:{personaId:'someone-else'},schema:{schema:'wrong'},revision:{revision:0},
  fractional:{revision:1.5},extra:{url:'other'},duplicate:{entries:[first,first]},
  limit:{entries:Array.from({length:101},(_,i)=>({...first,id:'entry-'+i}))},
  type:{entries:null}
})) test('reject library '+key,()=>assert.throws(()=>validateKnowledge({...library,...patch},id)));
for (const [key,patch] of Object.entries({
  kind:{kind:'script'},id:{id:'../other'},extra:{prompt:'text'},blank:{text:' '},
  source:{source:null},title:{title:'x'.repeat(121)},length:{text:'x'.repeat(2001)}
})) test('reject entry '+key,()=>assert.throws(()=>validateKnowledge({...library,entries:[{...first,...patch}]},id)));

test('inactive or unknown identities make no requests and failures never fall back',async()=>{
  const requests=[];
  const personas=['active','draft','disabled'].map(status=>({id:status,status,package:status+'.json'}));
  const queue=[response({schema:'aerovista.persona.registry.v1',defaultPersona:'active',personas}),
    response(library),{ok:false},response({...library,personaId:'active',entries:[]})];
  const registry=await loadRegistry(async (url,options)=>{
    assert.equal(options.redirect,'error');
    requests.push(url.pathname.split('/').pop());
    return queue.shift();
  });
  for(const value of ['draft','disabled','../other','unknown']) await assert.rejects(registry.loadKnowledge(value),/not active/);
  await assert.rejects(registry.loadKnowledge(),/Invalid knowledge/);
  await assert.rejects(registry.loadKnowledge(),/unavailable/);
  assert.deepEqual((await registry.loadKnowledge()).entries,[]);
  assert.deepEqual(requests,['registry.json',...Array(3).fill('active.knowledge.json')]);
});
