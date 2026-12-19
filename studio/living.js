'use strict';
const undoStack=[],redoStack=[];let lastState='',playing=false,frame=0;
const snapshot=()=>JSON.stringify({background:$('bg').value,layers,selected});
function checkpoint(){const next=snapshot();if(next===lastState)return;if(lastState)undoStack.push(lastState);if(undoStack.length>50)undoStack.shift();lastState=next;redoStack.length=0}
function restoreState(raw){const d=JSON.parse(raw);layers=d.layers;selected=d.selected;$('bg').value=d.background;lastState=snapshot();refresh()}
lastState=snapshot();
const originalRefresh=refresh;refresh=function(){originalRefresh();checkpoint()};
document.addEventListener('change',e=>{if(e.target.closest('#controls')||e.target===$('bg'))checkpoint()});
$('undo').onclick=()=>{checkpoint();if(!undoStack.length)return;redoStack.push(lastState);restoreState(undoStack.pop())};
$('redo').onclick=()=>{if(!redoStack.length)return;undoStack.push(lastState);restoreState(redoStack.pop())};
$('preset').onclick=()=>{try{localStorage.setItem('violet-studio-preset',snapshot());status('Preset saved on this browser.')}catch(e){status('Local storage unavailable.')}};
$('restore').onclick=()=>{try{const raw=localStorage.getItem('violet-studio-preset');if(!raw)return status('No saved preset.');const d=JSON.parse(raw),allowed=new Set(catalog.map(a=>a.path));if(!Array.isArray(d.layers)||d.layers.length>100||!/^#[0-9a-f]{6}$/i.test(d.background)||!Number.isInteger(d.selected)||d.selected< -1||d.selected>=d.layers.length||d.layers.some(l=>!allowed.has(l.path)||typeof l.visible!=='boolean'||!['x','y','scale','rotation','opacity'].every(k=>Number.isFinite(l[k]))||l.scale<.01||l.scale>4||l.opacity<0||l.opacity>1||Math.abs(l.x)>2560||Math.abs(l.y)>1440||Math.abs(l.rotation)>180))throw Error();if(!confirm('Replace the current scene with the saved preset?'))return;checkpoint();undoStack.push(lastState);redoStack.length=0;restoreState(raw);status('Preset restored.')}catch(e){status('Preset unavailable or invalid.')}};
const baseDraw=draw;function animate(t){if(!playing)return;baseDraw();const glow=ctx.createRadialGradient(260,580,10,260,580,650);glow.addColorStop(0,'rgba(255,173,70,'+(.12+.035*Math.sin(t/230))+')');glow.addColorStop(1,'rgba(255,173,70,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,1280,720);frame=requestAnimationFrame(animate)}
function stopAtmosphere(){playing=false;cancelAnimationFrame(frame);$('play').textContent='Play atmosphere';$('play').setAttribute('aria-pressed','false');baseDraw()}
$('play').onclick=()=>{if(playing)return stopAtmosphere();if(matchMedia('(prefers-reduced-motion: reduce)').matches)return status('Animation disabled by reduced-motion preference.');playing=true;$('play').textContent='Stop atmosphere';$('play').setAttribute('aria-pressed','true');frame=requestAnimationFrame(animate)};
$('png').addEventListener('click',stopAtmosphere,true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAtmosphere()});
