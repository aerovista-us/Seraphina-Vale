// Run from the repository root with Playwright installed. Use BROWSER_CHANNEL=msedge on Windows.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {once}=require('node:events');
const sample={...require('../personas/seraphina-vale.json'),id:'sample',name:'Sample Guide'};
const manifest=structuredClone(require('../personas/registry.json'));
manifest.personas.push({id:'sample',package:'sample.json',status:'active'});
const catalog=require('../studio/assets.json');
const allowed=new Set(catalog.map(a=>a.path));
const server=http.createServer((req,res)=>{
  const file=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
  const send=(type,data)=>{res.setHeader('Content-Type',type);res.end(data)};
  if(file==='personas/sample.json') return send('application/json',JSON.stringify(sample));
  if(file==='personas/registry.json') return send('application/json',JSON.stringify(manifest));
  if(file==='sample.html') return send('text/html; charset=utf-8',fs.readFileSync('index.html','utf8')
    .replace("const oraclePersonaId = 'seraphina-vale';","const oraclePersonaId = 'sample';"));
  const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
  if(!file.includes('..') && !file.includes('\\') && (allowed.has(file) || /^(studio\/|personas\/)?[\w.-]+\.(js|mjs|json|html)$/.test(file)) && fs.existsSync(file))
    return send(mime[path.extname(file)]||'application/octet-stream',fs.readFileSync(file));
  res.writeHead(404).end();
});
async function check(browser,width,origin){
  const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const go=file=>p.goto(origin+'/'+file,{waitUntil:'domcontentloaded'});
  const button=name=>p.getByRole('button',{name,exact:true}).click();
  await go('studio/index.html');
  const picker=p.getByLabel('Registered persona');
  const select=async id=>{
    await picker.selectOption(id);
    await p.getByText(id==='sample'?/Sample Guide •/:/Seraphina Vale •/).waitFor();
  };
  await p.getByText(/Seraphina Vale •/).waitFor();
  await p.getByText('Knowledge library',{exact:true}).click();
  await p.getByText('The unmarked road',{exact:true}).waitFor();
  await p.fill('#personaName','First draft');
  await button('Save local draft');
  await select('sample');
  await p.getByText(/Knowledge unavailable/).waitFor();
  assert.equal(await p.getByText('The unmarked road',{exact:true}).count(),0);
  await button('Save local draft');
  assert.match(await p.innerText('#personaStatus'),/matching/);
  await button('Restore local draft');
  assert.match(await p.innerText('#personaStatus'),/No saved draft/);
  await button('Copy preview to editor');
  await p.fill('#personaName','Second draft');
  await button('Save local draft');
  await p.reload();
  await select('sample');
  await button('Restore local draft');
  assert.equal(await p.inputValue('#personaName'),'Second draft');
  await button('Delete local draft');
  await button('Restore local draft');
  assert.match(await p.innerText('#personaStatus'),/No saved draft/);
  await select('seraphina-vale');
  await button('Restore local draft');
  assert.equal(await p.inputValue('#personaName'),'First draft');
  console.log(width,'draft separation, reload, deletion passed');
  assert.equal(await p.locator('#assets button').count(),catalog.length);
  const image=p.locator('#assets img').first();
  await image.scrollIntoViewIfNeeded();
  await image.evaluate(img=>img.decode());
  await image.click();
  await p.fill('#presetName','Test scene');
  await p.click('#preset');
  await p.click('#clear');
  assert.equal(await p.locator('#layers button').count(),0);
  await p.click('#restore');
  await p.locator('#layers button').first().waitFor();
  // The catalog thumbnail and canvas layer decode independently.
  await p.waitForFunction(()=>{
    const canvas=document.getElementById('scene');
    const pixels=new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer);
    return pixels.some(pixel=>pixel!==pixels[0]);
  },null,{timeout:15000,polling:200});
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:15000}),p.click('#png')]);
  const png=fs.readFileSync(await dl.path());
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,720]);
  console.log(width,catalog.length,'catalog entries, scene restore and PNG passed');
  const remember=async token=>{
    await p.check('#rememberChat');
    await p.click('#savePrefs');
    await p.fill('#chatInput',token+'-chat');
    await p.press('#chatInput','Enter');
    await p.fill('#entry',token+'-journal');
    await p.click('#save');
    await p.reload();
  };
  const verify=async (mine,other)=>{
    for(const [selector,kind] of [['#chatlog','chat'],['#entries','journal']]){
      const text=await p.textContent(selector);
      if(mine) assert.ok(text.includes(mine+'-'+kind),selector+' missing '+mine);
      assert.ok(!text.includes(other+'-'+kind),selector+' leaked '+other);
    }
  };
  await go('index.html');
  await remember('alpha');
  await verify('alpha','beta');
  await go('sample.html');
  await verify(null,'alpha');
  assert.equal(await p.isChecked('#rememberChat'),false);
  await remember('beta');
  await verify('beta','alpha');
  await go('index.html');
  await verify('alpha','beta');
  await go('sample.html');
  await Promise.all([p.waitForEvent('load'),p.click('#v4Private')]);
  await verify(null,'beta');
  await go('index.html');
  await verify('alpha','beta');
  console.log(width,'Oracle record separation and scoped erase passed');
  await p.locator('#modes button').nth(1).click();
  await p.click('#all');
  await p.getByRole('heading',{name:'The thread between the cards'}).waitFor();
  await button('Carry this reflection to journal');
  assert.match(await p.inputValue('#entry'),/thread between the cards/);
  await p.click('#violetNext');
  assert.match(await p.innerText('#violetChapterCount'),/2 of 3/);
  await p.selectOption('#violetStory','1');
  assert.match(await p.innerText('#violetChapterCount'),/1 of 3/);
  assert.deepEqual(errors,[]);
  console.log(width,'tarot, journal handoff, story navigation passed');
  await p.close();
}
(async()=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL});
  try {
    for(const w of [390,1280]) await check(browser,w,'http://127.0.0.1:'+server.address().port);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
