const paths = {
  chart: 'M3 3v18h18M8 16v-4m5 4V6m5 10V9',
  home: 'M3 10l9-7 9 7v10H3zM10 20v-7h4v7',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  cards: 'M3 8h15v12H3zM6 5h15v12M7 12h7M7 16h4',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
  plus: 'M12 4v16M4 12h16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  sidebar: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M9 3v18',
  close: 'M6 6l12 12M6 18L18 6',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  repeat: 'M4 10a8 8 0 0 1 14-3l2 2m0-5v5h-5M20 14a8 8 0 0 1-14 3l-2-2m0 5v-5h5',
  book: 'M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2zM5 19q0-2 2-2h12M9 3v14',
  read: 'M2 4q6-1 10 2 4-3 10-2v15q-6-1-10 2-4-3-10-2zM12 6v15',
  library: 'M3 4v16M8 4v16M13 5v15M16 4l5 16',
  mark: 'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5z',
  video: 'M21.5 12A9.5 9.5 0 1 1 2.5 12a9.5 9.5 0 1 1 19 0M10 8.5l5 3.5-5 3.5z',
  tasks: 'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 14l2 2 4-5',
  attach: 'M20 11l-9 9A5.5 5.5 0 0 1 3 12l9-9a4 4 0 0 1 6 6l-9 9a2.2 2.2 0 0 1-3-3l9-9',
  check: 'M5 12l4 4L19 6',
  note: 'M12 4H4v16h16v-8M9 15l1-4 9-9 3 3-9 9zM16 5l3 3',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  settings: 'M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  open: 'M10 5H4v15h15v-6M14 3h7v7M21 3L10 14',
  audio: 'M3 17v-5a9 9 0 0 1 18 0v5M3 13h4v7H5q-2 0-2-2zM21 13h-4v7h2q2 0 2-2z',
  play: 'M6 3l14 9-14 9Z',
  volume: 'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12',
  full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'
};

function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
    fill="${name === 'play' ? 'currentColor' : 'none'}"><path d="${paths[name]}"/></svg>`;
}
