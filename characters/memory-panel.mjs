import {memoryKey,readMemory,writeMemory,deleteMemory,makeMemory,parseMemory,MAX_FILE_BYTES} from '../personas/memory.mjs';

// Memory stays in this browser origin. No automatic restore, model request or sync.
export function memoryPanel(root,session){
  const get=id=>root.querySelector('#'+id);
  const status=get('memoryStatus'),inspect=get('memoryInspect'),list=get('memoryMessages'),days=get('memoryDays'),
    save=get('memorySave'),resume=get('memoryResume'),download=get('memoryExport'),file=get('memoryFile'),
    upload=get('memoryImport'),clear=get('memoryClear');
  const local=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&document.body.hasAttribute('data-local-preview');
  let persona=null,epoch=0,state={state:'empty',raw:null},importing=false;
  const storage={
    getItem:key=>localStorage.getItem(key),
    setItem:(key,value)=>localStorage.setItem(key,value),
    removeItem:key=>localStorage.removeItem(key)
  };
  function controls(){
    const active=!!persona&&local,usable=active&&state.state==='ready',blocked=!active||importing||session.busy();
    const writable=active&&['empty','expired','ready','invalid'].includes(state.state);
    save.disabled=blocked||!writable||session.turns().length===0;
    resume.disabled=blocked||!usable||!session.enabled();
    download.disabled=blocked||!usable;file.disabled=blocked||!writable;
    upload.disabled=blocked||!writable||!file.files?.length;
    clear.disabled=blocked||!active||state.raw===null;
    days.disabled=blocked||!writable;inspect.hidden=!usable;
  }
  function render(message){
    list.replaceChildren();
    if(state.state==='ready'){
      const m=state.memory;
      days.value=String(m.retentionDays);
      for(const turn of m.messages){
        const article=document.createElement('article');article.className='message';
        const label=document.createElement('strong');label.textContent=turn.role==='user'?'You':persona.name+' · saved AI reply';
        const p=document.createElement('p');p.textContent=turn.content;article.append(label,p);list.append(article);
      }
      status.textContent=(message?message+' ':'')+m.messages.length/2+' saved exchanges · expires '+new Date(m.expiresAt).toLocaleString();
    }else{
      status.textContent=message||({
        empty:'No saved conversation for this character.',
        expired:'Expired conversation removed from local storage.',
        invalid:'Saved memory is invalid. You can clear it or explicitly replace it.',
        unavailable:'Browser memory storage is unavailable.',
        conflict:'Memory changed in another tab. Reopen the character to refresh.'
      }[state.state]||'No memory available.');
    }
    controls();
  }
  function reload(message){
    if(!persona)return;
    state=readMemory(storage,persona.id);
    render(message);
  }
  function unchanged(){
    if(!persona)return false;
    const latest=readMemory(storage,persona.id);
    if(latest.raw!==state.raw||latest.state==='unavailable'||latest.state==='conflict'){
      state=latest;render('Saved memory changed or is unavailable. Review before retrying.');return false;
    }
    return true;
  }
  function confirmReplace(){
    return state.raw===null||confirm('Replace saved conversation memory for '+persona.name+'?');
  }
  save.onclick=()=>{
    if(save.disabled||!unchanged()||!confirmReplace())return;
    try{writeMemory(storage,persona.id,makeMemory(persona.id,session.turns(),Number(days.value)),state.raw);reload('Conversation saved for '+persona.name+'.');}
    catch{reload('Memory could not be saved. Review current storage and retry.');}
  };
  resume.onclick=()=>{
    if(resume.disabled||!unchanged()||state.state!=='ready')return;
    if(session.turns().length&&!confirm('Replace your current AI conversation with the saved conversation?'))return;
    session.resume(state.memory.messages);
    render('Saved conversation loaded into this AI session. Recent turns will be sent with your next message.');
  };
  download.onclick=()=>{
    if(download.disabled||!unchanged()||state.state!=='ready')return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(state.memory,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=persona.id+'.conversation-memory.json';root.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='Export requested. The file contains unencrypted conversation text.';
  };
  file.onchange=controls;
  upload.onclick=async()=>{
    if(upload.disabled||!unchanged())return;
    const selected=file.files[0],id=persona.id,current=epoch,expected=state.raw;
    importing=true;controls();
    try{
      if(selected.size>MAX_FILE_BYTES)throw Error('File too large');
      const raw=await selected.text();
      if(current!==epoch)return;
      const memory=parseMemory(raw,id);
      if(!unchanged()||state.raw!==expected)return;
      if(!confirm('Import conversation memory for '+persona.name+'? '+(state.raw!==null?'This replaces the existing saved copy. ':'')+'It will not enable AI or send any messages.'))return;
      writeMemory(storage,id,memory,expected);
      reload('Imported memory. Review it and explicitly resume when ready.');
    }catch{if(current===epoch)reload('Import rejected: wrong character, expired, invalid, too large or storage unavailable. Existing memory was not intentionally replaced.');}
    finally{if(current===epoch){importing=false;file.value='';controls();}}
  };
  clear.onclick=()=>{
    if(clear.disabled||!unchanged()||!confirm('Delete saved conversation memory for '+persona.name+' and clear its current AI session?'))return;
    try{deleteMemory(storage,persona.id,state.raw);session.clear();reload('Saved conversation deleted and current AI session cleared.');}
    catch{reload('Unable to delete memory. Review current storage and retry.');}
  };
  window.addEventListener('storage',e=>{
    if(!persona||!local||e.key!==null&&e.key!==memoryKey(persona.id))return;
    epoch++;importing=false;file.value='';session.clear();reload('Memory changed in another tab. Current AI conversation cleared; review saved memory.');
  });
  function reset(){epoch++;importing=false;persona=null;root.hidden=true;state={state:'empty',raw:null};file.value='';days.value='7';inspect.open=false;list.replaceChildren();status.textContent='';controls();}
  reset();
  return {reset,show(p){reset();if(local){persona=p;root.hidden=false;reload();}},update:controls};
}
