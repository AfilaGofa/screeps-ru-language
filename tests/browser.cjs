const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const fs = require('node:fs');
const errors = [];
async function run(){
  fs.mkdirSync('reference',{recursive:true});
  const profile = fs.mkdtempSync('reference/chrome-');
  for(const restart of [false,true]){
    const context = await chromium.launchPersistentContext(profile,{
      channel:'chrome',chromiumSandbox:true,headless:true,viewport:{width:1280,height:900}
    });
    try {
      const page = context.pages()[0];
      page.setDefaultTimeout(20000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      await page.goto(pathToFileURL('demo/index.html').href);
      const toggle = page.locator('.ru-selector > button');
      async function select(lang){
        await toggle.click();
        await page.locator('.ru-selector [lang='+lang+']').click();
      }
      assert.equal(await toggle.innerText(),restart?'Язык':'Language');
      if(!restart) await select('ru');
      for(const lang of ['ru','en','ru']){
        await select(lang);
        await page.click('#redraw');
        assert.equal(await toggle.count(),1);
        assert.equal(await page.locator('nav .menu__item').first().innerText(),lang==='ru'?'Обзор':'Overview');
        assert.equal(await page.locator('h2').innerText(),lang==='ru'?'Комната симуляции':'Simulation Room');
        assert.equal(await page.locator('pre').innerText(),'creep.say("World");');
        await page.click('.exit');
        assert.equal(await page.locator('.exit').innerText(),lang==='ru'?'Вернуться в симуляцию':'Return to simulation');
        await page.click('.exit');
        assert.equal(await page.locator('.exit').innerText(),lang==='ru'?'Выйти из симуляции':'Leave simulation');
        await toggle.click();
        await page.screenshot({path:'reference/'+lang+'.png',fullPage:true});
        await toggle.click();
      }
      await page.setViewportSize({width:960,height:720});
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll('button,aside,nav,body')].some(e=>e.scrollWidth>e.clientWidth)),false);
      const ms = await page.evaluate(async()=>{
        const el = document.createElement('span');
        el.dataset.label='';
        el.textContent='Unknown';
        document.querySelector('main').append(el);
        await Promise.resolve();
        if(el.textContent!=='Unknown') throw Error('fallback');
        const t=performance.now();
        for(let i=0;i<100;i++){ rebuild(); await Promise.resolve(); }
        return performance.now()-t;
      });
      console.log('100 redraws (ms)',ms);
      assert.equal(await toggle.count(),1);
      if(restart){
        await page.click('#remove');
        await page.click('#redraw');
        assert.equal(await toggle.count(),0);
        assert.equal(await page.locator('h2').innerText(),'Simulation Room');
        assert.equal(await page.evaluate(()=>localStorage.getItem('screeps-ru-language.locale')),null);
      }
    } finally {await context.close()}
  }
  assert.deepEqual(errors,[]);
  console.log('PASS');
}
run().catch(e=>{console.error(e);process.exitCode=1});
