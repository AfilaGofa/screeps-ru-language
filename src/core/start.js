(() => {
  const api = window.screepsRu;
  const key = 'screeps-ru-language.locale';
  api.start = () => {
    if (api.stop) return;
    let lang = 'en';
    try { if (localStorage.getItem(key) === 'ru') lang = 'ru'; } catch {}
    const originals = new WeakMap();
    const menu = api.createMenu(next => {
      lang = next;
      try { localStorage.setItem(key, lang); } catch {}
      render();
    });
    function render(removing = false) {
      observer.disconnect();
      let anchor;
      for (const [scope, selector] of Object.entries(api.slots)) {
        for (const el of document.querySelectorAll(selector)) {
          if (el.childNodes.length !== 1 || el.firstChild.nodeType !== 3 ||
              el.closest('pre,code,[contenteditable],.ace_editor,.ru-selector')) continue;
          const node = el.firstChild;
          const old = originals.get(node);
          const source = old && node.data === old.output ? old.source : node.data;
          const label = source.trim();
          if (scope === 'menu' && label === 'Change server') anchor = el.closest('.menu__item');
          const translation = api.labels[scope + '.' + label];
          const output = lang === 'ru' && translation ? source.replace(label, translation) : source;
          originals.set(node, {source, output});
          if (node.data !== output) node.data = output;
        }
      }
      if (removing) return;
      if (!anchor) menu.box.remove();
      else if (anchor.nextSibling !== menu.box) anchor.after(menu.box);
      menu.render(lang);
      observer.observe(document.body, {subtree:true, childList:true, characterData:true});
    }
    const observer = new MutationObserver(() => render());
    api.stop = () => {
      lang = 'en';
      render(true);
      menu.box.remove();
      try { localStorage.removeItem(key); } catch {}
      delete api.stop;
    };
    render();
  };
  api.start();
})();
