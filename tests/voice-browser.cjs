// Playwright exercises the actual UI with a silent, controllable speech engine.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const profile=require('../personas/seraphina-vale.voice.json');
const manifest=structuredClone(require('../personas/registry.json'));
manifest.personas.push({id:'sample',package:'sample.json',status:'active'});
const sample={...require('../personas/seraphina-vale.json'),id:'sample',name:'Sample Guide'};

async function check(browser,width) {
  const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  let fail=false;
  await p.addInitScript(()=>{
    const engine=new EventTarget();
    window.calls=[];
    window.cancels=0;
    engine.getVoices=()=>[{name:'Test',lang:'en-GB',voiceURI:'test'}];
    engine.speak=u=>{window.calls.push(u);u.onstart?.()};
    engine.cancel=()=>{window.cancels++};
    Object.defineProperty(window,'speechSynthesis',{value:location.search==='?silent'?undefined:engine});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class { constructor(text){this.text=text} }});
  });
  await p.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=url.pathname.slice(1);
    if(url.origin!=='https://voice.test') return route.abort();
    if(file==='studio/assets.json') return route.fulfill({json:[]});
    if(file==='personas/registry.json') return route.fulfill({json:manifest});
    if(file==='personas/sample.json') return route.fulfill({json:sample});
    if(file==='personas/sample.voice.json') return route.fulfill({json:profile});
    if(fail && file.endsWith('.voice.json')) return route.fulfill({status:503});
    if(!/^(studio\/|personas\/)?[\w.-]+\.(js|mjs|json|html)$/.test(file)||!fs.existsSync(file))
      return route.fulfill({status:404});
    const contentType=file.endsWith('.html')?'text/html':file.endsWith('json')?'application/json':'text/javascript';
    return route.fulfill({path:file,contentType});
  });
  const studio='https://voice.test/studio/index.html';
  const open=async url=>{
    await p.goto(url);
    await p.getByText('Voice preview',{exact:true}).click();
  };
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  const last=()=>p.evaluate(()=>{
    const u=calls.at(-1);
    return [u.rate,u.pitch,u.lang,u.voice?.voiceURI||'',u.text];
  });
  await open(studio);
  await p.getByText('Ready to preview.').waitFor();
  assert.equal(await p.evaluate(()=>calls.length),0);
  await p.getByLabel('Delivery style').selectOption('story');
  await p.getByLabel('Browser voice').selectOption('test');
  await p.getByLabel('Speech rate').press('ArrowRight');
  await p.getByLabel('Pitch').press('ArrowLeft');
  await click('Play sample');
  assert.deepEqual(await last(),[0.87,0.87,'en-GB','test',profile.delivery.story.sample]);
  await click('Stop sample');
  await click('Reset delivery');
  await click('Play sample');
  await p.evaluate(()=>calls[0].onend());
  assert.ok(await p.getByRole('button',{name:'Stop sample'}).isEnabled());
  assert.deepEqual((await last()).slice(0,2),[0.86,0.88]);
  await p.evaluate(()=>calls.at(-1).onerror());
  await p.getByText(/Playback failed/).waitFor();
  await click('Play sample');
  await p.getByLabel('Registered persona').selectOption('sample');
  await p.getByText(/Voice profile unavailable/).waitFor();
  assert.equal(await p.evaluate(()=>cancels),2);
  assert.ok(await p.getByRole('button',{name:'Play sample'}).isDisabled());
  assert.equal(await p.locator('[data-sample]').textContent(),'');
  await p.getByLabel('Registered persona').selectOption('seraphina-vale');
  await p.getByText('Ready to preview.').waitFor();
  await click('Play sample');
  assert.deepEqual(await last(),[0.82,0.85,'en-US','',profile.delivery.reflection.sample]);
  await p.evaluate(()=>calls.at(-1).onend());
  await p.getByText('Preview complete.').waitFor();
  await open(studio+'?silent');
  await p.getByText(/Speech unavailable/).waitFor();
  assert.ok(await p.getByRole('button',{name:'Play sample'}).isDisabled());
  assert.equal(await p.locator('[data-sample]').textContent(),profile.delivery.reflection.sample);

  await p.goto('https://voice.test/index.html');
  await p.waitForFunction(()=>typeof oracleVoiceProfile!=='undefined' && oracleVoiceProfile?.revision===1);
  await p.click('#speak');
  assert.deepEqual((await last()).slice(0,2),[0.82,0.85]);
  await p.click('#chatSpeak');
  assert.deepEqual((await last()).slice(0,2),[0.94,0.9]);
  await p.selectOption('#voiceChoice','test');
  await p.click('#violetListen');
  assert.deepEqual((await last()).slice(0,4),[0.86,0.88,'en-GB','test']);
  fail=true;
  await Promise.all([p.waitForResponse(r=>r.url().endsWith('.voice.json')&&r.status()===503),p.reload()]);
  await p.click('#violetListen');
  assert.deepEqual((await last()).slice(0,2),[0.82,0.85]);
  assert.deepEqual(errors,[]);
  await p.close();
  console.log(width,'Studio controls, cancellation, failure, Oracle modes and fallback passed');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL});
  try { for (const width of [390,1280]) await check(browser,width); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
