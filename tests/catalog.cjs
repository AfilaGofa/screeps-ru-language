const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const keys = require('../docs/translation-keys.json');
assert.equal(new Set(Object.keys(keys).map(key=>key.toLowerCase())).size,Object.keys(keys).length);
const template = require('../docs/language-template.json');
const context = {TextDecoder};
vm.runInNewContext(fs.readFileSync('src/core/catalog.js','utf8'),context);
const {createCatalog, discoverLanguages} = context;
const files = discoverLanguages(fs,path,'languages');
const errors = [];
const catalog = createCatalog(keys,files,(file,e)=>errors.push([file,e.message]));
assert.deepEqual(errors,[]);
assert.deepEqual(Object.keys(template.translations).sort(),Object.keys(keys).sort());
assert.deepEqual(Object.keys(catalog.languages.get('ru').translations).sort(),Object.keys(keys).sort());
for(const [id,key] of Object.entries(keys)) assert.equal(template.translations[id],key.source);
assert.equal(catalog.text('ru','menu.world','World'),'Мир');
const sample = {meta:{code:'xx',name:'Test'},translations:{'menu.world':'<b>Test</b>'}};
for(const bad of ['{', 'null', {...sample,translations:{bogus:'x'}},
  {...sample,translations:{'menu.world':'%s'}}, {...sample,translations:[]},
  {...sample,translations:{'menu.world':42}}, {...sample,meta:{code:'en',name:'Test'}}]){
  const result = createCatalog(keys,[['xx.json',()=>typeof bad==='string'?bad:JSON.stringify(bad)]]);
  assert.equal(result.languages.size,1);
}
const other = createCatalog(keys,[['xx.json',()=>'\uFEFF'+JSON.stringify(sample)]]);
assert.equal(other.text('xx','menu.world','World'),'<b>Test</b>');
assert.equal(other.text('xx','menu.messages','Messages'),'Messages');
assert.equal(other.text('en','menu.world','World'),'World');
const modules = require('../src/modules.json').map(f=>fs.readFileSync('src/'+f,'utf8')).join('\n');
const used = new Set([...modules.matchAll(/'(menu\.\w+|simulation\.\w+)'/g)].map(m=>m[1]));
const screens = {};
vm.runInNewContext(modules+'; this.groups=screenScopes',screens);
const identifiers=new Set();
for(const [id,entry] of Object.entries(keys)){
  if(used.has(id)) continue;
  const group=id.split('.')[0];
  assert.ok(screens.groups[group],id);
  const token=group+':'+(entry.match||screens.signature(entry.source));
  assert.ok(!identifiers.has(token),id);
  identifiers.add(token);
}
for(const id of used) assert.ok(keys[id],id);
const fake = {
  readdirSync:()=>['xx.json','de.json','fr.json','bad.js'].map(name=>({name,isFile:()=>true})),
  statSync:()=>({size:100}),
  readFileSync:file=>file.endsWith('xx.json') ? Buffer.from(JSON.stringify(sample)) :
    file.endsWith('de.json') ? Buffer.from([255]) : Buffer.from('{')
};
let found;
vm.runInNewContext(fs.readFileSync('src/bootstrap.js','utf8')+';boot(keys)',{
  keys, require:id=>id==='fs'?fake:path, process:{execPath:'nw.exe'},
  discoverLanguages, start:(k,packs)=>{found=createCatalog(k,packs)}
});
assert.deepEqual([...found.languages.keys()],['en','xx']);
// Repeat startup against a real temporary external directory without rebuilding.
const base = path.resolve('.work');
fs.mkdirSync(base,{recursive:true});
const root = fs.mkdtempSync(path.join(base,'packs-'));
const dir = path.join(root,'languages');
const boot = () => vm.runInNewContext(fs.readFileSync('src/bootstrap.js','utf8')+';boot(keys)',{
  keys, require, process:{execPath:path.join(root,'nw.exe')}, discoverLanguages,
  start:(k,packs)=>{found=createCatalog(k,packs)}
});
try {
  fs.mkdirSync(dir);
  boot();
  assert.deepEqual([...found.languages.keys()],['en']);
  fs.writeFileSync(path.join(dir,'xx.json'),JSON.stringify(sample));
  fs.writeFileSync(path.join(dir,'zz.json'),Buffer.from([0xff]));
  boot();
  assert.deepEqual([...found.languages.keys()],['en','xx']);
} finally {
  if(path.dirname(fs.realpathSync(root))===fs.realpathSync(base)) fs.rmSync(root,{recursive:true});
}
console.log('Catalog PASS', catalog.languages.size, 'languages including English');
