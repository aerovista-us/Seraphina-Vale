import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadRegistry,validateVoice} from '../personas/registry.mjs';

const disk=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url))});
const registry=await loadRegistry(disk);
const profile=await registry.loadVoice();
const id=registry.defaultPersona;
test('voice profile matches the active persona and freezes all modes',()=>{
  assert.equal(profile.personaId,id);
  assert.ok([profile,profile.delivery,...Object.values(profile.delivery)].every(Object.isFrozen));
  assert.deepEqual(Object.keys(profile.delivery).sort(),['conversation','reflection','story']);
});
for (const [key,patch] of Object.entries({
  schema:{schema:'v2'},id:{personaId:'sample'},revision:{revision:0},language:{language:'en'},
  extra:{url:'external'},missing:{delivery:{}},mode:{delivery:{...profile.delivery,other:{}}}
})) test('reject voice '+key,()=>assert.throws(()=>validateVoice({...profile,...patch},id)));
for(const [key,patch] of Object.entries({
  rate:{rate:0.49},pitch:{pitch:1.51},string:{rate:'1'},nonfinite:{pitch:Infinity},
  precision:{rate:0.999},blank:{sample:' '},length:{direction:'x'.repeat(301)},extra:{voiceURI:'uri'}
})) test('reject preset '+key,()=>assert.throws(()=>validateVoice({...profile,delivery:{
  ...profile.delivery,story:{...profile.delivery.story,...patch}
}},id)));
test('voice lookup respects lifecycle, rejects wrong owner and retries without fallback to another profile',async()=>{
  const seen=[];
  const personas=['active','draft','disabled'].map(status=>({id:status,package:status+'.json',status}));
  const queue=[{schema:'aerovista.persona.registry.v1',defaultPersona:'active',personas},profile,null,{...profile,personaId:'active'}];
  const api=await loadRegistry(async (url,opts)=>{
    assert.equal(opts.redirect,'error');
    seen.push(url.pathname.split('/').pop());
    const data=queue.shift();
    return {ok:!!data,json:async()=>data};
  });
  for(const key of ['draft','disabled','unknown','../other']) await assert.rejects(api.loadVoice(key),/not active/);
  await assert.rejects(api.loadVoice(),/Invalid voice/);
  await assert.rejects(api.loadVoice(),/unavailable/);
  assert.equal((await api.loadVoice()).personaId,'active');
  assert.deepEqual(seen,['registry.json',...Array(3).fill('active.voice.json')]);
});
