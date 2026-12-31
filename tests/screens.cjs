const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
require('../demo/prepare.cjs');
const data = JSON.parse(execFileSync(process.argv[2]||'pwsh',['-NoProfile','-File','tests/screen-input.ps1'],
  {encoding:'utf8',maxBuffer:4*1024*1024}));

async function run(){
  const browser = await chromium.launch({channel:'chrome',chromiumSandbox:true});
  try {
    const page = await browser.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
    await page.goto('http://fixture.invalid');
    await page.setContent('<style>app-menu{display:block;width:275px} app-menu li {width:220px;list-style:none}'+
      'app-menu li .menu__item{display:flex;align-items:center;font:15px Arial;min-height:30px;max-height:38px;padding:11px 0 11px 50px;box-sizing:border-box;width:100%}'+
      'app-menu ol{padding:0}footer{display:flex;width:250px;font:12px Arial}</style>'+
      '<app-menu><ol><li><button class="menu__item"><div class="--column"><div>Switch to Season world</div></div></button></li>'+
      '<li><a class="menu__item"><div class="--column"><div>Change server</div></div></a></li></ol>'+
      '<footer><a class="menu__item">Terms of Service</a><a class="menu__item">Privacy policy</a></footer></app-menu>'+
      '<app-enter-base><h1>Persistent World</h1><h2>Seasonal World</h2><a>&nbsp;Enter</a></app-enter-base>'+
      '<app-simulation-mode><h1>Simulation mode</h1><app-tutorial-steps><li>Building structures</li></app-tutorial-steps></app-simulation-mode>'+
      '<app-world-map-base><input placeholder="Search by room or player name..."><button title="Settings">Random Room</button>'+
      '<app-world-tooltip><div class="__room-name">Room W12N8</div><div class="__owner"><label>Owner:</label><img><span>Room</span></div></app-world-tooltip></app-world-map-base>'+
      '<section class="room"><div class="aside-block-header">Construct</div><button uib-tooltip="Construct">Build</button>'+
      '<div><label>Name:</label>Storage</div><div><label>Last saying:</label>Attack</div>'+
      '<div class="construction-available">Available: 12</div><div class="construction-not-available">RCL 5 required</div>'+
      '<div class="world-room"><span class="aside-block-header">shard3 / room W2N8</span></div></section>'+
      '<div class="editor-panel"><a tab-heading-transclude>Console<i></i></a><a tab-heading-transclude>Memory</a><a tab-heading-transclude>Script</a>'+
      '<div class="console-messages-list">Clear</div><div class="memory-watch-value">Delete</div><div class="ace_editor">Commit</div>'+
      '<div class="module-item">World</div><a class="branch-name">Modules</a><button class="open-folder">Open local folder</button></div>');
    await page.addStyleTag({path:'src/ui/menu.css'});
    await page.addScriptTag({path:'.work/demo.js'});
    const initial=await page.evaluate(data=>{
      const template=document.createElement('template');
      template.innerHTML=data.lessons.join('')+data.room;
      template.content.querySelectorAll('script,style,svg,img,iframe,canvas,link').forEach(el=>el.remove());
      document.body.append(template.content);
      window.lessonNodes=[];
      for(const root of document.querySelectorAll('[app-tutorial-content]')){
        const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
        let node;
        while ((node=walker.nextNode())) if(/[a-z]/i.test(node.data))
          lessonNodes.push({node,original:node.data,code:!!node.parentElement.closest('pre,code')});
      }
      window.geometry=()=>[...document.querySelectorAll('app-menu ol>li')].map(e=>[e.offsetTop,e.offsetHeight]);
      return geometry();
    },data);
    async function select(code){
      await page.locator('.ru-selector > button').click();
      await page.locator('.ru-selector [lang='+code+']').click();
    }
    await select('ru');
    assert.deepEqual(await page.evaluate(()=>geometry()),initial);
    const check = await page.evaluate(()=>{
      const all = selector=>[...document.querySelectorAll(selector)].map(e=>e.textContent.trim());
      const missed=lessonNodes.filter(e=>!e.code&&e.original===e.node.data&&e.original.trim().includes(' '));
      return {tabs:all('[tab-heading-transclude]'),unchanged:all('.console-messages-list,.memory-watch-value,.ace_editor,.module-item,.branch-name,.__owner span'),
        name:document.querySelector('section.room').textContent, room:all('.__room-name'),
        code:lessonNodes.filter(e=>e.code&&e.original!==e.node.data).length,
        missing:[...new Set(missed.map(e=>e.original.trim().slice(0,55)))],
        lessons:document.querySelectorAll('[app-tutorial-content]').length,
        changed:lessonNodes.filter(e=>e.original!==e.node.data).length,
        structures:all('.construction-note').filter(s=>/[а-я]/i.test(s)).length,
        overflow:[...document.querySelectorAll('app-menu li:first-child .--column,app-menu footer')].some(e=>e.scrollWidth>e.clientWidth+1)};
    });
    console.log(check);
    assert.deepEqual(check.tabs,['Консоль','Память','Скрипт']);
    assert.deepEqual(check.unchanged,['Room','Clear','Delete','Commit','World','Modules']);
    assert.equal(check.code,0);
    assert.deepEqual(check.missing,[]);
    assert.equal(await page.locator('.construction-available').first().textContent(),'Доступно: 12');
    assert.equal(await page.locator('.construction-not-available').first().textContent(),'Нужен RCL 5');
    assert.equal(await page.locator('.world-room .aside-block-header').first().textContent(),'shard3 / комната W2N8');
    await page.locator('.construction-available').first().evaluate(e=>{e.firstChild.data='Available: 8'});
    assert.equal(await page.locator('.construction-available').first().textContent(),'Доступно: 8');
    assert.equal(check.overflow,false);
    assert.equal(check.lessons,data.lessons.length);
    assert.ok(check.changed>200 && check.structures>=14);
    assert.deepEqual(check.room,['Комната W12N8']);
    assert.ok(check.name.includes('Storage')&&check.name.includes('Attack'));
    for (const [q,s] of [['app-enter-base h1','Постоянный мир'],['app-enter-base h2','Сезонный мир'],
      ['app-simulation-mode h1','Режим симуляции'],['app-tutorial-steps li','Строительство сооружений'],
      ['app-world-map-base button','Случайная комната'],['.aside-block-header','Строительство']]){
      assert.equal(await page.locator(q).first().textContent(),s);
    }
    assert.equal(await page.locator('section.room button').first().getAttribute('uib-tooltip'),'Строить');
    await page.evaluate(()=>document.querySelector('app-world-map-base').insertAdjacentHTML('beforeend','<label>Energy harvested</label>'));
    assert.equal(await page.locator('app-world-map-base > label').textContent(),'Добыто энергии');
    await select('en');
    assert.equal(await page.evaluate(()=>lessonNodes.every(e=>e.node.data===e.original)),true);
    assert.equal(await page.locator('.construction-available').first().textContent(),'Available: 8');
    assert.equal(await page.locator('app-world-map-base > label').textContent(),'Energy harvested');
    assert.equal(await page.locator('section.room button').first().getAttribute('uib-tooltip'),'Construct');
    assert.deepEqual(errors,[]);
    console.log('Screens PASS');
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
