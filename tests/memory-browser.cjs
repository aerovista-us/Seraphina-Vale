const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises');
const {once}=require('node:events');
const ids=['seraphina-vale','lenora-voss','byte'];
const names=Object.fromEntries(ids.map(id=>[id,require('../personas/'+id+'.json').name]));
(async()=>{
  const {createOllamaProvider,createPersonaEngine}=await import('../runtime/persona-engine.mjs');
  const {createPlatformServer}=await import('../runtime/platform-server.mjs');
  const {makeMemory,memoryKey}=await import('../personas/memory.mjs');
  let calls=[],available=true,mode='normal';
  const fixture=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/api/tags')return res.end(JSON.stringify({models:available?[{name:'fixture:local',size:100}]:[]}));
    let data='';for await(const c of req)data+=c;calls.push(JSON.parse(data));
    if(mode==='fail')return res.writeHead(503).end('{}');
    res.end(JSON.stringify({model:'fixture:local',done:true,message:{role:'assistant',content:'Fixture reply '+calls.length}}));
  });
  fixture.listen(0,'127.0.0.1');await once(fixture,'listening');
  const server=await createPlatformServer({engine:createPersonaEngine({provider:createOllamaProvider({model:'fixture:local',base:'http://127.0.0.1:'+fixture.address().port})})});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL});
  try{
    for(const width of [390,1280]){
      calls=[];available=true;mode='normal';
      const context=await browser.newContext({viewport:{width,height:844},acceptDownloads:true});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(8000);
      const $=id=>page.locator('#'+id);
      const ready=async(id,provider=true)=>{
        await page.getByRole('heading',{name:names[id],exact:true}).waitFor();
        await page.getByText(provider?'Local model available. Enable AI to send a message.':'Scripted mode. Local model unavailable.',{exact:true}).waitFor();
        assert.ok(await $('memory').isVisible());assert.ok(await $('aiForm').isHidden());
        assert.equal(await $('aiOptIn').isChecked(),false);
        assert.ok(await $('memoryResume').isDisabled());
      };
      const choose=async id=>{await page.locator('[data-id="'+id+'"]').click();await ready(id)};
      const send=async text=>{await $('aiInput').fill(text);await $('aiSend').click();await page.getByText('Local AI response received.',{exact:true}).waitFor()};
      const raw=id=>page.evaluate(k=>localStorage.getItem(k),memoryKey(id));
      const loadFile=async data=>{$('memoryFile');await $('memoryFile').setInputFiles({name:'memory.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await $('memoryImport').click()};
      await page.goto(origin+'/characters/');await ready(ids[0]);
      for(const id of ids){
        if(id!==ids[0])await choose(id);
        await $('journal').fill('JOURNAL PRIVATE '+id);await $('save').click();
        await $('aiOptIn').check();await send('Memory '+id);
        assert.equal(await raw(id),null,'memory must not autosave');
        await $('memoryDays').selectOption('1');await $('memorySave').click();
        await page.getByText(/Conversation saved for/).waitFor();
        const saved=JSON.parse(await raw(id));assert.equal(saved.retentionDays,1);assert.equal(saved.personaId,id);assert.equal(saved.messages[0].content,'Memory '+id);
        assert.ok(!JSON.stringify(saved).includes('JOURNAL PRIVATE'));
        await $('aiOptIn').uncheck();assert.equal(await $('aiTranscript').locator('.message').count(),0);
      }
      const before=calls.length;await page.reload();await ready('byte');assert.equal(calls.length,before);
      await $('memoryInspect').locator('summary').click();assert.equal(await $('memoryMessages').locator('.message p').first().textContent(),'Memory byte');
      await $('aiOptIn').check();await send('Fresh no resume');assert.equal(calls.at(-1).messages.length,2);
      await $('memoryResume').click();assert.equal(await $('aiTranscript').locator('.message p').first().textContent(),'Memory byte');
      const preResume=calls.length;await send('Follow-up after resume');assert.equal(calls.length,preResume+1);
      assert.equal(calls.at(-1).messages[1].content,'Memory byte');assert.ok(!JSON.stringify(calls.at(-1)).includes('Memory lenora-voss'));
      const savedRaw=await raw('byte');mode='fail';await $('aiInput').fill('Failed turn');await $('aiSend').click();
      await page.getByText(/Local AI unavailable or request failed/).waitFor();assert.equal(await raw('byte'),savedRaw);mode='normal';
      await $('aiOptIn').uncheck();
      const downloaded=page.waitForEvent('download');await $('memoryExport').click();const download=await downloaded;
      assert.equal(download.suggestedFilename(),'byte.conversation-memory.json');
      const exported=JSON.parse(await fs.readFile(await download.path(),'utf8'));assert.deepEqual(exported,JSON.parse(savedRaw));
      await choose('lenora-voss');const lenoraRaw=await raw('lenora-voss');
      await loadFile(exported);await page.getByText(/Import rejected/).waitFor();assert.equal(await raw('lenora-voss'),lenoraRaw);
      await choose('byte');await $('memoryClear').click();await page.getByText(/Saved conversation deleted/).waitFor();assert.equal(await raw('byte'),null);
      assert.equal(await raw('lenora-voss'),lenoraRaw);assert.ok(await raw('seraphina-vale'));
      assert.equal(await $('journal').inputValue(),'JOURNAL PRIVATE byte');
      const preImport=calls.length;await loadFile(exported);await page.getByText(/Imported memory/).waitFor();assert.equal(calls.length,preImport);
      assert.equal(await $('aiOptIn').isChecked(),false);assert.ok(await $('memoryResume').isDisabled());
      assert.equal(await raw('byte'),savedRaw);
      // Same-origin second tab deletion clears a resumed in-memory conversation.
      await $('aiOptIn').check();await $('memoryResume').click();
      const other=await context.newPage();await other.goto(origin+'/characters/?persona=byte');
      await other.locator('#memoryClear').waitFor({state:'visible'});other.on('dialog',d=>d.accept());
      await other.locator('#memoryClear').click();await page.getByText(/Memory changed in another tab/).waitFor();
      assert.equal(await $('aiTranscript').locator('.message').count(),0);assert.equal(await raw('byte'),null);
      await other.close();
      // An expired record is pruned on next selection; imported expired memory is refused.
      const expired=makeMemory('byte',[{role:'user',content:'old'},{role:'assistant',content:'old reply'}],1,Date.now()-2*86400000);
      await page.evaluate(({k,v})=>localStorage.setItem(k,v),{k:memoryKey('byte'),v:JSON.stringify(expired)});
      await page.reload();await ready('byte');await page.getByText(/Expired conversation removed/).waitFor();assert.equal(await raw('byte'),null);
      await loadFile(expired);await page.getByText(/Import rejected/).waitFor();assert.equal(await raw('byte'),null);
      // Memory inspection/import/export remain available with no model.
      available=false;await page.reload();await ready('byte',false);
      await loadFile(exported);await page.getByText(/Imported memory/).waitFor();assert.ok(await $('memoryExport').isEnabled());assert.ok(await $('memoryResume').isDisabled());
      assert.equal(calls.length,preImport);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.deepEqual(errors,[]);await context.close();
      console.log(width,'manual save, per-character retention, no auto resume, export/import, wrong identity, cross-tab deletion, expiry, offline memory and layout passed');
    }
  }finally{await browser.close();server.closeAllConnections();server.close();fixture.closeAllConnections();fixture.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
