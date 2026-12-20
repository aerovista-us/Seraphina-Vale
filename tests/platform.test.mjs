import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadRegistry} from '../personas/registry.mjs';
import {loadRegisteredBundle,blankRecord,readRecord,writeRecord,deleteRecord} from '../personas/platform.mjs';
const read=async name=>JSON.parse(await readFile(new URL('../personas/'+name+'.json',import.meta.url)));
const registry=await loadRegistry(async url=>({ok:true,json:async()=>JSON.parse(await readFile(url))}));
const ids=['seraphina-vale','lenora-voss','byte'];
const activeIds=registry.list().map(p=>p.id);
const bundles=Object.fromEntries(await Promise.all(activeIds.map(async id=>[id,await loadRegisteredBundle(registry,id)])));
test('all three development personas match active registry and sibling contracts',()=>{
  assert.ok(ids.every(id=>activeIds.includes(id)));
  for(const id of activeIds) {
    const b=bundles[id];
    assert.equal(b.persona.id,id);assert.equal(b.voice.personaId,id);assert.equal(b.knowledge.personaId,id);
    assert.ok(b.appearance.assets.includes(b.appearance.portrait));
  }
});
test('unknown identity fails before loading anything outside registry',async()=>{
  await assert.rejects(loadRegisteredBundle(registry,'../unknown'),/not active/);
});
test('bundle drift rejected even when id matches',async()=>{
  const bad=structuredClone(bundles.byte);bad.persona.name='Wrong';
  const other={...registry,readBundle:async()=>bad};
  await assert.rejects(loadRegisteredBundle(other,'byte'),/differs/);
});
test('cross persona bundle rejected',async()=>{
  await assert.rejects(loadRegisteredBundle({...registry,readBundle:async()=>bundles['lenora-voss']},'byte'),/differs/);
});
test('saved topics and journal remain independent and scoped delete preserves other identities',()=>{
  const map=new Map();
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  for(const id of ids){
    const b=bundles[id],record=blankRecord(id);
    record.topics=[b.knowledge.entries[0].id];record.journal='Record of '+id;writeRecord(storage,b,record);
  }
  for(const id of ids)assert.equal(readRecord(storage,bundles[id]).journal,'Record of '+id);
  deleteRecord(storage,bundles.byte);
  assert.deepEqual(readRecord(storage,bundles.byte),blankRecord('byte'));
  assert.equal(readRecord(storage,bundles['lenora-voss']).journal,'Record of lenora-voss');
  assert.equal(readRecord(storage,bundles['seraphina-vale']).journal,'Record of seraphina-vale');
  assert.throws(()=>writeRecord(storage,bundles.byte,blankRecord('lenora-voss')),/Invalid character record/);
  assert.throws(()=>writeRecord(storage,bundles.byte,{...blankRecord('byte'),topics:['wrong']}),/Unknown saved topic/);
});

test('an additional persona uses the same runtime contract without application changes',async()=>{
  const extra=structuredClone(bundles.byte),id='future-guide';
  extra.persona.id=extra.voice.personaId=extra.knowledge.personaId=id;
  extra.persona.name='Future Guide';
  const manifest=await read('registry');
  manifest.personas.push({id,package:id+'.json',status:'active'});
  const files={'registry.json':manifest,[id+'.json']:extra.persona,[id+'.bundle.json']:extra,[id+'.knowledge.json']:extra.knowledge,[id+'.voice.json']:extra.voice};
  const api=await loadRegistry(async url=>({ok:true,json:async()=>files[url.pathname.split('/').pop()]}));
  assert.ok(api.list().some(p=>p.id===id));
  assert.equal((await loadRegisteredBundle(api,id)).persona.name,'Future Guide');
});
