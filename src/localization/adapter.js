// Only plain text in known UI slots. Never walk player content.
screepsRu.slots = {
  menu: 'app-menu .menu__item > .--column > div',
  room: '.simulation [data-heading], .simulation [ng-href*="top.sim"], ' +
    '.cursor [data-heading], .construct [data-heading], [data-demo-room] [data-label]'
};
