const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const keys = require('../docs/translation-keys.json');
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
console.log('Catalog PASS', catalog.languages.size, 'languages including English');
