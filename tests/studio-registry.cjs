// Run from the repo root with Playwright and Chromium or BROWSER_CHANNEL=msedge.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = require('../personas/seraphina-vale.json');
const sample = {...base,id:'sample',name:'Sample Guide'};
const manifest = structuredClone(require('../personas/registry.json'));
manifest.personas.push({id:'sample',package:'sample.json',status:'active'});

async function check(browser,width) {
  const page = await browser.newPage({viewport:{width,height:844}});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let fail=false, wrongOwner=false, hold=false, release;
  const notes = require('../personas/seraphina-vale.knowledge.json');
  const guide = {...notes,personaId:'sample',entries:[{...notes.entries[0],title:'Sample note',text:'<b>Plain text</b>'}]};
  const held = new Promise(resolve=>{ release=resolve; });
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://studio.test') return route.abort();
    const path=url.pathname.slice(1);
    if(path==='studio/assets.json') return route.fulfill({json:[]});
    if(path==='personas/registry.json') return route.fulfill({json:manifest});
    if(path==='personas/sample.knowledge.json') {
      if(hold) await held;
      return route.fulfill({json:wrongOwner?notes:guide});
    }
    if(path==='personas/sample.voice.json') return route.fulfill({status:404});
    if(path==='personas/sample.json') return route.fulfill(fail?{status:503}:{json:sample});
    if(!/^(studio|personas)\/[a-z.-]+\.(html|js|mjs|json)$/.test(path)) return route.fulfill({status:404});
    return route.fulfill({path,contentType:path.endsWith('.html')?'text/html':path.endsWith('.json')?'application/json':'text/javascript'});
  });
  await page.goto('https://studio.test/studio/index.html');
  const picker=page.getByLabel('Registered persona');
  const copy=page.getByText('Copy preview to editor');
  const refresh=page.getByRole('button',{name:'Refresh registry',exact:true});
  const name=page.locator('#personaName');
  await page.getByText(/Seraphina Vale •/).waitFor();
  await page.getByText('Knowledge library',{exact:true}).click();
  const library=page.locator('details').filter({hasText:'Knowledge library'});
  const search=library.getByLabel('Search knowledge');
  await library.getByText('The unmarked road',{exact:true}).waitFor();
  await library.getByLabel('Knowledge category').selectOption('lore');
  await search.fill('TRAVELER');
  assert.equal(await library.locator('article').count(),1);
  await search.fill('unmatched');
  assert.equal(await library.locator('article').count(),0);
  await name.fill('Draft');
  await picker.press('End');
  await page.getByText(/Sample Guide •/).waitFor();
  await library.getByText('Sample note',{exact:true}).waitFor();
  assert.equal(await search.inputValue(),'');
  assert.equal(await library.locator('article b').count(),0);
  assert.equal(await library.locator('article p').textContent(),'<b>Plain text</b>');
  wrongOwner=true;
  await refresh.click();
  await library.getByText(/Knowledge unavailable/).waitFor();
  assert.equal(await library.locator('article').count(),0);
  assert.ok(await copy.isEnabled());
  wrongOwner=false;
  hold=true;
  const delayed=page.waitForRequest('**/sample.knowledge.json');
  await Promise.all([refresh.click(),delayed]);
  await picker.selectOption(base.id);
  await library.getByText('The unmarked road',{exact:true}).waitFor();
  const finished=page.waitForEvent('requestfinished',r=>r.url().endsWith('/sample.knowledge.json'));
  release();
  await finished;
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  assert.equal(await library.locator('article').count(),notes.entries.length);
  assert.equal(await library.getByText('Sample note').count(),0);
  hold=false;
  await picker.selectOption('sample');
  await library.getByText('Sample note',{exact:true}).waitFor();
  assert.equal(await name.inputValue(),'Draft');
  page.once('dialog',d=>d.dismiss());
  await copy.press('Enter');
  assert.equal(await name.inputValue(),'Draft');
  page.once('dialog',d=>d.accept());
  await copy.press('Enter');
  assert.equal(await name.inputValue(),sample.name);
  const download=page.waitForEvent('download');
  await page.locator('#personaExport').click();
  assert.deepEqual(JSON.parse(fs.readFileSync(await (await download).path())),sample);
  await page.locator('#personaFile').setInputFiles('personas/seraphina-vale.json');
  await page.getByText(/Metadata loaded/).waitFor();
  assert.equal(await name.inputValue(),base.name);
  fail=true;
  await refresh.click();
  await page.getByText(/Preview unavailable/).waitFor();
  assert.ok(await copy.isDisabled());
  assert.equal(await name.inputValue(),base.name);
  fail=false;
  await refresh.click();
  await page.getByText(/Sample Guide •/).waitFor();
  await page.reload();
  await page.getByText(/Seraphina Vale •/).waitFor();
  assert.equal(await picker.inputValue(),manifest.defaultPersona);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width,'passed');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL});
  try { for(const width of [390,1280]) await check(browser,width); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
