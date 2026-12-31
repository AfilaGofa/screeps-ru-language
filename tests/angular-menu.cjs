const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');

module.exports = async function checkMenu(browser,file,shell) {
  const sources = JSON.parse(execFileSync(shell,['-NoProfile','-File','tests/angular-library.ps1','-Angular8'],
    {encoding:'utf8',maxBuffer:48*1024*1024}));
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{if(m.type()==='error')errors.push(m.text())});
  page.setDefaultTimeout(5000);
  await page.route('**/*', route=>route.fulfill({contentType:'text/html', body:'<!doctype html><app-menu></app-menu>'}));
  await page.goto('http://fixture.invalid/');
  await page.addScriptTag({content:sources.runtime});
  await page.addScriptTag({content:sources.polyfills});
  await page.evaluate(()=>{ window.runtimeChunks=window.webpackJsonp; window.webpackJsonp=[]; });
  // main registers factories in an array. Only start Angular libraries in
  // a fresh test application. No game entry point or account services run.
  await page.addScriptTag({content:sources.main});
  await page.evaluate(()=>{
    const tables = window.webpackJsonp;
    const main = tables.find(chunk=>chunk[0].includes('main'));
    const libraries = Object.fromEntries(Object.entries(main[1]).filter(([key])=>key.startsWith('./node_modules/')));
    libraries.test = (module,exports,load)=>{
      const ng = name=>load('./node_modules/@angular/'+name+'/fesm5/'+name+'.js');
      const core = ng('core');
      window.version = core.VERSION.full;
      class Menu {
        constructor(){ this.labels=['Market','Change server']; }
        close(){window.closes++}
      }
      core.Component({selector:'app-menu',host:{'(click)':'close()'},
        template:'<nav><ol><li *ngFor="let label of labels"><a class="menu__item"><div class="--column"><div>{{label}}</div></div></a></li></ol></nav>'
      })(Menu);
      class TestModule {}
      core.NgModule({imports:[ng('platform-browser').BrowserModule],declarations:[Menu],bootstrap:[Menu]})(TestModule);
      window.closes=0;
      document.addEventListener('click',()=>window.closes++,true);
      window.ready=ng('platform-browser-dynamic').platformBrowserDynamic().bootstrapModule(TestModule)
        .then(mod=>{window.ref=mod.injector.get(core.ApplicationRef).components[0]});
    };
    window.webpackJsonp=window.runtimeChunks;
    window.webpackJsonp.push([['test-only'],libraries,[['test','runtime']]]);
  });
  if (errors.length) throw Error(errors.join('\n'));
  await page.evaluate(()=>window.ready);
  assert.equal(await page.evaluate(()=>window.version),'8.2.14');
  const pack = require('../languages/ru.json');
  await page.evaluate(pack=>{
    window.process={execPath:'nw.exe'};
    window.require = name=> name==='path'?{dirname:()=>'.',join:(...a)=>a.join('/')} : {
      readdirSync:()=>[{name:'ru.json',isFile:()=>true}],statSync:()=>({size:100}),
      readFileSync:()=>new TextEncoder().encode(JSON.stringify(pack))
    };
  },pack);
  await page.addScriptTag({path:file});
  await page.locator('.ru-selector > button').click();
  await page.locator('[lang=ru]').click();
  assert.equal(await page.evaluate(()=>window.closes),0);
  await page.evaluate(()=>{
    ref.instance.labels=['Inventory','Change server'];
    ref.changeDetectorRef.detectChanges();
  });
  await page.getByText('Инвентарь',{exact:true}).waitFor();
  assert.equal(await page.locator('.ru-selector').count(),1);
  await page.getByText('Инвентарь',{exact:true}).click();
  assert.equal(await page.evaluate(()=>window.closes),2);
  assert.deepEqual(errors,[]);
  console.log('Angular 8.2.14 menu fixture PASS');
};
