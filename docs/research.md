# Исследование Steam-клиента

В реестре SteamPath и InstallLocation для Steam App 464350 согласуются с libraryfolders.vdf. В D:\Steam\steamapps\appmanifest_464350.acf указан build 27660370. Каталог D:\Steam\steamapps\common\Screeps исследован только чтением. Повторять проверку после обновлений.

- nw.exe, nw.dll версии 0.103.1, ZIP package.nw с packageVersion 254. Поле main в package.json указывает на nw_index.html, переход ведёт к index.html#!/nw-menu. Загружаются build.min.js и app2/runtime, polyfills, main.
- vendor/angular/angular.js содержит версию 1.5.11. В app2/main.js Angular Core 8.2.14. В app-menu пункт Change server обусловлен isNw, маршрут /nw-menu. Далее группа News и социальных ссылок. Ссылки содержат .menu__item, вложенную колонку и привязку item.label.
- components/game/room/room.html использует ng:if, ng:show и динамические heading для блоков simulation, cursor, construct. History и Simulation Room различаются. Выход связан с top.sim. Итоговый DOM заголовков в запущенной игре ещё не проверен.
- В коде встречаются LocalStorage и localStorage.setItem. Ключ стенда независим. Подписи меню и комнаты заданы по-английски. Общего каталога перевода интерфейса и документированной точки подключения расширений Steam-клиента не найдено. Наличие locales у среды исполнения не доказывает поддержку перевода игры.

## Каналы распространения

[Мастерская](https://steamcommunity.com/app/464350/workshop/) обозначена Screeps Server Mods & Bots. [Анонс разработчиков](https://blog.screeps.com/2016/11/Steam-Workshop-is-available-/) описывает публикацию пакета сначала в npm, затем в Workshop. Подписками управляют через Steam и лаунчер сервера, моды загружаются на стороне частного сервера. См. [репозиторий сервера](https://github.com/screeps/screeps). Фактическая установка пакета не проводилась. Требование npm относится к описанной схеме, стенду npm не нужен для запуска.

[Документация](https://docs.screeps.com/) и [сторонние инструменты](https://docs.screeps.com/third-party.html) описывают браузерные расширения, в том числе ScreepsSC и пользовательские скрипты. Подтверждённого аналога русификатора для этого Steam-билда не найдено. Прямой просмотр [организации GitHub](https://github.com/screeps/) через веб-инструмент был недоступен. Поиск не исчерпывающий.

[Условия Screeps](https://docs.screeps.com/tos.html) запрещают нарушать нормальную работу игры. [Соглашение Steam](https://store.steampowered.com/subscriber_agreement/) в разделах 2 и 4 ограничивает перевод, модификацию и вмешательство в интерфейс без соответствующего разрешения или применимого исключения. Публичный каталог модов сам по себе такого разрешения для клиента не подтверждает. Запросить у разработчиков разрешённый механизм загрузки и условия распространения. Согласие владельца ПК отдельно обязательно для изменений. GitHub Releases не снимает ограничений.
