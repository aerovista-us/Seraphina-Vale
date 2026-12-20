import {validateBundle} from './bundle.mjs';
const comparable=value=>Array.isArray(value)?value.map(comparable):value&&typeof value==='object'?
  Object.fromEntries(Object.keys(value).sort().map(k=>[k,comparable(value[k])])):value;
const equal=(a,b)=>JSON.stringify(comparable(a))===JSON.stringify(comparable(b));

export async function loadRegisteredBundle(registry,id=registry.defaultPersona) {
  const [raw,persona,knowledge,voice]=await Promise.all([
    registry.readBundle(id),registry.load(id),registry.loadKnowledge(id),registry.loadVoice(id)
  ]);
  const bundle=validateBundle(raw);
  if(bundle.persona.id!==id || !equal(persona,bundle.persona) ||
    !equal(knowledge,bundle.knowledge)||!equal(voice,bundle.voice))throw Error('Bundle differs from registered profiles');
  return bundle;
}

const key=id=>{
  if(typeof id!=='string'||id.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))throw Error('Invalid persona ID');
  return 'aerovista-character-v1:'+id;
};
export function blankRecord(id) {
  key(id);
  return {schema:'aerovista.character-record.v1',personaId:id,topics:[],journal:''};
}
export function validateRecord(record,bundle) {
  const id=bundle.persona.id;
  key(id);
  if(!record || typeof record!=='object'||Array.isArray(record)||Object.keys(record).length!==4||
    record.schema!=='aerovista.character-record.v1'||record.personaId!==id||
    !Array.isArray(record.topics)||record.topics.length>30||typeof record.journal!=='string'||
    record.journal.length>8000)throw Error('Invalid character record');
  const available=new Set(bundle.knowledge.entries.map(e=>e.id));
  if(!record.topics.every(t=>typeof t==='string'&&available.has(t)))throw Error('Unknown saved topic');
  return {schema:record.schema,personaId:id,topics:[...record.topics],journal:record.journal};
}
export function readRecord(storage,bundle) {
  const id=bundle.persona.id,raw=storage.getItem(key(id));
  return raw===null?blankRecord(id):validateRecord(JSON.parse(raw),bundle);
}
export function writeRecord(storage,bundle,record) {
  const clean=validateRecord(record,bundle);
  storage.setItem(key(clean.personaId),JSON.stringify(clean));
}
export function deleteRecord(storage,bundle) {storage.removeItem(key(bundle.persona.id));}
