const i = (d: string) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icons = {
  sound: i('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  muted: i('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
  host: i('<path d="M5 4v7m0 4v5M12 4v3m0 4v9M19 4v9m0 4v3"/><circle cx="5" cy="13" r="2"/><circle cx="12" cy="9" r="2"/><circle cx="19" cy="15" r="2"/>'),
  react: i('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c1.8 2.6 5.2 2.6 7 0M9 9.5v.1M15 9.5v.1"/>'),
  dance: i('<circle cx="13" cy="4.5" r="2"/><path d="m5 8 5 1.5 5-1 3.5-3.5M10 9.500l.8 5L7 20.500M10.800 14.500l4.700 1.500.5 4.500"/>'),
  jump: i('<path d="m6 11 6-6 6 6M12 5v10M6 20h12"/>'),
  up: i('<path d="m6 14 6-6 6 6"/>'),
  down: i('<path d="m6 10 6 6 6-6"/>'),
  close: i('<path d="m6 6 12 12M18 6 6 18"/>'),
  play: i('<path d="M8 5.500v13l10.500-6.500z"/>'),
  pause: i('<path d="M8.500 5.500v13M15.500 5.500v13"/>'),
  camera: i('<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.200"/>'),
};
