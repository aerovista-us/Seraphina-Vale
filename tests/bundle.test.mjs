import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newBundle,validateBundle,splitBundle,missingAssets,validateWizardDraft} from '../personas/bundle.mjs';
const original=JSON.parse(await readFile(new URL('../personas/candidates/lenora-voss.bundle.json',import.meta.url)));
const fresh=()=>structuredClone(original);
test('candidate roundtrips through JSON and splits into existing contracts',()=>{
  const b=validateBundle(JSON.parse(JSON.stringify(original)));
  assert.deepEqual(b,original);
  const parts=splitBundle(b);
  for(const suffix of ['.json','.knowledge.json','.voice.json','.bundle.json'])assert.ok(parts['lenora-voss'+suffix]);
  assert.deepEqual(parts['lenora-voss.json'],original.persona);
});
test('Lenora admitted in development with a separate mapped bundle',async()=>{
  const r=JSON.parse(await readFile(new URL('../personas/registry.json',import.meta.url)));
  assert.ok(r.personas.some(p=>p.id===original.persona.id&&p.status==='active'));
  const mapped=JSON.parse(await readFile(new URL('../personas/lenora-voss.bundle.json',import.meta.url)));
  assert.deepEqual(mapped.persona,original.persona);
  assert.ok(mapped.appearance.portrait.startsWith('images/lenora-voss/'));
});
test('new unfinished bundle cannot export',()=>assert.throws(()=>validateBundle(newBundle())));
for(const [name,mutate] of Object.entries({
  extra:b=>b.active=true, identity:b=>b.voice.personaId='seraphina-vale', knowledge:b=>b.knowledge.personaId='other',
  boundary:b=>b.personality.boundaries='', traversal:b=>b.appearance.assets=['images/../x.png'],
  external:b=>b.appearance.assets=['https://example.com/x.png'], encoded:b=>b.appearance.assets=['images/%2e%2e/x.png'],
  duplicate:b=>b.appearance.assets=['images/x.png','images/x.png'], portrait:b=>b.appearance.portrait='images/x.png',
  badRate:b=>b.voice.delivery.story.rate=3, extraAsset:b=>b.appearance.extra='secret'
}))test('reject '+name,()=>{const b=fresh();mutate(b);assert.throws(()=>validateBundle(b))});
test('references survive portability check without fetching missing files',()=>{
  const b=fresh();b.appearance={portrait:'images/a.png',assets:['images/a.png','images/b.png']};
  assert.deepEqual(missingAssets(validateBundle(b),[{path:'images/a.png'}]),['images/b.png']);
  assert.deepEqual(validateBundle(b).appearance,b.appearance);
});

test('partial wizard draft roundtrip preserves blanks and validates structure',()=>{
  const d={schema:'aerovista.wizard-draft.v1',stage:0,bundle:newBundle()};
  assert.deepEqual(validateWizardDraft(d),d);
  assert.throws(()=>validateWizardDraft({...d,stage:9}));
  d.bundle.voice.personaId='wrong';assert.throws(()=>validateWizardDraft(d));
});
