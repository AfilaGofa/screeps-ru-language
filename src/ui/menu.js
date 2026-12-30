screepsRu.createMenu = change => {
  const box = document.createElement('div');
  box.className = 'ru-selector';
  box.innerHTML = '<button class="menu__item" aria-expanded="false">Language</button>' +
    '<div hidden><button lang="en">English</button><button lang="ru">Русский</button></div>';
  const [toggle, choices] = box.children;
  function open(value) {
    toggle.setAttribute('aria-expanded', String(value));
    choices.hidden = !value;
  }
  toggle.onclick = () => open(choices.hidden);
  box.onkeydown = e => {
    if (e.key === 'Escape') { open(false); toggle.focus(); }
  };
  for (const button of choices.children) button.onclick = () => {
    change(button.lang);
    open(false);
    toggle.focus();
  };
  return {
    box,
    render(lang) {
      toggle.textContent = lang === 'ru' ? screepsRu.labels['menu.Language'] : 'Language';
      for (const b of choices.children) b.setAttribute('aria-pressed', b.lang === lang);
    }
  };
};
