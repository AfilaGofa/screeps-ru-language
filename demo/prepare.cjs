const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const modules = require('../src/modules.json').map(file=>fs.readFileSync('src/'+file,'utf8'));
const context = {TextDecoder};
vm.runInNewContext(modules[0],context);
const keys = require('../docs/translation-keys.json');
const files = context.discoverLanguages(fs,path,'languages');
const catalog = context.createCatalog(keys,files,()=>console.warn('Skipped invalid pack'));
const packs = files.filter(([name])=>catalog.languages.has(name.slice(0,-5))).map(([name,read])=>[name,read()]);
fs.mkdirSync('.work',{recursive:true});
fs.writeFileSync('.work/demo.js',[
  '(()=>{',...modules,
  'start('+JSON.stringify(keys)+','+JSON.stringify(packs)+'.map(([name,text])=>[name,()=>text]));',
  '})();'
].join('\n'));
