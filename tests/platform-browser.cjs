const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {once}=require('node:events');
const ids=['seraphina-vale','lenora-voss','byte'];
const bundles=Object.fromEntries(ids.map(id=>[id,require('../personas/'+id+'.bundle.json')]));
const allow=new Set(ids.flatMap(id=>bundles[id].appearance.assets));
const server=http.createServer((req,res)=>{
  const file=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
  const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
  if(!file.includes('..')&&!file.includes('\\')&&(allow.has(file)||/^(characters|personas|studio)\/[\w.-]+\.(html|mjs|json)$/.test(file))&&fs.existsSync(file)){
    res.setHeader('Content-Type',mime[path.extname(file)]);return res.end(fs.readFileSync(file));
  }
  res.writeHead(404).end();
});
async function check(browser,width,origin){
  const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
  p.setDefaultTimeout(8000);const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{
    const engine=new EventTarget();window.calls=[];window.cancelled=0;
    engine.getVoices=()=>[];engine.speak=u=>{calls.push(u.text);u.onstart?.()};engine.cancel=()=>cancelled++;
    Object.defineProperty(window,'speechSynthesis',{value:engine});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}});
  });
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const base=origin+'/characters/index.html';
  const go=id=>p.goto(base+'?persona='+id,{waitUntil:'domcontentloaded'});
  const ready=async id=>{
    const b=bundles[id];await p.getByRole('heading',{name:b.persona.name,exact:true}).waitFor();
    await p.locator('#experience').waitFor({state:'visible'});
    const img=p.locator('#portrait');await img.evaluate(i=>i.decode());assert.equal(await p.locator('#gallery button').count(),b.appearance.assets.length);
    for(const image of await p.locator('#gallery img').all()){await image.scrollIntoViewIfNeeded();await image.evaluate(i=>i.decode());}
  };
  const choose=async id=>{await p.locator('#directory [data-id="'+id+'"]').click();await ready(id);};
  const save=()=>p.getByRole('button',{name:'Save local records',exact:true}).click();
  await go('seraphina-vale');await ready('seraphina-vale');
  assert.ok(await p.locator('#directory button').count()>=3);
  for(const id of ids){
    if(id!=='seraphina-vale')await choose(id);
    const entry=bundles[id].knowledge.entries[0];
    await p.getByRole('button',{name:entry.title,exact:true}).click();
    assert.equal(await p.locator('#transcript .message p').textContent(),entry.text);
    await p.locator('#journal').fill('Journal for '+id);await save();
    await p.getByText('Saved records for '+bundles[id].persona.name+'.',{exact:true}).waitFor();
    await p.getByText('Voice preview',{exact:true}).click();
    await p.getByRole('button',{name:'Play sample',exact:true}).click();
    assert.equal(await p.evaluate(()=>calls.at(-1)),bundles[id].voice.delivery.reflection.sample);
    await p.getByText('Voice preview',{exact:true}).click();
  }
  for(const id of ids){
    await choose(id);
    assert.equal(await p.locator('#journal').inputValue(),'Journal for '+id);
    assert.equal(await p.locator('#transcript .message').count(),1);
    assert.equal(await p.locator('#transcript .message p').textContent(),bundles[id].knowledge.entries[0].text);
  }
  await p.reload();await ready('byte');assert.equal(await p.locator('#journal').inputValue(),'Journal for byte');
  await p.getByText('Voice preview',{exact:true}).click();
  await p.getByRole('button',{name:'Play sample',exact:true}).click();
  const cancelled=await p.evaluate(()=>window.cancelled);
  await choose('lenora-voss');
  assert.equal(await p.evaluate(()=>window.cancelled),cancelled+1);
  await choose('byte');
  await p.getByRole('button',{name:'Clear this character’s records',exact:true}).click();
  assert.equal(await p.locator('#journal').inputValue(),'');
  assert.equal(await p.locator('#transcript .message').count(),0);
  await choose('lenora-voss');assert.equal(await p.locator('#journal').inputValue(),'Journal for lenora-voss');
  await choose('seraphina-vale');assert.equal(await p.locator('#journal').inputValue(),'Journal for seraphina-vale');
  // Delay Byte's bundle response and choose Lenora before it arrives.
  let release;const hold=new Promise(r=>release=r);
  await p.route('**/personas/byte.bundle.json',async r=>{await hold;await r.continue()},{times:1});
  const request=p.waitForRequest('**/personas/byte.bundle.json');
  await Promise.all([p.locator('#directory [data-id="byte"]').click(),request]);
  assert.ok(await p.locator('#experience').isHidden());
  await choose('lenora-voss');
  const finished=p.waitForEvent('requestfinished',r=>r.url().endsWith('/byte.bundle.json'));release();await finished;
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await p.locator('#name').textContent(),bundles['lenora-voss'].persona.name);
  await go('unknown');await p.getByText(/Character unavailable/).waitFor();assert.ok(await p.locator('#experience').isHidden());
  await choose('byte');assert.equal(await p.locator('#journal').inputValue(),'');
  assert.deepEqual(errors,[]);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow on '+width);
  await p.close();console.log(width,'three official personas, decoded portraits, scripted topics, speech calls, scoped records, racing selection and direct links passed');
}
(async()=>{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL});
  try{for(const w of [390,1280])await check(browser,w,'http://127.0.0.1:'+server.address().port)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
