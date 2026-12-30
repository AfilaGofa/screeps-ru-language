function createMenu(catalog, change) {
  const box = document.createElement('div');
  box.className = 'ru-selector';
  const choices = document.createElement('div');
  function button(parent, caption, click) {
    const b = document.createElement('button');
    b.className = 'menu__item';
    b.type = 'button';
    b.textContent = caption;
    b.onclick = click;
    parent.append(b);
    return b;
  }
  function open(value) {
    toggle.setAttribute('aria-expanded',String(value));
    choices.hidden = !value;
  }
  const toggle = button(box,'Language',() => open(choices.hidden));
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
    render(code, caption) {
      toggle.textContent = caption;
      for (const b of choices.children) b.setAttribute('aria-pressed',String(b.lang === code));
    }
  };
}
