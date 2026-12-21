const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http');
const {once}=require('node:events');
const names=Object.fromEntries(['seraphina-vale','lenora-voss','byte'].map(id=>[id,require('../personas/'+id+'.json').name]));
(async()=>{
  const {createOllamaProvider,createPersonaEngine}=await import('../runtime/persona-engine.mjs');
  const {createPlatformServer}=await import('../runtime/platform-server.mjs');
  let calls=[],mode='normal',release,waiting;
  const fixture=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/api/tags')return res.end(JSON.stringify({models:[{name:'fixture:local',size:100}]}));
    let data='';for await(const c of req)data+=c;const call=JSON.parse(data);calls.push(call);
    if(mode==='hold'){waiting?.();await new Promise(r=>release=r);}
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
      calls=[];mode='normal';
      const page=await browser.newPage({viewport:{width,height:844}}),errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(8000);
      const $=id=>page.locator('#'+id),ready=async id=>{
        await page.getByRole('heading',{name:names[id],exact:true}).waitFor();
        await page.getByText('Local model available. Enable AI to send a message.',{exact:true}).waitFor();
        assert.ok(await $('aiForm').isHidden());assert.equal(await $('aiOptIn').isChecked(),false);
      };
      const choose=async id=>{await page.locator('[data-id="'+id+'"]').click();await ready(id)};
      const send=async text=>{await $('aiInput').fill(text);await $('aiSend').click()};
      const received=()=>page.getByText('Local AI response received.',{exact:true}).waitFor();
      await page.goto(origin+'/characters/');await ready('seraphina-vale');
      assert.equal(calls.length,0);
      for(const id of Object.keys(names)){
        if(id!=='seraphina-vale')await choose(id);
        await $('journal').fill('PRIVATE JOURNAL '+id);await $('save').click();
        await $('aiOptIn').check();await send('Hello '+id);await received();
        const call=calls.at(-1);assert.ok(call.messages[0].content.includes('"id":"'+id+'"'));
        assert.equal(call.messages.length,2);assert.ok(!JSON.stringify(call).includes('PRIVATE JOURNAL'));
        assert.equal(await $('aiTranscript').locator('.message').count(),2);
        await send('Follow-up');await received();assert.equal(calls.at(-1).messages.length,4);
        await $('aiOptIn').uncheck();assert.equal(await $('aiTranscript').locator('.message').count(),0);
      }
      await $('aiOptIn').check();mode='fail';await send('Retry this');
      await page.getByText(/Local AI unavailable or request failed/).waitFor();
      assert.equal(await $('aiInput').inputValue(),'Retry this');assert.equal(await $('aiTranscript').locator('.message').count(),0);
      mode='normal';await $('aiSend').click();await received();
      mode='hold';let atFixture=new Promise(r=>waiting=r);await send('Do not cross characters');await atFixture;
      await choose('lenora-voss');mode='normal';release();
      await page.waitForTimeout(150);assert.equal(await $('aiTranscript').locator('.message').count(),0);
      assert.equal(await $('journal').inputValue(),'PRIVATE JOURNAL lenora-voss');
      await $('aiOptIn').check();await send('Fresh Lenora');await received();
      assert.equal(calls.at(-1).messages.length,2);
      mode='hold';atFixture=new Promise(r=>waiting=r);await send('Stop this');await atFixture;
      await $('aiStop').click();await page.getByText('Stopped. Your message was not added.',{exact:true}).waitFor();
      mode='normal';release();await page.waitForTimeout(150);
      assert.equal(await $('aiTranscript').locator('.message').count(),2);
      await page.reload();await ready('lenora-voss');assert.equal(await $('aiTranscript').locator('.message').count(),0);
      assert.equal(await $('journal').inputValue(),'PRIVATE JOURNAL lenora-voss');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.deepEqual(errors,[]);await page.close();console.log(width,'opt-in, three identities, context, journal isolation, retry, cancel, switch, reload and layout passed');
    }
  } finally{await browser.close();server.closeAllConnections();server.close();fixture.closeAllConnections();fixture.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
