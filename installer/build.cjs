// Build with Node 24 from the repository. No downloads or npm dependencies.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function read(name) {
  return fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
}
function assets(){
  const files=JSON.parse(read('src/modules.json'));
  const scripts=files.map(f=>read('src/'+f)).join('\n');
  const js="(()=>{ 'use strict';\n"+scripts+"\nboot("+read('docs/translation-keys.json')+");})();";
  return {spec:JSON.parse(read('installer/compatibility.json')),js,css:read('src/ui/menu.css'),ru:read('languages/ru.json')};
}
module.exports={assets};
if(require.main===module){
  const payload=assets();
  const archive=require('./archive.cjs'), run=require('./engine.cjs');
  const {normalized}=archive(payload.spec);
  if(!payload.spec.versions.some(v=>['js','css','ru'].every(k=>v[k]===normalized(payload[k]))))
    throw Error('Review compatibility hashes for this language build');
  const header=read('Install.bat').split("require('./installer/engine.cjs')")[0];
  const lines=s=>JSON.stringify(s.split('\n'),null,2)+".join('\\n')";
  const out=[header,archive.toString(),run.toString(),
    '// UTF-8 resources. The launcher writes these as data, not installer commands.',
    'run({spec:'+JSON.stringify(payload.spec,null,2)+',',
    'js:'+lines(payload.js)+',','css:'+lines(payload.css)+',','ru:'+lines(payload.ru)+'},archiveTools);',
    '/* Apache License 2.0 for the localization project\n'+read('LICENSE')+'\n*/\n'].join('\n');
  fs.mkdirSync(path.join(root,'dist'),{recursive:true});
  fs.writeFileSync(path.join(root,'dist','Install.bat'),out.replace(/\r?\n/g,'\r\n'));
}
