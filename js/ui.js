'use strict';
const paths = {
  home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 4h2m4 0h2m-8 4h2"/>',
  book: '<path d="M12 7C9 4 5 4 3 5v15c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 2v14"/>',
  library:
    '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="9" y="4" width="5" height="16" rx="1"/><path d="m15 5 4-1 4 15-4 1z"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 13-2l2 6M4 12l2 6a8 8 0 0 0 13-2"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m4-1v5l4 2"/>',
  sprout: '<path d="M12 22V12M12 15C4 15 3 9 3 5c6 0 9 3 9 10Zm0-3c0-7 4-10 9-10 0 6-3 10-9 10Z"/>',
  class: '<path d="m2 9 10-5 10 5-10 5zM6 11v6c4 3 8 3 12 0v-6m4-2v7"/>',
  health:
    '<path d="M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-4 4 0 9 8 15 8-6 12-11 8-15Z"/><path d="M3 12h5l2-4 3 8 2-4h6"/>',
  wallet:
    '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8h15m3 3h-6a3 3 0 0 0 0 6h6m-6-3h.01"/>',
  folder:
    '<path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3z"/><path d="M12 17c-6-4-2-7 0-4 2-3 6 0 0 4Z"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="m10 2 4 0 1 3 3 1 3 3-2 3 2 3-3 3-3 1-1 3h-4l-1-3-3-1-3-3 2-3-2-3 3-3 3-1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  math: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8m-8 5h2m4 0h2m-8 4h2m4 0h2"/>',
  art: '<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4 2 2 0 0 1 0-4h3a4 4 0 0 0 4-4c0-3-4-6-9-6Z"/><path d="M7 9h.01M11 6h.01M16 7h.01M6 14h.01"/>',
};
const viewIcons = {
  Family: 'home',
  Calendar: 'calendar',
  Overview: 'book',
  Books: 'library',
  Skills: 'target',
  Revision: 'refresh',
  History: 'history',
  Milestones: 'sprout',
  Classes: 'class',
  Health: 'health',
  Payments: 'wallet',
  Records: 'folder',
  Settings: 'settings',
  Modules: 'grid',
};
function svgIcon(n) {
  return `<svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[n] || paths.book}</svg>`;
}
const descriptions = {
  Overview: 'Books & daily lessons',
  Milestones: 'Growing & developing',
  Classes: 'Schedule & attendance',
  Calendar: 'All upcoming events',
  Health: 'Medical & growth',
  Payments: 'Fees & receipts',
  Records: 'Memories & essentials',
  Books: 'Reusable book collection',
  Skills: 'Understanding & revision',
};
function applyTheme(c) {
  let t = c?.theme || 'Automatic';
  if (t === 'Automatic') t = c?.gender === 'Girl' ? 'Coral pink' : 'Baby blue';
  document.documentElement.dataset.theme =
    { 'Coral pink': 'coral', Lavender: 'lavender', 'Mint green': 'mint', Peach: 'peach' }[t] ||
    'blue';
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(
    document.documentElement,
  )
    .getPropertyValue('--primary')
    .trim();
}
function quickMenu() {
  let d = document.getElementById('quickModal');
  d.showModal();
}
