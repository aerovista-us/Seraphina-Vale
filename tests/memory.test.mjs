import test from 'node:test';
import assert from 'node:assert/strict';
import {MEMORY_SCHEMA,MAX_MESSAGES,MAX_TEXT,MAX_FILE_BYTES,memoryKey,makeMemory,validateMemory,appendPair,parseMemory,readMemory,writeMemory,deleteMemory} from '../personas/memory.mjs';
const now=Date.UTC(2026,11,21),day=86400000,ids=['seraphina-vale','lenora-voss','byte','future-persona'];
const turns=(name='test')=>[{role:'user',content:'hello '+name},{role:'assistant',content:'reply '+name}];
const mem=(id='byte',days=7)=>makeMemory(id,turns(id),days,now);
const storage=()=>{
  const data=new Map();
  return {getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),data};
};
test('portable schema round trip, clones content and binds character',()=>{
  const value=mem(),round=parseMemory(JSON.stringify(value),'byte',now);
  assert.deepEqual(round,value);assert.equal(value.schema,MEMORY_SCHEMA);
  assert.notEqual(round.messages,value.messages);assert.notEqual(round.messages[0],value.messages[0]);
  for(const id of ids.filter(x=>x!=='byte'))assert.throws(()=>validateMemory(value,id,now));
});
test('strict fields, identity and timestamp/retention validation',()=>{
  const value=mem();
  for(const bad of [{...value,schema:'other'},{...value,personaId:'../byte'},{...value,journal:'private'},{...value,savedAt:now+1},{...value,savedAt:-1},{...value,expiresAt:now},{...value,retentionDays:365},{...value,expiresAt:Infinity}])assert.throws(()=>validateMemory(bad,'byte',now));
  for(const id of ['../byte','Byte','a'.repeat(81),''])assert.throws(()=>memoryKey(id));
  for(const d of [1,7,30])assert.equal(mem('byte',d).expiresAt,now+d*day);
});
test('only bounded alternating completed exchanges, no system or tools, no sparse arrays',()=>{
  const value=mem();
  for(const messages of [[],[turns()[0]],Array(2),[{role:'system',content:'inject'},turns()[1]],[{role:'user',content:' '},turns()[1]],[{...turns()[0],tool:'deploy'},turns()[1]],[{role:'user',content:'x'.repeat(2001)},turns()[1]],Array.from({length:42},(_,i)=>({role:i%2?'assistant':'user',content:'x'})),Array.from({length:40},(_,i)=>({role:i%2?'assistant':'user',content:'x'.repeat(1000)}))])assert.throws(()=>validateMemory({...value,messages},'byte',now));
});
test('bounded session retains recent whole pairs and maximum total text',()=>{
  let history=[];
  for(let i=0;i<30;i++)history=appendPair(history,'u'+i,'a'+i);
  assert.equal(history.length,MAX_MESSAGES);assert.equal(history[0].content,'u10');
  history=[];
  for(let i=0;i<20;i++)history=appendPair(history,'u'+String(i).padStart(2,'0')+'x'.repeat(1997),'a'+'y'.repeat(1999));
  assert.equal(history.length,12);assert.equal(history[0].content.slice(0,3),'u14');assert.equal(history.reduce((n,m)=>n+m.content.length,0),MAX_TEXT);
  assert.equal(history.at(-1).role,'assistant');
});
test('storage isolates registered and future identities; never touches journal or scripted keys',()=>{
  const s=storage();s.setItem('aerovista-character-v1:byte','journal');
  for(const id of ids){writeMemory(s,id,mem(id),null,now);assert.equal(readMemory(s,id,now).state,'ready');}
  const byte=readMemory(s,'byte',now);
  deleteMemory(s,'byte',byte.raw);
  assert.equal(readMemory(s,'byte',now).state,'empty');
  for(const id of ids.filter(x=>x!=='byte'))assert.deepEqual(readMemory(s,id,now).memory,mem(id));
  assert.equal(s.getItem('aerovista-character-v1:byte'),'journal');
});
test('expired data removed on access, expires at exact boundary, imports reject expiry',()=>{
  const s=storage(),v=mem('byte',1);
  writeMemory(s,'byte',v,null,now);assert.equal(readMemory(s,'byte',now+day-1).state,'ready');
  assert.equal(readMemory(s,'byte',now+day).state,'expired');assert.equal(s.getItem(memoryKey('byte')),null);
  assert.throws(()=>parseMemory(JSON.stringify(v),'byte',now+day));assert.throws(()=>writeMemory(s,'byte',v,null,now+day));
});
test('invalid data is preserved for explicit operator deletion',()=>{
  const s=storage();s.setItem(memoryKey('byte'),'{bad');
  const r=readMemory(s,'byte',now);assert.equal(r.state,'invalid');assert.equal(r.raw,'{bad');assert.equal(s.getItem(memoryKey('byte')),'{bad');
  deleteMemory(s,'byte',r.raw);assert.equal(readMemory(s,'byte',now).state,'empty');
});
test('conflict detection prevents stale replacement/deletion',()=>{
  const s=storage();writeMemory(s,'byte',mem(),null,now);const old=readMemory(s,'byte',now);
  const newer=makeMemory('byte',turns('new'),1,now+1);
  writeMemory(s,'byte',newer,old.raw,now+1);
  assert.throws(()=>writeMemory(s,'byte',mem(),old.raw,now+1));assert.throws(()=>deleteMemory(s,'byte',old.raw));assert.deepEqual(readMemory(s,'byte',now+1).memory,newer);
});
test('storage denied or quota failure never claims success',()=>{
  const deny={getItem(){throw Error('denied')}};
  assert.equal(readMemory(deny,'byte',now).state,'unavailable');assert.throws(()=>writeMemory(deny,'byte',mem(),null,now));
  const s=storage();s.setItem=()=>{throw Error('quota')};assert.throws(()=>writeMemory(s,'byte',mem(),null,now));
});
test('file byte ceiling and malformed JSON rejected',()=>{
  assert.throws(()=>parseMemory('x'.repeat(MAX_FILE_BYTES+1),'byte',now));
  assert.throws(()=>parseMemory('é'.repeat(MAX_FILE_BYTES/2+1),'byte',now));
  assert.throws(()=>parseMemory('not json','byte',now));
});
