function start(keys, files) {
  const handle = Symbol.for('screeps-ru-language');
  if (window[handle]) return;
  const catalog = createCatalog(keys, files, () => console.warn('Skipped invalid language pack'));
  const storage = 'screeps-ru-language.locale';
  let code = 'en';
  try {
    const saved = localStorage.getItem(storage);
    if (catalog.languages.has(saved)) code = saved;
  } catch {}
  const translate = (id,source=keys[id].source,count) => catalog.text(code,id,source,count);
  const menu = createMenu(catalog, next => {
    code = next;
    try { localStorage.setItem(storage,code); } catch {}
    menu.render(code,translate('menu.language'));
    adapters.refresh();
    screens.refresh();
  });
  menu.render(code,translate('menu.language'));
  const adapters = attachAdapters(keys,translate,menu.box);
  const screens = attachScreens(keys,translate);
  window[handle] = {stop() {
    code = 'en';
    menu.close();
    screens.close();
    adapters.close();
    try { localStorage.removeItem(storage); } catch {}
    delete window[handle];
  }};
}
