/* Pictogrammes SVG partagés par l'espace élève (injectés une fois dans la page) */
const P = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  route: '<path d="M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h4M18 9v6a4 4 0 0 1-4 4h-4"/>',
  play: '<path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 8.5v7l5.5-3.5z"/>',
  video: '<path d="M3 6h13v12H3zM16 10l5-3v10l-5-3"/>',
  target: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01"/>',
  headphones: '<path d="M3 14v-2a9 9 0 0 1 18 0v2M3 14h4v6H3zM17 14h4v6h-4z"/>',
  book: '<path d="M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2zM22 5h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z"/>',
  pen: '<path d="M4 20h4L20 8l-4-4L4 16zM14 6l4 4"/>',
  mic: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>',
  clock: '<path d="M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 8v4l3 2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  users: '<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  gift: '<path d="M3 9h18v4H3zM5 13h14v8H5zM12 9v12M12 9S10 4 7.5 5.5 9 9 12 9zM12 9s2-5 4.5-3.5S15 9 12 9z"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>'
};
export function injectIcons() {
  if (document.getElementById('app-icons')) return;
  const sym = Object.entries(P).map(([k, d]) => `<symbol id="ic-${k}" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</g></symbol>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `<svg id="app-icons" width="0" height="0" style="position:absolute" aria-hidden="true">${sym}</svg>`);
}
export const icon = (name) => `<svg aria-hidden="true"><use href="#ic-${name}"/></svg>`;
