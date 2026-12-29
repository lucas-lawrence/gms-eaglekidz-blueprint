/** The C and G of the church's Connect Group logo. */
const CONNECT_GROUP_LETTERS_ = 'M2.25 11.6L3.88 11.61C4.01 10.32 4.19 9.09 4.73 7.9C7.14 2.64 14.69 1.3 18.34 5.4C19.26 6.43 19.7 7.66 20.13 8.95C20.66 8.96 21.23 8.98 21.75 8.93C20.7 4.34 17.52 1.61 12.78 1.51C8.39 1.42 4.73 3.72 3.06 7.78C2.56 8.98 2.26 10.28 2.25 11.6zM19.39 11.63L9.62 11.64C9.57 12.15 9.59 12.71 9.61 13.24L17.54 13.25C17.54 14.06 17.28 14.95 16.87 15.66C14.2 20.25 6.18 18.06 6.93 11.31C7.12 9.6 7.9 7.98 9.38 7.01C11.28 5.77 14.14 5.73 15.9 7.27C16.46 7.75 16.76 8.36 17.13 8.96C17.72 8.96 18.36 9.01 18.92 8.93C18.28 6.85 16.65 5.25 14.55 4.67C12.87 4.21 11.03 4.33 9.46 5.04C2.62 8.15 4.19 18.93 11.76 19.71C16.83 20.23 19.57 16.32 19.39 11.63zM2.32 13.26C2.38 14.36 2.73 15.43 3.15 16.44C4.81 20.41 8.54 22.55 12.78 22.5C17.54 22.44 20.64 19.58 21.75 15.09C21.25 15.01 20.66 15.05 20.13 15.06C19.73 16.26 19.33 17.41 18.51 18.41C14.5 23.27 4.86 21.2 3.96 13.28C3.43 13.22 2.85 13.24 2.32 13.26z';

/** SVG shapes drawn on a 24 by 24 grid with a 2px outline and no fill. */
const ICONS = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
  chevronRight: '<path d="M9 6l6 6-6 6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pencil: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/><path d="M13.5 7l3.5 3.5"/>',
  // The C and G alone, in the colour of the text, for the menu.
  connectGroup: `<path fill="currentColor" stroke="none" d="${CONNECT_GROUP_LETTERS_}"/>`,
  // The full logo in the church's colours, for page titles.
  connectGroupLogo: `<g stroke="none"><circle cx="12" cy="12" r="12" fill="var(--cg-logo)"/><path fill="var(--on-cg-logo)" transform="translate(11.93 12.03) scale(0.812) translate(-12 -12)" d="${CONNECT_GROUP_LETTERS_}"/></g>`,
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 1.7 2.4 2.5 4 2.5s3-.8 4-2.5M9 9.5h.01M15 9.5h.01"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  close: '<path d="M7 7l10 10M17 7L7 17"/>',
  columns: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M9 5v14M15 5v14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a4 4 0 0 1 0 7M18.5 14.5c2.3 .8 3.5 2.7 3.5 5.5"/>',
};
