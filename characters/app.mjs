import {loadRegistry} from '../personas/registry.mjs';
import {loadRegisteredBundle,blankRecord,readRecord,writeRecord,deleteRecord} from '../personas/platform.mjs';
import {inferencePanel} from './inference.mjs';
import {voicePanel} from '../studio/voice-panel.mjs';
const $=id=>document.getElementById(id);
const node=(tag,t)=>{const e=document.createElement(tag);if(t)e.textContent=t;return e};
const button=(t,fn)=>{const b=node('button',t);b.type='button';b.onclick=fn;return b};
const assetUrl=path=>'../'+path.split('/').map(encodeURIComponent).join('/');
const voice=voicePanel($('voice'));
const inference=inferencePanel($('inference'));
let registry,bundle,record,generation=0;
function reset(){
  bundle=record=null;
  inference.reset();
  voice.reset('Loading voice profile…');
  $('experience').hidden=true;
  $('portrait').removeAttribute('src');$('portrait').hidden=true;
  $('gallery').replaceChildren();$('topics').replaceChildren();$('transcript').replaceChildren();
  $('journal').value='';$('recordStatus').textContent='';
}
function showRecord(){
  $('journal').value=record.journal;
  renderTopics();
}
function renderTopics(){
  const out=$('transcript');out.replaceChildren();
  const entries=new Map(bundle.knowledge.entries.map(e=>[e.id,e]));
  for(const id of record.topics){
    const e=entries.get(id);if(!e)continue;
    const card=node('article');card.className='message';
    card.append(node('strong',e.title),node('p',e.text),node('small',e.source));out.append(card);
  }
  if(!record.topics.length)out.append(node('p','Choose a topic to begin.'));
}
function showPortrait(path){
  const image=$('portrait');image.hidden=!path;$('noPortrait').hidden=!!path;
  if(!path){image.removeAttribute('src');return;}
  image.alt=bundle.persona.name+' · selected artwork';
  image.src=assetUrl(path);
}
function render(){
  const p=bundle.persona;
  document.documentElement.style.setProperty('--accent',p.accent);
  document.title=p.name+' | AeroVista Persona Gallery';
  $('name').textContent=p.name;$('role').textContent=p.title;$('bio').textContent=p.description;
  $('traits').textContent=bundle.personality.traits;$('boundaries').textContent=bundle.personality.boundaries;
  $('special').replaceChildren();
  if(p.id==='seraphina-vale'){const link=node('a','Open the Violet Lantern tarot experience');link.href='../index.html';$('special').append(link);}
  showPortrait(bundle.appearance.portrait);
  for(const path of bundle.appearance.assets){
    const control=button('',()=>showPortrait(path)),img=node('img');
    control.setAttribute('aria-label','Show artwork '+path.split('/').pop());img.alt='';img.loading='lazy';img.src=assetUrl(path);
    control.append(img);$('gallery').append(control);
  }
  for(const entry of bundle.knowledge.entries){
    $('topics').append(button(entry.title,()=>{
      record.topics.push(entry.id);record.topics=record.topics.slice(-30);
      renderTopics();$('recordStatus').textContent='Unsaved topic selected.';
    }));
  }
  try{record=readRecord(localStorage,bundle);}catch{record=blankRecord(p.id);$('recordStatus').textContent='Saved records unavailable. Existing storage was not changed.';}
  showRecord();voice.show(bundle.voice);inference.show(p);$('experience').hidden=false;
}
$('journal').oninput=()=>{if(record){record.journal=$('journal').value;$('recordStatus').textContent='Unsaved reflection.';}};
$('save').onclick=()=>{if(!bundle)return;try{writeRecord(localStorage,bundle,record);$('recordStatus').textContent='Saved records for '+bundle.persona.name+'.'}catch{$('recordStatus').textContent='Storage unavailable. Records were not saved.'}};
$('clear').onclick=()=>{if(!bundle||!confirm('Clear only the saved records for '+bundle.persona.name+'?'))return;
  try{deleteRecord(localStorage,bundle);record=blankRecord(bundle.persona.id);showRecord();$('recordStatus').textContent='Cleared this character’s records.';}catch{$('recordStatus').textContent='Unable to clear saved records.'}};
async function select(id,updateHistory=false){
  const current=++generation;reset();
  for(const b of $('directory').children)b.setAttribute('aria-current',String(b.dataset.id===id));
  $('loadStatus').textContent='Loading character…';
  if(updateHistory){const url=new URL(location.href);url.searchParams.set('persona',id);history.pushState({},'',url);}
  try{
    const next=await loadRegisteredBundle(registry,id);
    if(current!==generation)return;
    bundle=next;render();$('loadStatus').textContent='';
  }catch{if(current===generation)$('loadStatus').textContent='Character unavailable. Choose a registered character to try again.';}
}
function requested(){return new URL(location.href).searchParams.get('persona')||registry.defaultPersona;}
window.addEventListener('popstate',()=>{if(registry)select(requested());});
try{
  registry=await loadRegistry();
  for(const {id} of registry.list()){
    const b=button(id,()=>select(id,true));b.dataset.id=id;$('directory').append(b);
    registry.load(id).then(p=>b.textContent=p.name).catch(()=>{});
  }
  await select(requested());
}catch{$('loadStatus').textContent='Character registry unavailable. Reload to retry.';}
