function createMenu(catalog, change) {
  const box = document.createElement('li');
  box.className = 'ru-selector';
  const choices = document.createElement('div');
  const actions = new Map();
  function button(parent, caption, click) {
    const b = document.createElement('button');
    b.className = 'menu__item';
    b.type = 'button';
    b.textContent = caption;
    actions.set(b,click);
    parent.append(b);
    return b;
  }
  function open(value) {
    toggle.setAttribute('aria-expanded',String(value));
    choices.hidden = !value;
  }
  const toggle = button(box,'Language',() => open(choices.hidden));
  // MenuComponent schedules hide() at document capture, before button handlers.
  // Act at window capture for these exact buttons only (also keyboard clicks).
  function activate(event) {
    const action = actions.get(event.target);
    if (!action) return;
    event.stopPropagation();
    action();
  }
  window.addEventListener('click',activate,true);
  box.append(choices);
  open(false);
  box.onkeydown = event => {
    if (event.key === 'Escape') { open(false); toggle.focus(); }
  };
  for (const [code, pack] of catalog.languages) {
    button(choices,pack.name,() => {
      change(code);
      open(false);
      toggle.focus();
    }).lang = code;
  }
  return {
    box,
    close() { window.removeEventListener('click',activate,true); },
    render(code, caption) {
      toggle.textContent = caption;
      for (const b of choices.children) b.setAttribute('aria-pressed',String(b.lang === code));
    }
  };
}
