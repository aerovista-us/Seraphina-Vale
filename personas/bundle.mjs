import {validatePersona,validateKnowledge,validateVoice} from './registry.mjs';

const exact=(o,keys)=>o && typeof o==='object' && !Array.isArray(o) &&
  Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k));
const prose=(s,max)=>typeof s==='string' && !!s.trim() && [...s].length<=max;
export const safeAssetPath=p=>typeof p==='string' && p.length<=240 && /^images\/(?:[^/]+\/)*[^/]+\.(?:png|webp|jpe?g)$/i.test(p) &&
  !/[\\:%?#\u0000-\u001f\u007f]/.test(p) && !p.split('/').some(part=>part==='.'||part==='..');
export const MODES=['reflection','conversation','story'];
export function newBundle() {
  const persona={schema:'aerovista.persona.v1',id:'',name:'',title:'',voice:'',description:'',accent:'#b99a55'};
  return {schema:'aerovista.bundle.v1',persona,personality:{traits:'',boundaries:''},
    appearance:{portrait:'',assets:[]},knowledge:{schema:'aerovista.knowledge.v1',personaId:'',revision:1,entries:[]},
    voice:{schema:'aerovista.voice.v1',personaId:'',revision:1,language:'en-US',
      delivery:Object.fromEntries(MODES.map(mode=>[mode,{rate:1,pitch:1,direction:'',sample:''}]))}};
}
export function validateBundle(b) {
  if(!exact(b,['schema','persona','personality','appearance','knowledge','voice'])||
    b.schema!=='aerovista.bundle.v1') throw Error('Invalid bundle envelope');
  const persona=validatePersona(b.persona);
  if(!prose(persona.title,160)||!prose(persona.voice,300)||!prose(persona.description,2000))
    throw Error('Complete the identity and voice direction.');
  const personality=b.personality;
  if(!exact(personality,['traits','boundaries'])||!prose(personality.traits,800)||!prose(personality.boundaries,800))
    throw Error('Complete traits and boundaries.');
  const a=b.appearance;
  if(!exact(a,['portrait','assets'])||!Array.isArray(a.assets)||a.assets.length>24||
    !a.assets.every(safeAssetPath)||new Set(a.assets).size!==a.assets.length||
    typeof a.portrait!=='string'||(a.portrait!==''&&(!safeAssetPath(a.portrait)||!a.assets.includes(a.portrait))))
    throw Error('Invalid appearance references.');
  const knowledge=validateKnowledge(b.knowledge,persona.id);
  const voice=validateVoice(b.voice,persona.id);
  return {schema:b.schema,persona:{...persona},personality:{...personality},
    appearance:{portrait:a.portrait,assets:[...a.assets]},knowledge,voice};
}
export function missingAssets(bundle,catalog) {
  const allowed=new Set(catalog.map(a=>a.path));
  return bundle.appearance.assets.filter(path=>!allowed.has(path));
}
export function splitBundle(bundle) {
  const b=validateBundle(bundle),id=b.persona.id;
  return {[id+'.json']:b.persona,[id+'.knowledge.json']:b.knowledge,[id+'.voice.json']:b.voice,
    [id+'.bundle.json']:b};
}

// A draft can have blank fields while retaining the complete package shape.
export function validateWizardDraft(draft) {
  if(!exact(draft,['schema','stage','bundle'])||draft.schema!=='aerovista.wizard-draft.v1'||
    !Number.isInteger(draft.stage)||draft.stage<0||draft.stage>6)throw Error('Invalid wizard draft');
  const b=structuredClone(draft.bundle);
  const blank=(value,placeholder)=>typeof value==='string'&&!value.trim()?placeholder:value;
  if(!b?.persona||!b.personality||!b.knowledge||!b.voice)throw Error('Draft missing sections');
  const id=b.persona.id;
  if(b.knowledge.personaId!==id||b.voice.personaId!==id)throw Error('Draft identity mismatch');
  b.persona.id=b.knowledge.personaId=b.voice.personaId=blank(id,'unfinished');
  for(const key of ['name','title','voice','description'])b.persona[key]=blank(b.persona[key],'Unfinished');
  for(const key of ['traits','boundaries'])b.personality[key]=blank(b.personality[key],'Unfinished');
  if(Array.isArray(b.knowledge.entries))for(const entry of b.knowledge.entries)
    for(const key of ['title','text','source'])entry[key]=blank(entry[key],'Unfinished');
  for(const mode of MODES)if(b.voice.delivery?.[mode])
    for(const key of ['direction','sample'])b.voice.delivery[mode][key]=blank(b.voice.delivery[mode][key],'Unfinished');
  validateBundle(b);
  return structuredClone(draft);
}
