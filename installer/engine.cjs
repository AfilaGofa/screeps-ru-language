async function run(pack,archiveTools){
  'use strict';
  const fs=require('node:fs'),path=require('node:path');
  const {execFileSync}=require('node:child_process');
  const {sha,normalized,inspect,assemble}=archiveTools(pack.spec);
  const known=pack.spec.versions;
  const latest=known.find(v=>['js','css','ru'].every(k=>v[k]===normalized(pack[k])));
  const say=console.log;
  const error=message=>{throw Error(message)};
  const steam='Проверьте целостность файлов Screeps в Steam.';
  const changed='Файлы изменились во время проверки. Закройте игру и повторите попытку.';
  let game=path.resolve(process.env.game);
  const isMissing=e=>e.code==='ENOENT';
  function stat(f){
    try{
      const s=fs.lstatSync(f);
      if(s.isSymbolicLink()) error('Вместо файла или папки обнаружена ссылка. Выберите обычную папку игры.');
      return s;
    }catch(e){if(!isMissing(e))throw e}
  }
  function file(f,max){
    const s=stat(f);
    if(!s)return null;
    if(!s.isFile() || s.size>max)error('Неизвестный формат файла. '+steam);
    return fs.readFileSync(f);
  }
  function closed(){
    let list;
    try{
      list=execFileSync(path.join(process.env.SystemRoot,'System32','tasklist.exe'),
        ['/FI','IMAGENAME eq nw.exe','/FO','CSV','/NH'],{encoding:'utf8'});
    }catch{error('Не удалось проверить запущенные программы. Проверьте доступ к списку процессов.')}
    if(/^"nw\.exe"/im.test(list))error('Закройте Screeps и другие приложения NW.js. Затем повторите попытку.');
  }
  function validate(){
    if(!latest)error('Установщик повреждён. Скачайте его заново.');
    if(!stat(game)?.isDirectory() || !stat(path.join(game,'nw.exe'))?.isFile() || !stat(path.join(game,'nw.dll'))?.isFile())
      error('Игра не найдена. Укажите её папку пунктом 3.');
    const manifest=file(path.resolve(game,'../../appmanifest_464350.acf'),1048576)?.toString()||'';
    const build=manifest.match(/"buildid"\s+"(\d+)"/i)?.[1];
    if(!/"appid"\s+"464350"/i.test(manifest) || build!==pack.spec.steamBuild)
      error('Сборка Steam не поддерживается. Проверьте папку игры или скачайте совместимый установщик.');
    if(stat(path.join(game,'package.nw.new')))error('Дождитесь окончания обновления Steam.');
  }
  function state(){
    validate();
    const pkg=path.join(game,'package.nw'), langs=path.join(game,'languages');
    const ru=path.join(langs,'ru.json'), work=path.join(game,'.screeps-ru-pending');
    if(stat(work))error('Найдена незавершённая операция в .screeps-ru-pending. Перенесите эту папку в безопасное место вне игры и проверьте целостность файлов в Steam.');
    const data=file(pkg,36000000);
    if(!data)error('Не найден package.nw. '+steam);
    let source;
    try{source=inspect(data)}catch{error('Повреждённый или неизвестный пакет. '+steam)}
    const folder=stat(langs);
    if(folder && !folder.isDirectory())error('Проверьте папку languages.');
    const dict=file(ru,262144);
    if(dict && !known.some(v=>v.ru===normalized(dict)))error('Файл languages/ru.json изменён вручную. Сохраните его отдельно и уберите из папки игры.');
    const current=source.version===latest && !!dict && normalized(dict)===latest.ru;
    return {pkg,langs,ru,work,data,source,dict,current};
  }
  const digest=b=>b===null ? null : sha(b);
  function confirm(f,b){
    if(digest(file(f,36000000))!==digest(b))error(changed);
  }
  function save(f,bytes){
    fs.writeFileSync(f,bytes,{flag:'wx',flush:true});
    confirm(f,bytes);
  }
  function reason(e){
    if(['EPERM','EACCES','EBUSY','EROFS'].includes(e.code))return 'Нет доступа к файлу или он занят. Закройте игру и проверьте права на папку.';
    if(e.code==='ENOSPC')return 'Недостаточно места. Освободите место на диске игры.';
    if(e.code || !/[а-яё]/i.test(e.message))return 'Ошибка работы с файлами. Проверьте свободное место и права на папку.';
    return e.message;
  }
  function apply(remove){
    closed();
    const s=state();
    if(remove && !s.source.version)return 'Русификатор не подключён. Изменения не нужны.';
    if(!remove && s.current)return 'Актуальная версия русификатора уже установлена.';
    const next=assemble(s.source,remove?null:pack);
    if(inspect(next).version!==(remove?null:latest))error('Не удалось проверить новый пакет. Скачайте установщик заново.');
    const files=[];
    if(!remove && (!s.dict || normalized(s.dict)!==latest.ru))
      files.push({path:s.ru,old:s.dict,next:Buffer.from(pack.ru)});
    files.push({path:s.pkg,old:s.data,next});
    const space=fs.statfsSync(game);
    if(space.bavail*space.bsize<files.reduce((n,f)=>n+f.next.length+(f.old?.length||0),1048576))
      error('На диске игры недостаточно места. Освободите не менее 60 МБ.');
    const done=[], temporary=[];
    let created=false, recovery=false, cleanup=false;
    fs.mkdirSync(s.work);
    try{
      for(const f of files){
        f.temp=path.join(s.work,path.basename(f.path)+'.new');
        f.back=path.join(s.work,path.basename(f.path)+'.old');
        temporary.push(f.temp);
        save(f.temp,f.next);
        if(f.old){temporary.push(f.back);save(f.back,f.old)}
      }
      closed();validate();
      stat(s.langs);
      confirm(s.pkg,s.data);confirm(s.ru,s.dict);
      if(!remove && !stat(s.langs)){fs.mkdirSync(s.langs);created=true}
      for(const f of files){
        stat(s.langs);
        confirm(f.path,f.old);
        confirm(f.temp,f.next);
        if(f.old)fs.renameSync(f.temp,f.path);
        else fs.linkSync(f.temp,f.path); // refuse to replace a newly arrived dictionary
        done.unshift(f);
        confirm(f.path,f.next);
      }
      confirm(s.ru,remove?s.dict:files.length===2?files[0].next:s.dict);
      if(inspect(fs.readFileSync(s.pkg)).version!==(remove?null:latest))error(changed);
    }catch(e){
      for(const f of done){
        try{
          stat(s.langs);
          confirm(f.path,f.next);
          if(f.old){confirm(f.back,f.old);fs.renameSync(f.back,f.path)}
          else fs.unlinkSync(f.path);
          confirm(f.path,f.old);
        }catch{recovery=true}
      }
      if(recovery){
        const err=Error('Откат не завершён. Файлы могли измениться. Сохраните .screeps-ru-pending. '+steam);
        err.partial=true; throw err;
      }
      if(created){try{fs.rmdirSync(s.langs)}catch{}}
      throw e;
    }finally{
      if(!recovery){
        for(const f of temporary)try{fs.unlinkSync(f)}catch(e){if(!isMissing(e))cleanup=true}
        try{fs.rmdirSync(s.work)}catch{cleanup=true}
        if(cleanup)say('Не удалось удалить временные файлы .screeps-ru-pending. Проверьте права на папку.');
      }
    }
    if(remove)return 'Русификатор отключён. Словари сохранены. Для точного восстановления архива проверьте файлы в Steam.';
    return s.source.version?'Русификатор успешно обновлён. Запустите Screeps через Steam.':
      'Русификатор успешно установлен. Запустите Screeps через Steam.';
  }
  const rl=require('node:readline').createInterface({input:process.stdin,output:process.stdout,crlfDelay:Infinity});
  const input=rl[Symbol.asyncIterator]();
  async function ask(prompt){
    process.stdout.write(prompt);
    const line=await input.next();
    return line.done?'':line.value.trim();
  }
  function status(){
    say('\nПапка игры: '+game);
    try{
      const s=state();
      say('Сборка Steam '+pack.spec.steamBuild+' поддерживается.');
      say('Русификатор: '+(s.current?'актуальная версия':s.source.version?'доступно обновление':'не подключён'));
    }catch(e){say(reason(e))}
  }
  const cancel='Установка отменена. Изменения не внесены.';
  try{
    say('\nScreeps — Russian Language\nVoid v0.1.0');
    status();
    for(;;){
      say('\n[1] Установить или обновить\n[2] Проверить совместимость\n[3] Указать папку игры\n[4] Отключить русификатор\n[0] Выход\n');
      const action=await ask('Выберите действие: ');
      say('');
      if(!action || action==='0'){say('Выход.');break}
      if(action==='2'){status();continue}
      if(action==='3'){
        const folder=(await ask('Папка Screeps (Enter для отмены): ')).replace(/^"|"$/g,'');
        if(!folder){say(cancel);continue}
        game=path.resolve(folder);status();continue;
      }
      if(action!=='1' && action!=='4'){say('Выберите номер из списка.');continue}
      if(action==='4' && await ask('Отключить перевод? 1 — да, Enter — отмена: ')!=='1'){say(cancel);continue}
      try{
        say('Проверяем файлы игры…');
        say('\n'+apply(action==='4'));
      }catch(e){
        say('\n'+reason(e));
        if(!e.partial)say('Установка не завершена. Изменения отменены.');
      }
    }
  }finally{rl.close()}
}
module.exports=run;
