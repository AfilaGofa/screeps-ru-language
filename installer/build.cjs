// Read the release files beside Install.bat using the game runtime.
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
  try{
    const pack=assets();
    const run=require('./engine.cjs'), archive=require('./archive.cjs');
    run(pack,archive).catch(()=>{
      console.error('Ошибка установки. Проверьте файлы игры и права на папку.');
      process.exitCode=1;
    });
  }catch{
    console.error('Файлы установщика отсутствуют или повреждены. Полностью распакуйте ZIP в новую папку и запустите Install.bat.');
    process.exitCode=1;
  }
}
