// Explicit session inference and opt-in portable conversation snapshots.
import {appendPair} from '../personas/memory.mjs';
import {memoryPanel} from './memory-panel.mjs';
export function inferencePanel(root){
  const get=id=>root.querySelector('#'+id);
  const opt=get('aiOptIn'),form=get('aiForm'),input=get('aiInput'),send=get('aiSend'),stop=get('aiStop'),status=get('aiStatus'),out=get('aiTranscript'),refresh=get('aiRefresh');
  let persona=null,epoch=0,statusEpoch=0,ready=false,turns=[],pending=null;
  const memory=memoryPanel(get('memory'),{
    turns:()=>turns,
    busy:()=>!!pending,
    enabled:()=>ready&&opt.checked,
    resume(messages){turns=messages.map(m=>({...m}));input.value='';renderTurns();status.textContent='Saved conversation loaded. Recent turns will be included with your next message.';controls();},
    clear(){epoch++;statusEpoch++;pending?.abort();pending=null;turns=[];input.value='';out.replaceChildren();status.textContent='AI session cleared. No saved context is active.';controls();if(!ready&&persona)check();}
  });
  const local=location.protocol==='http:'&&location.hostname==='127.0.0.1';
  function controls(){
    opt.disabled=!ready;form.hidden=!ready||!opt.checked;
    send.disabled=!!pending;stop.disabled=!pending;input.disabled=!!pending;refresh.disabled=!!pending;memory.update();
  }
  function reset(){
    memory.reset();epoch++;statusEpoch++;pending?.abort();pending=null;persona=null;ready=false;turns=[];opt.checked=false;input.value='';out.replaceChildren();
    status.textContent='Scripted mode. Local AI has not been enabled.';controls();
  }
  async function check(){
    const current=epoch,request=++statusEpoch;ready=false;opt.checked=false;turns=[];input.value='';out.replaceChildren();controls();
    if(!local){status.textContent='Scripted mode. Local AI preview requires the loopback development server.';return;}
    status.textContent='Checking local inference availability…';
    try{
      const r=await fetch('/api/persona/status',{redirect:'error',signal:AbortSignal.timeout(5000),cache:'no-store'});
      if(!r.ok)throw Error();
      const data=await r.json();if(current!==epoch||request!==statusEpoch)return;
      ready=data.state==='ready';
      status.textContent=ready?'Local model available. Enable AI to send a message.':data.state==='disabled'?'Scripted mode. No model configured.':'Scripted mode. Local model unavailable.';
    }catch{if(current!==epoch||request!==statusEpoch)return;status.textContent='Scripted mode. Inference service unavailable.';}
    controls();
  }
  function message(role,text){
    const article=document.createElement('article');article.className='message';
    const label=document.createElement('strong');label.textContent=role==='user'?'You':persona.name+' · AI preview';
    const p=document.createElement('p');p.textContent=text;article.append(label,p);out.append(article);out.scrollTop=out.scrollHeight;
  }
  function renderTurns(){out.replaceChildren();for(const turn of turns)message(turn.role,turn.content);}
  opt.onchange=()=>{
    if(!opt.checked){epoch++;pending?.abort();pending=null;turns=[];input.value='';out.replaceChildren();}
    status.textContent=opt.checked?'AI enabled for this character. Messages are sent to the local preview model.':'AI disabled. Session cleared.';controls();
  };
  refresh.onclick=()=>{if(!pending)check()};
  stop.onclick=()=>{pending?.abort()};
  form.onsubmit=async e=>{
    e.preventDefault();if(!persona||!ready||!opt.checked||pending||!input.value.trim())return;
    const current=epoch,id=persona.id,text=input.value.trim();if(text.length>2000)return;
    const messages=[...turns.slice(-8),{role:'user',content:text}];
    while(messages.reduce((n,m)=>n+m.content.length,0)>12000)messages.splice(0,2);
    const controller=new AbortController();pending=controller;controls();status.textContent='Waiting for local model…';
    try{
      const r=await fetch('/api/persona/chat',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(51000)]),body:JSON.stringify({personaId:id,messages})});
      if(!r.ok)throw Error('request failed');
      const data=await r.json();
      if(current!==epoch)return;
      if(controller.signal.aborted)throw Error('cancelled');
      if(data.personaId!==id||typeof data.reply!=='string'||!data.reply.trim()||data.reply.length>2000)throw Error('invalid response');
      turns=appendPair(turns,text,data.reply);
      renderTurns();input.value='';status.textContent='Local AI response received.';
    }catch{if(current===epoch)status.textContent=controller.signal.aborted?'Stopped. Your message was not added.':'Local AI unavailable or request failed. Your message is ready to retry.';}
    finally{if(current===epoch&&pending===controller){pending=null;controls();}}
  };
  reset();
  return {reset,show(p){reset();persona=p;memory.show(p);check();}};
}
