// Portable, bounded conversation snapshots. Separate from scripted topics and journals.
export const MEMORY_SCHEMA='aerovista.conversation-memory.v1';
export const RETENTION_DAYS=Object.freeze([1,7,30]);
export const MAX_MESSAGES=40,MAX_TEXT=24000,MAX_FILE_BYTES=256000;
const DAY=86400000,slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function memoryKey(id){
  if(typeof id!=='string'||id.length>80||!slug.test(id))throw Error('Invalid character ID');
  return 'aerovista-conversation-memory-v1:'+id;
}
function validateTurns(turns){
  if(!Array.isArray(turns)||turns.length>MAX_MESSAGES||turns.length<2||turns.length%2!==0)throw Error('Invalid completed conversation');
  let total=0;
  return Array.from(turns,(m,i)=>{
    if(!exact(m,['role','content'])||m.role!==(i%2?'assistant':'user')||typeof m.content!=='string'||!m.content.trim()||m.content.length>2000||(total+=m.content.length)>MAX_TEXT)throw Error('Invalid conversation message');
    return {role:m.role,content:m.content};
  });
}
// Keep whole recent pairs while bounding local display and portable history.
export function appendPair(turns,user,assistant){
  const next=[...turns,{role:'user',content:user},{role:'assistant',content:assistant}];
  while(next.length>MAX_MESSAGES||next.reduce((sum,m)=>sum+m.content.length,0)>MAX_TEXT)next.splice(0,2);
  return validateTurns(next);
}
export function validateMemory(value,id,now=Date.now()){
  memoryKey(id);
  if(!exact(value,['schema','personaId','savedAt','retentionDays','expiresAt','messages'])||value.schema!==MEMORY_SCHEMA||value.personaId!==id||
    !Number.isSafeInteger(value.savedAt)||value.savedAt<0||value.savedAt>now||
    !RETENTION_DAYS.includes(value.retentionDays)||!Number.isSafeInteger(value.expiresAt)||value.expiresAt!==value.savedAt+value.retentionDays*DAY)throw Error('Invalid conversation memory');
  return {schema:MEMORY_SCHEMA,personaId:id,savedAt:value.savedAt,retentionDays:value.retentionDays,expiresAt:value.expiresAt,messages:validateTurns(value.messages)};
}
export function makeMemory(id,turns,days,now=Date.now()){
  return validateMemory({schema:MEMORY_SCHEMA,personaId:id,savedAt:now,retentionDays:days,expiresAt:now+days*DAY,messages:turns},id,now);
}
export function parseMemory(raw,id,now=Date.now()){
  if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_FILE_BYTES)throw Error('Memory file too large');
  const value=validateMemory(JSON.parse(raw),id,now);
  if(value.expiresAt<=now)throw Error('Memory expired');
  return value;
}
export function readMemory(storage,id,now=Date.now()){
  const key=memoryKey(id);
  let raw=null;
  try{
    raw=storage.getItem(key);
    if(raw===null)return {state:'empty',raw:null};
    if(new TextEncoder().encode(raw).length>MAX_FILE_BYTES)return {state:'invalid',raw};
    let memory;
    try{memory=validateMemory(JSON.parse(raw),id,now)}catch{return {state:'invalid',raw};}
    if(memory.expiresAt<=now){
      if(storage.getItem(key)!==raw)return {state:'conflict',raw:null};
      storage.removeItem(key);
      return {state:'expired',raw:null};
    }
    return {state:'ready',raw,memory};
  }catch{return {state:'unavailable',raw:null}}
}
// Optimistic change detection. Not an atomic compare-and-swap across browser tabs.
export function writeMemory(storage,id,memory,expectedRaw,now=Date.now()){
  const key=memoryKey(id),value=validateMemory(memory,id,now);
  if(value.expiresAt<=now)throw Error('Memory expired');
  if(storage.getItem(key)!==expectedRaw)throw Error('Memory changed');
  const raw=JSON.stringify(value);
  if(new TextEncoder().encode(raw).length>MAX_FILE_BYTES)throw Error('Memory file too large');
  storage.setItem(key,raw);
  return value;
}
export function deleteMemory(storage,id,expectedRaw){
  const key=memoryKey(id);
  if(storage.getItem(key)!==expectedRaw)throw Error('Memory changed');
  storage.removeItem(key);
}
