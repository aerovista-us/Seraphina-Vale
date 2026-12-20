const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {once}=require('node:events');
const assert=require('node:assert/strict');
const assets=JSON.parse(fs.readFileSync('studio/assets.json','utf8').replace(/^\uFEFF/,''));
const lenora=require('../personas/candidates/lenora-voss.bundle.json');
const allowed=new Set(assets.map(a=>a.path));
const server=http.createServer((req,res)=>{
  const file=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
  const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
  if(!file.includes('..')&&!file.includes('\\')&&(allowed.has(file)||/^(studio|personas)\/[\w.-]+\.(html|mjs|js|json)$/.test(file))&&fs.existsSync(file)){
    res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');return res.end(fs.readFileSync(file));
  }
  res.writeHead(404).end();
});
async function check(browser,width,origin){
  const page=await browser.newPage({viewport:{width,height:844}});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  await page.addInitScript(()=>{
    const engine=new EventTarget();window.spoken=[];
    engine.getVoices=()=>[];
    engine.speak=u=>{window.spoken.push(u.text);u.onstart?.()};
    engine.cancel=()=>{};Object.defineProperty(window,'speechSynthesis',{value:engine});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}});
  });
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const fill=(label,value)=>page.getByLabel(label,{exact:true}).fill(value);
  const next=()=>click('Next');
  const heading=async name=>page.getByRole('heading',{name,exact:true}).waitFor();
  await page.goto(origin+'/studio/index.html');
  await page.getByRole('link',{name:'Create character'}).click();
  await heading('Identity');
  await next();assert.match(await page.innerText('#notice'),/Invalid persona/);
  await fill('Persona ID','test-guide');await fill('Display name','Test Guide');await fill('Role or archetype','Guide');
  await fill('Backstory','Fictional guide for portability testing.');await fill('Voice direction','Thoughtful.');
  await next();await heading('Personality');
  await click('Save wizard draft');
  await page.reload();await click('Restore local draft');await heading('Personality');
  await fill('Traits and temperament','Curious');await fill('Boundaries and communication rules','Respect choices.');
  await next();await heading('Appearance');
  const first=page.locator('.asset input').first();await first.waitFor();await first.check();
  await click('Use as portrait');
  const img=page.getByAltText('Selected portrait');await img.evaluate(el=>el.decode());
  await next();await heading('Knowledge');await click('Add knowledge entry');
  await fill('Title','Origin');await fill('Text','A fictional guide.');await fill('Source','Test fixture');
  await next();await heading('Voice');
  for(const mode of ['reflection','conversation','story']){
    await fill(mode+' rate','0.85');await fill(mode+' pitch','0.9');
    await fill(mode+' direction','Warm.');await fill(mode+' sample',mode+' sample');
  }
  await click('Apply settings to voice preview');
  await page.getByText('Voice preview',{exact:true}).click();
  await click('Play sample');assert.deepEqual(await page.evaluate(()=>spoken),['reflection sample']);
  await click('Stop sample');
  await next();await heading('Validation');await page.getByText('Package structure valid for Test Guide.').waitFor();
  await click('Continue to export');await heading('Export');
  const exportFile=async name=>{
    const [download]=await Promise.all([page.waitForEvent('download'),click(name)]);
    return JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  };
  const b=await exportFile('Export full bundle');
  assert.equal(b.persona.id,'test-guide');assert.equal(b.knowledge.personaId,'test-guide');
  assert.equal(b.appearance.portrait,assets[0].path);
  assert.deepEqual(await exportFile('Export metadata'),b.persona);
  await click('Save wizard draft');await page.getByText('Saved wizard draft to this browser.').waitFor();
  await page.reload();await click('Restore local draft');await click('Identity');assert.equal(await page.getByLabel('Display name',{exact:true}).inputValue(),'Test Guide');
  const importData=async data=>page.locator('#file').setInputFiles({name:'bundle.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await importData({...b,voice:{...b.voice,personaId:'someone-else'}});await page.getByText(/Import failed/).waitFor();
  assert.equal(await page.getByLabel('Display name',{exact:true}).inputValue(),'Test Guide');
  await importData(lenora);await page.getByText(/Loaded Lenora/).waitFor();
  await click('Export');await heading('Export');assert.deepEqual(await exportFile('Export full bundle'),lenora);
  await importData({...lenora,appearance:{portrait:'images/unavailable.png',assets:['images/unavailable.png']}});
  await page.getByText(/Loaded Lenora/).waitFor();await click('Validation');
  await page.getByText(/Missing destination assets/).waitFor();
  await click('Delete saved draft');await click('Restore local draft');await page.getByText('No saved wizard draft.').waitFor();
  assert.deepEqual(errors,[]);await page.close();console.log(width,'wizard creation, actual artwork, playback calls, exports, restore, Lenora import and missing assets passed');
}
(async()=>{
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL});
  try{for(const width of [390,1280])await check(browser,width,'http://127.0.0.1:'+server.address().port)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
