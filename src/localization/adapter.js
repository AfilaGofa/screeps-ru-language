const menuKeys = ['menu.overview','menu.world','menu.documentation','menu.training',
  'menu.messages','menu.changeServer','menu.news','menu.inventory','menu.market',
  'menu.report','menu.ptr','menu.chronicle','menu.seasonChronicle',
  'menu.switchSeason','menu.switchPersistent','menu.season','menu.persistent','menu.switch'];
const slots = [
  ['app-menu', '.menu__item, .__template', menuKeys],
  ['app-menu', '.__badge', ['menu.sale','menu.new']],
  ['app-menu', 'footer a', ['menu.terms','menu.privacy']],
  ['.simulation', '.aside-block-header', ['simulation.title']],
  ['.simulation', '[ng-href*="top.sim"],[href*="#!/sim"]', ['simulation.leave']]
];

function attachAdapters(keys, translate, selector) {
  const sources = new WeakMap();
  const roots = new Map();
  function render(root) {
    let anchor;
    const wrapped = new Set();
    for (const [region, query, ids] of slots) {
      if (!root.matches(region)) continue;
      for (const element of root.querySelectorAll(query)) {
        if (element.closest('.ru-selector')) continue;
        const walker = document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const parent = node.parentElement;
          if (parent.closest('code,pre,textarea,[contenteditable],.ace_editor,svg,script,style,.__attention,.ru-selector')) continue;
          if (ids === menuKeys && parent.closest('footer,.__badge')) continue;
          const previous = sources.get(node);
          const source = previous && previous.output === node.data ? previous.source : node.data;
          const worldPrefix = ids === menuKeys && source.trim().match(/^(Persistent world|Season world)(?=:)/i);
          const text = worldPrefix ? worldPrefix[1] : source.trim().replace(/:$/, '').trimEnd();
          const normalized = text.replace(/\s+/g,' ').toLowerCase();
          const id = ids.find(key => keys[key].source.toLowerCase() === normalized);
          if (!id) continue;
          if (id === 'menu.changeServer') anchor = element.closest('.menu__item');
          const output = source.replace(text, () => translate(id,text));
          sources.set(node,{source,output});
          if (node.data !== output) node.data = output;
          if (output !== source && region === 'app-menu') {
            const container = element.closest('footer') || element.closest('.menu__item');
            if (container) wrapped.add(container);
          }
        }
      }
    }
    if (!root.matches('app-menu')) return;
    for (const el of root.querySelectorAll('.srl-wrap')) {
      if (!wrapped.has(el)) el.classList.remove('srl-wrap');
    }
    for (const el of wrapped) el.classList.add('srl-wrap');
    for (const nav of root.querySelectorAll('nav[aria-label]')) {
      const current = nav.getAttribute('aria-label');
      const prev = sources.get(nav);
      if (current !== keys['menu.navigation'].source && current !== prev?.output) continue;
      const output = translate('menu.navigation');
      sources.set(nav,{output});
      if (output !== current) nav.setAttribute('aria-label',output);
    }
    const row = anchor?.closest('li') || anchor;
    if (row && row.nextSibling !== selector) row.after(selector);
    if (!row && root.contains(selector)) selector.remove();
  }
  function discover() {
    for (const [root, watcher] of roots) {
      if (!root.isConnected) { watcher.disconnect(); roots.delete(root); }
    }
    for (const root of document.querySelectorAll('app-menu,.simulation')) {
      if (roots.has(root)) continue;
      const watcher = new MutationObserver(() => render(root));
      roots.set(root,watcher);
      render(root);
      watcher.observe(root,{childList:true,subtree:true,characterData:true});
    }
  }
  discover();
  // Only look for mounted/unmounted panels outside our two observed regions.
  const scan = setInterval(discover, 1000);
  return {
    refresh() { roots.forEach((_,root) => render(root)); },
    close() {
      clearInterval(scan);
      roots.forEach(watcher => watcher.disconnect());
      this.refresh();
      selector.remove();
      roots.clear();
    }
  };
}
