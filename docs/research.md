# Клиент 464350

Исследование чтением. SteamPath, steamapps/libraryfolders.vdf и appmanifest_464350.acf определяют каталог установки. Build 27660370, nw.dll 0.103.1, package.nw в формате ZIP, packageVersion 254. Одна версия манифеста недостаточна. В nw_index.html предусмотрено самостоятельное обновление через временный пакет .new.

package.json → nw_index.html → index.html#!/nw-menu. В конце index.html после build.min.js идут runtime, polyfills и app2/main.js. Предложенная точка загрузки отдельного модуля — перед закрытием body после main.js. В nw_index.html используются Node fs и каталог process.execPath. Доступность Node в основном документе нужно проверить отдельно.

| Область | Источник внутри пакета | Наблюдение |
|---|---|---|
| Меню | app2/main.js | Angular 8.2.14, app-menu, MenuComponent, item.label. Change server зависит от isNw, маршрут /nw-menu перед News |
| Инвентарь | components/top/top.html и app2/5.js | Несколько представлений. Не считать обычным пунктом нового меню |
| Симуляция | components/game/room/room.html и build.min.js | AngularJS 1.5.11, appAsideBlock, шаблон room-aside-block-template, AsideBlock.heading рядом с иконкой. History отличается от Simulation Room. Выход ведёт к top.sim |
| Строительство | components/game/room/room.html | Заголовок и tooltip требуют разных ключей |
| Объекты | components/game/room/properties/storage.html | Подписи отделены от данных владельца |
| Сообщения | components/profile/messages/respondent/respondent.html | Данные сервера, исключить из перевода |

Проверенной штатной точки загрузки словарей не обнаружено. Статический анализ не подтверждает работу в игре. До отдельного согласования и проверки допустимости клиент только читается. См. [условия Screeps](https://docs.screeps.com/tos.html) и [условия Steam](https://store.steampowered.com/subscriber_agreement/).
