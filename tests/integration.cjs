// Real AngularJS library, synthetic panel, explicit NW file API stand-in.
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

async function run(){
  const file = process.argv[2];
  const angular = execFileSync(process.argv[3],['-NoProfile','-File','tests/angular-library.ps1'],
    {encoding:'utf8',maxBuffer:4*1024*1024});
  const browser = await chromium.launch({channel:'chrome',chromiumSandbox:true});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('console', m=>{if(m.type()==='error')errors.push(m.text())});
    await page.route('**/*', route=>route.fulfill({contentType:'text/html',body:
      '<!doctype html><main><div ng-if="visible" class="simulation">'+
      '<button class="aside-block-header" ng-click="clicks.value=clicks.value+1"><i></i>{{heading}}</button>'+
      '<button ng-href="#!/sim">Leave simulation</button></div></main>'+
      '<app-menu><a class="menu__item"><div class="--column"><div>Change server</div></div></a></app-menu>'}));
    await page.goto('http://fixture.invalid/');
    await page.addScriptTag({content:angular});
    const packs = {'ru.json':fs.readFileSync(path.join(path.dirname(file),'languages/ru.json'),'utf8'),
      'xx.json':JSON.stringify({meta:{code:'xx',name:'Test'},translations:{'menu.language':'<b>Test</b>'}}),
      'invalid.json':'{'};
    await page.evaluate(packs=>{
      const root = angular.bootstrap(document.querySelector('main'),[]).get('$rootScope');
      window.fixture = root;
      root.$apply(()=>Object.assign(root,{heading:'Simulation Room',visible:true,clicks:{value:0}}));
      window.process = {execPath:'nw.exe'};
      window.require = name=> name==='path'?{dirname:()=>'.',join:(...a)=>a.join('/')} : {
        readdirSync:()=>Object.keys(packs).map(name=>({name,isFile:()=>true})),
        statSync:()=>({size:100}),
        readFileSync:p=>new TextEncoder().encode(packs[p.split('/').pop()])
      };
    },packs);
    await page.addScriptTag({path:file});
    await page.addScriptTag({path:file});
    const toggle = page.locator('.ru-selector > button');
    const header = page.locator('.aside-block-header');
    assert.equal(await toggle.count(),1);
    assert.equal(await page.locator('.ru-selector [lang]').count(),3);
    async function select(code){
      await toggle.click();
      await page.locator('.ru-selector [lang='+code+']').click();
    }
    await select('xx');
    assert.equal(await toggle.textContent(),'<b>Test</b>');
    assert.equal(await toggle.locator('b').count(),0);
    await select('ru');
    assert.equal(await header.innerText(),'Комната симуляции');
    await header.click();
    assert.equal(await page.evaluate(()=>fixture.clicks.value),1);
    await page.evaluate(()=>fixture.$apply(()=>{fixture.heading='History'}));
    assert.equal(await header.innerText(),'History');
    await page.evaluate(()=>{
      fixture.$apply(()=>{fixture.visible=false});
      fixture.$apply(()=>{fixture.visible=true;fixture.heading='Simulation Room'});
    });
    await page.getByText('Комната симуляции').waitFor();
    assert.equal(await header.locator('i').count(),1);
    await select('en');
    assert.equal(await header.innerText(),'Simulation Room');
    assert.deepEqual(errors,[]);
    console.log('AngularJS panel and packaged bootstrap PASS');
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
