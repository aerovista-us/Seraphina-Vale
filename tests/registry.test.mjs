import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadRegistry, validateRegistry, validatePersona } from '../personas/registry.mjs';

const read = async name => JSON.parse(await readFile(new URL('../personas/'+name+'.json', import.meta.url)));
const manifest = await read('registry');
const base = await read(manifest.defaultPersona);
const entry = (id,status='active') => ({id,package:id+'.json',status});
const fixture = {...manifest, personas:[entry(base.id),entry('sample'),entry('hidden','draft'),entry('off','disabled')]};
const response = data => ({ok:true,json:async()=>data});

test('repository packages and default load from disk', async () => {
  const api = await loadRegistry(async (url,opts) => {
    assert.equal(opts.redirect,'error');
    assert.equal(opts.credentials,'same-origin');
    return response(JSON.parse(await readFile(url)));
  });
  assert.deepEqual(await api.load(),base);
  for (const {id} of api.list()) assert.equal((await api.load(id)).id,id);
});

test('active selection, immutable results and blocked requests', async () => {
  const requests=[];
  const api=await loadRegistry(async url=>{
    const name=url.pathname.split('/').pop();
    requests.push(name);
    return response(name==='registry.json'?fixture:{...base,id:'sample'});
  });
  assert.deepEqual(api.list().map(e=>e.id),[base.id,'sample']);
  assert.ok(Object.isFrozen(api.list()[0]));
  for (const id of ['hidden','off','unknown']) await assert.rejects(api.load(id),/not active/);
  const p=await api.load('sample');
  assert.ok(Object.isFrozen(p));
  assert.equal(p.id,'sample');
  assert.deepEqual(requests,['registry.json','sample.json']);
});

for (const [name,patch] of Object.entries({
  extra:{other:true}, version:{schema:'v2'}, inactive:{defaultPersona:'off'},
  duplicate:{personas:[entry(base.id),entry(base.id)]},empty:{personas:[]}
})) test('reject registry '+name,()=>assert.throws(()=>validateRegistry({...fixture,...patch})));

for (const [name,patch] of Object.entries({
  extra:{other:true},status:{status:'unknown'},path:{package:'../sample.json'},
  external:{package:'https://example.invalid/sample.json'},long:{id:'x'.repeat(81),package:'x'.repeat(81)+'.json'}
})) test('reject entry '+name,()=>assert.throws(()=>validateRegistry({...fixture,personas:[entry(base.id),{...entry('sample'),...patch}]})));

for (const [name,patch] of Object.entries({
  extra:{other:true},version:{schema:'v2'},name:{name:' '},id:{id:'Bad ID'},
  accent:{accent:'#aaa'},voice:{voice:null},length:{description:'a'.repeat(2001)}
})) test('reject package '+name,()=>assert.throws(()=>validatePersona({...base,...patch})));

test('identity mismatch, HTTP and JSON errors permit retry',async()=>{
  const queue=[response(fixture),response({...base,id:'sample'}),{ok:false},
    {ok:true,json:()=>JSON.parse('{')},response(base)];
  const api=await loadRegistry(async()=>queue.shift());
  await assert.rejects(api.load(),/mismatch/);
  await assert.rejects(api.load(),/unavailable/);
  await assert.rejects(api.load(),SyntaxError);
  assert.deepEqual(await api.load(),base);
});

for (const phase of ['headers','body']) test('timeout during '+phase,async()=>{
  let signal;
  const stalled=new Promise(()=>{});
  const api=await loadRegistry(async (url,opts)=>{
    signal=opts.signal;
    if(url.pathname.endsWith('/registry.json')) return response(fixture);
    return phase==='headers'?stalled:{ok:true,json:()=>stalled};
  },{timeoutMs:20});
  await assert.rejects(api.load(),/timed out/);
  assert.equal(signal.aborted,true);
});
