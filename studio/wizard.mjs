import {newBundle,validateBundle,missingAssets,splitBundle,MODES,safeAssetPath,validateWizardDraft} from '../personas/bundle.mjs';
import {validatePersona,validateKnowledge,validateVoice} from '../personas/registry.mjs';
import {voicePanel} from './voice-panel.mjs';

const $=id=>document.getElementById(id);
const stages=['Identity','Personality','Appearance','Knowledge','Voice','Validation','Export'];
const slot='aerovista-wizard-draft-v1';
let bundle=newBundle(),stage=0,catalog=[],voicePreview,assetReady=false;
const status=t=>$('notice').textContent=t;
const element=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
function field(parent,label,value,set,{type='text',max=300,multiline=false,...attrs}={}) {
  const wrap=element('label',label),input=element(multiline?'textarea':'input');
  if(!multiline) input.type=type;
  input.maxLength=max;
  Object.assign(input,attrs);
  input.value=value;
  input.oninput=()=>set(type==='number'?input.valueAsNumber:input.value);
  wrap.append(input);parent.append(wrap);return input;
}
function button(parent,label,action){const b=element('button',label);b.type='button';b.onclick=action;parent.append(b);return b;}
function owner(id){bundle.persona.id=id;bundle.knowledge.personaId=id;bundle.voice.personaId=id;}
function validThrough(n){
  if(n>=0){
    validatePersona(bundle.persona);
    if(!bundle.persona.title.trim()||!bundle.persona.description.trim()||!bundle.persona.voice.trim())throw Error('Complete the role, backstory and voice direction.');
  }
  if(n>=1 && (!bundle.personality.traits.trim()||!bundle.personality.boundaries.trim()))throw Error('Complete traits and boundaries.');
  if(n>=3)validateKnowledge(bundle.knowledge,bundle.persona.id);
  if(n>=4)validateVoice(bundle.voice,bundle.persona.id);
  if(n>=5)validateBundle(bundle);
}
function go(next){
  if(next>stage){try{validThrough(next-1);}catch(e){status(e.message);return;}}
  stage=next;render();$('heading').focus();
}
function render(){
  voicePreview?.reset('Stopped.');voicePreview=null;
  const root=$('fields');root.replaceChildren();
  $('progress').textContent='Step '+(stage+1)+' of '+stages.length;
  $('heading').textContent=stages[stage];status('');
  $('back').disabled=stage===0;$('next').hidden=stage===6;
  $('next').textContent=stage===5?'Continue to export':'Next';
  $('steps').replaceChildren(...stages.map((s,i)=>{
    const b=element('button',s);b.onclick=()=>go(i);
    if(i===stage)b.setAttribute('aria-current','step');return b;
  }));
  const p=bundle.persona;
  if(stage===0){
    field(root,'Persona ID',p.id,owner,{max:80,placeholder:'character-name'});
    field(root,'Display name',p.name,v=>p.name=v,{max:100});
    field(root,'Role or archetype',p.title,v=>p.title=v,{max:160});
    field(root,'Backstory',p.description,v=>p.description=v,{max:2000,multiline:true});
    field(root,'Voice direction',p.voice,v=>p.voice=v);
  }else if(stage===1){
    field(root,'Traits and temperament',bundle.personality.traits,v=>bundle.personality.traits=v,{max:800,multiline:true});
    field(root,'Boundaries and communication rules',bundle.personality.boundaries,v=>bundle.personality.boundaries=v,{max:800,multiline:true});
  }else if(stage===2){
    field(root,'Accent color',p.accent,v=>p.accent=v,{type:'color'});
    renderAssets(root);
  }else if(stage===3){
    root.append(element('p','Add original lore, behavioral guidance or reference notes. Sources are labels, not fetched links.'));
    button(root,'Add knowledge entry',()=>{
      if(bundle.knowledge.entries.length>=100)return status('Maximum 100 entries.');
      let n=1;while(bundle.knowledge.entries.some(e=>e.id==='note-'+n))n++;
      bundle.knowledge.entries.push({id:'note-'+n,kind:'lore',title:'',text:'',source:''});render();
    });
    bundle.knowledge.entries.forEach((entry,i)=>{
      const card=element('div');card.className='note';root.append(card);
      field(card,'Entry ID',entry.id,v=>entry.id=v,{max:80});
      const label=element('label','Category'),select=element('select');
      for(const s of ['lore','behavior','reference'])select.add(new Option(s,s));
      select.value=entry.kind;select.onchange=()=>entry.kind=select.value;label.append(select);card.append(label);
      field(card,'Title',entry.title,v=>entry.title=v,{max:120});
      field(card,'Text',entry.text,v=>entry.text=v,{max:2000,multiline:true});
      field(card,'Source',entry.source,v=>entry.source=v,{max:240});
      button(card,'Remove entry '+(i+1),()=>{bundle.knowledge.entries.splice(i,1);render()});
    });
  }else if(stage===4){
    field(root,'Language',bundle.voice.language,v=>bundle.voice.language=v,{max:5});
    for(const mode of MODES){
      const card=element('div');card.className='note';card.append(element('h3',mode));root.append(card);
      const delivery=bundle.voice.delivery[mode];
      field(card,mode+' rate',delivery.rate,v=>delivery.rate=v,{type:'number',min:0.5,max:1.5,step:0.01});
      field(card,mode+' pitch',delivery.pitch,v=>delivery.pitch=v,{type:'number',min:0.5,max:1.5,step:0.01});
      field(card,mode+' direction',delivery.direction,v=>delivery.direction=v);
      field(card,mode+' sample',delivery.sample,v=>delivery.sample=v,{multiline:true});
    }
    button(root,'Apply settings to voice preview',()=>{
      try{voicePreview.show(validateVoice(bundle.voice,p.id));status('Preview settings applied. Play a sample below.')}
      catch(e){voicePreview.reset('Complete valid delivery settings.');status(e.message)}
    });
    voicePreview=voicePanel(root);voicePreview.reset('Apply complete settings to begin.');
  }else{
    const warnings=missingAssets(bundle,catalog);
    try{
      const b=validateBundle(bundle);
      root.append(element('p','Package structure valid for '+b.persona.name+'.'));
      root.append(element('p',b.knowledge.entries.length+' knowledge entries · '+b.appearance.assets.length+' asset references · 3 voice presets'));
    }catch(e){root.append(element('p','Validation failed: '+e.message));}
    if(!assetReady)root.append(element('p','Asset catalog unavailable. Asset compatibility cannot be confirmed.'));
    else if(warnings.length)root.append(element('p','Missing destination assets: '+warnings.join(', ')));
    if(!p.id||!bundle.appearance.portrait)root.append(element('p','No portrait selected. Optional for export; review before admission.'));
    root.append(element('p','Export creates a draft package. Registration and deployment require a separate repository review.'));
    if(stage===6){
      button(root,'Export full bundle',()=>exportFile(p.id+'.bundle.json'));
      button(root,'Export metadata',()=>exportFile(p.id+'.json'));
      button(root,'Export knowledge',()=>exportFile(p.id+'.knowledge.json'));
      button(root,'Export voice profile',()=>exportFile(p.id+'.voice.json'));
    }
  }
}
function renderAssets(root){
  const selected=element('div'),list=element('div');list.className='asset-grid';
  const search=field(root,'Search available artwork','',draw,{max:120});
  root.append(selected,list);
  function refresh(){
    selected.replaceChildren(element('p',bundle.appearance.assets.length+' selected asset references'));
    for(const path of bundle.appearance.assets){
      const row=element('div');row.className='actions';
      row.append(element('small',path+(path===bundle.appearance.portrait?' · Portrait':'')));
      button(row,'Use as portrait',()=>{bundle.appearance.portrait=path;refresh()});
      button(row,'Remove',()=>{bundle.appearance.assets=bundle.appearance.assets.filter(x=>x!==path);if(bundle.appearance.portrait===path)bundle.appearance.portrait='';refresh()});
      selected.append(row);
    }
    const portrait=bundle.appearance.portrait;
    if(portrait && catalog.some(a=>a.path===portrait)){
      const image=element('img');image.className='preview';image.alt='Selected portrait';image.src='../'+portrait.split('/').map(encodeURIComponent).join('/');selected.append(image);
    }
    draw(search.value);
  }
  function draw(query){
    list.replaceChildren();
    for(const asset of catalog.filter(a=>(a.path+' '+a.category).toLowerCase().includes(query.toLowerCase()))){
      const card=element('div');card.className='asset';
      const img=element('img');img.loading='lazy';img.alt=asset.path.split('/').pop();img.src='../'+asset.path.split('/').map(encodeURIComponent).join('/');
      const label=element('label',img.alt),check=element('input');check.type='checkbox';check.checked=bundle.appearance.assets.includes(asset.path);
      check.onchange=()=>{
        if(check.checked&&bundle.appearance.assets.length>=24){check.checked=false;return status('Maximum 24 references.');}
        if(check.checked)bundle.appearance.assets.push(asset.path);
        else{bundle.appearance.assets=bundle.appearance.assets.filter(p=>p!==asset.path);if(bundle.appearance.portrait===asset.path)bundle.appearance.portrait='';}
        refresh();
      };
      label.prepend(check);card.append(img,label);list.append(card);
    }
  }
  refresh();
}
function exportFile(filename){
  try{
    const data=splitBundle(bundle)[filename];
    if(!data)throw Error('Invalid export file');
    const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
    const link=element('a');link.href=href;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);status('Exported '+filename);
  }catch(e){status(e.message)}
}
function replace(data){
  const checked=validateBundle(data);
  if(!confirm('Replace the current wizard draft? Unsaved changes will be lost.'))return;
  bundle=structuredClone(checked);stage=0;render();status('Loaded '+bundle.persona.name+'.');
}
$('back').onclick=()=>go(stage-1);
$('next').onclick=()=>go(stage+1);
$('new').onclick=()=>{if(confirm('Start a new character? Unsaved changes will be lost.')){bundle=newBundle();stage=0;render()}};
$('saveDraft').onclick=()=>{
  try{
    const data=JSON.stringify(validateWizardDraft({schema:'aerovista.wizard-draft.v1',stage,bundle}));
    if(localStorage.getItem(slot)!==null&&!confirm('Replace the saved wizard draft?'))return;
    localStorage.setItem(slot,data);status('Saved wizard draft to this browser.');
  }catch(e){status('Cannot save: '+e.message)}
};
$('restoreDraft').onclick=()=>{try{const raw=localStorage.getItem(slot);if(!raw)return status('No saved wizard draft.');const draft=validateWizardDraft(JSON.parse(raw));if(confirm('Replace the current wizard draft? Unsaved changes will be lost.')){bundle=draft.bundle;stage=draft.stage;render();status('Restored saved wizard draft.')}}catch(e){status('Restore failed: '+e.message)}};
$('deleteDraft').onclick=()=>{try{if(localStorage.getItem(slot)!==null&&confirm('Delete the saved wizard draft?')){localStorage.removeItem(slot);status('Saved wizard draft deleted. Current editor unchanged.')}}catch(e){status('Delete failed: '+e.message)}};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{try{const file=$('file').files[0];if(!file)return;if(file.size>2*1024*1024)throw Error('Bundle exceeds 2 MiB.');replace(JSON.parse(await file.text()));}catch(e){status('Import failed: '+e.message)}finally{$('file').value=''}};
render();
fetch('assets.json',{redirect:'error'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
  if(!Array.isArray(data))throw Error();
  // Only paths acceptable to the bundle format can ever enter the preview.
  catalog=data.filter(a=>a && typeof a.category==='string' && safeAssetPath(a.path));
  assetReady=true;if(stage===2)render();
}).catch(()=>{if(stage===2)status('Asset catalog unavailable. You can continue without artwork.')});
