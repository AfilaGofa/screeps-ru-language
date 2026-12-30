const menuKeys = ['menu.overview','menu.world','menu.documentation','menu.training',
  'menu.messages','menu.changeServer','menu.news'];
const slots = [
  ['app-menu', '.menu__item > .--column > div', menuKeys],
  ['.simulation', '.aside-block-header', ['simulation.title']],
  ['.simulation', '[ng-href*="top.sim"],[href*="#!/sim"]', ['simulation.leave']]
];

function attachAdapters(keys, translate, selector) {
  const sources = new WeakMap();
  const roots = new Map();
  function render(root) {
    let anchor;
    for (const [region, query, ids] of slots) {
      if (!root.matches(region)) continue;
      for (const element of root.querySelectorAll(query)) {
        if (element.closest('code,pre,textarea,[contenteditable],.ace_editor,.ru-selector')) continue;
        for (const node of element.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE) continue;
          const previous = sources.get(node);
          const source = previous && previous.output === node.data ? previous.source : node.data;
          const id = ids.find(key => keys[key].source === source.trim());
          if (!id) continue;
          if (id === 'menu.changeServer') anchor = element.closest('.menu__item');
          const output = source.replace(source.trim(), () => translate(id));
          sources.set(node,{source,output});
          if (node.data !== output) node.data = output;
        }
      }
    }
    if (root.matches('app-menu')) {
      if (anchor && anchor.nextSibling !== selector) anchor.after(selector);
      if (!anchor && root.contains(selector)) selector.remove();
    }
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
