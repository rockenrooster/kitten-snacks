/**
 * Interface icons (art bible section 11), drawn by code: 24-unit grid, rounded strokes with soft
 * fills, one colour (currentColor). `icon('play')` returns an SVG string for innerHTML.
 */

const S = 'fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"';

export const ICONS = {
  play: `<path ${F} d="M8 5.5v13l11-6.5z"/>`,
  pause: `<rect ${F} x="6" y="5" width="4" height="14" rx="1.6"/><rect ${F} x="14" y="5" width="4" height="14" rx="1.6"/>`,
  retry: `<path ${S} d="M19 12a7 7 0 1 1-2.2-5.1"/><path ${F} d="M19.5 3.5v5h-5z"/>`,
  home: `<path ${S} d="M4 11.5 12 4.5l8 7"/><path ${F} d="M6.5 11v8h4v-4.5h3V19h4v-8L12 6.4z"/>`,
  next: `<path ${S} d="M5 12h12"/><path ${S} d="m12 6 6 6-6 6"/>`,
  back: `<path ${S} d="M19 12H7"/><path ${S} d="m12 6-6 6 6 6"/>`,
  close: `<path ${S} d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/>`,
  check: `<path ${S} d="m5 12.5 4.5 4.5L19 7.5"/>`,
  settings: `<circle ${S} cx="12" cy="12" r="3.2"/><path ${S} d="M12 3.5v2.3M12 18.2v2.3M3.5 12h2.3M18.2 12h2.3M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"/>`,
  music: `<path ${S} d="M9 17.5V6l10-2v11.5"/><ellipse ${F} cx="6.6" cy="17.6" rx="2.6" ry="2.1"/><ellipse ${F} cx="16.6" cy="15.6" rx="2.6" ry="2.1"/>`,
  sound: `<path ${F} d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path ${S} d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11"/>`,
  haptics: `<rect ${S} x="8" y="4" width="8" height="16" rx="2.4"/><path ${S} d="M4.5 9v6M19.5 9v6"/>`,
  speed: `<path ${F} d="M4 6v12l8-6z"/><path ${F} d="M12 6v12l8-6z"/>`,
  /** Yarn Rewind */
  yarn: `<circle ${S} cx="11" cy="11" r="7"/><path ${S} d="M5.5 8.5c3 1.5 8 1.5 11 0M5 13c3.5-2 8.5-2 12 0M8.5 4.7c1.8 3.3 1.8 9.3 0 12.6M16 16.5c1.5 2 3 2.6 4.5 2.6"/>`,
  /** Spare Cushion */
  cushion: `<path ${F} d="M4.2 8.2c2.5-1.3 13.100-1.300 15.600 0 1.200 2.400 1.200 5.200 0 7.600-2.500 1.300-13.100 1.300-15.600 0-1.200-2.400-1.200-5.200 0-7.600z" opacity="0.35"/><path ${S} d="M4.2 8.2c2.5-1.3 13.100-1.300 15.600 0 1.200 2.400 1.200 5.200 0 7.600-2.500 1.300-13.100 1.300-15.600 0-1.200-2.400-1.200-5.200 0-7.600z"/><circle ${F} cx="12" cy="12" r="1.3"/><path ${S} d="M17 3.800v3M15.500 5.300h3"/>`,
  /** Treat Whistle */
  whistle: `<circle ${S} cx="9" cy="14" r="5"/><path ${S} d="M9 9h11v3.5h-6.200"/><circle ${F} cx="9" cy="14" r="1.400"/><path ${S} d="M18 5.500l1.500-2M21 7l2-0.800"/>`,
  star: `<path ${F} d="m12 3.6 2.500 5.300 5.800 0.700-4.300 4 1.100 5.800L12 16.600l-5.100 2.800 1.100-5.800-4.300-4 5.800-0.700z"/>`,
  lock: `<rect ${F} x="5.500" y="10.500" width="13" height="9.500" rx="2.600"/><path ${S} d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>`,
  /** colour-blind symbols */
  eye: `<path ${S} d="M2.800 12c2.400-4.200 5.600-6.200 9.200-6.200s6.800 2 9.200 6.200c-2.400 4.200-5.600 6.200-9.200 6.200S5.200 16.200 2.800 12z"/><circle ${F} cx="12" cy="12" r="2.800"/>`,
  /** Mama's hints */
  paw: `<ellipse ${F} cx="12" cy="15.200" rx="4.600" ry="3.800"/><circle ${F} cx="5.800" cy="10.600" r="2"/><circle ${F} cx="9.600" cy="6.800" r="2.100"/><circle ${F} cx="14.400" cy="6.800" r="2.100"/><circle ${F} cx="18.200" cy="10.600" r="2"/>`,
  album: `<rect ${S} x="4" y="5" width="16" height="14" rx="2.600"/><circle ${F} cx="9" cy="10" r="1.600"/><path ${S} d="m5 17 4.500-4 3.500 3 2.500-2 3.500 3"/>`,
  hourglass: `<path ${S} d="M7 4h10M7 20h10M8 4c0 4 8 4.500 8 8s-8 4-8 8M16 4c0 4-8 4.500-8 8s8 4 8 8"/>`,
  /** the Treat Jar */
  jar: `<path ${S} d="M7.500 8.500h9c1.400 1.200 2 3 2 5.500 0 3.600-1.400 5.500-3 5.500h-7c-1.600 0-3-1.900-3-5.500 0-2.500 0.600-4.300 2-5.500z"/><rect ${F} x="7" y="4.500" width="10" height="3.400" rx="1.400"/><circle ${F} cx="10" cy="14" r="1.200"/><circle ${F} cx="13.800" cy="12" r="1.200"/><circle ${F} cx="13" cy="16.200" r="1.200"/>`,
  heart: `<path ${F} d="M12 19.500C4.500 14.500 4 9.500 6.500 7.300c2-1.700 4.500-0.800 5.500 1.200 1-2 3.500-2.900 5.500-1.200 2.500 2.200 2 7.200-5.500 12.200z"/>`,
  /** the Playroom (docs/12_PLAYROOM.md): a snack, the sparkle wand, nap time, more and fewer kittens */
  cookie: `<circle ${S} cx="12" cy="12" r="7.6"/><circle ${F} cx="9" cy="9.500" r="1.300"/><circle ${F} cx="14.600" cy="10" r="1.100"/><circle ${F} cx="11.200" cy="14.800" r="1.300"/><circle ${F} cx="15.400" cy="15" r="0.900"/>`,
  wand: `<path ${S} d="M4.500 19.500 13 11"/><path ${F} d="m16.500 3.500 1.200 2.600 2.800 0.400-2 2 0.500 2.800-2.500-1.400-2.500 1.400 0.500-2.800-2-2 2.800-0.400z"/><path ${S} d="M20.500 14.500v2M19.500 15.500h2M8 4.500v1.600M7.200 5.300h1.600"/>`,
  moon: `<path ${F} d="M15.500 4.200A8 8 0 1 0 19.800 15 6.400 6.400 0 0 1 15.500 4.200z"/><path ${S} d="M18.500 4.500h2.500l-2.500 3h2.500"/>`,
  bubbles: `<circle ${S} cx="9" cy="14.500" r="5.500"/><circle ${S} cx="17.500" cy="6.500" r="3.200"/><circle ${S} cx="19" cy="16.500" r="1.600"/><path ${S} d="M6.200 12.600a3.200 3.200 0 0 1 2.400-1.800"/>`,
  /** dress-up: a bow, a flower, a party hat, a crown */
  bowtie: `<path ${S} d="M12 12 4.500 7.500v9zM12 12l7.500-4.500v9z"/><circle ${F} cx="12" cy="12" r="2"/>`,
  tophat: `<path ${S} d="M8 4.500h8v10.500H8zM4 15h16M8 12h8"/>`,
  glasses: `<path ${S} d="M7 9.500C5.800 7.700 3 8.400 3.200 10.600 3.400 12.600 5.400 14 7 15c1.600-1 3.600-2.400 3.800-4.400C11 8.400 8.200 7.700 7 9.500zM17 9.500c-1.200-1.800-4-1.100-3.800 1.100.2 2 2.200 3.400 3.800 4.400 1.600-1 3.600-2.400 3.800-4.400.2-2.200-2.600-2.900-3.800-1.100zM10.800 10.500h2.400"/>`,
  scarf: `<path ${S} d="M4.500 8c4.500 2.700 10.500 2.700 15 0v3.500c-4.500 2.700-10.500 2.700-15 0z"/><path ${S} d="M14 13l1 7h3.200l-1.200-7.800"/>`,
  bow: `<path ${S} d="M12 11C9.500 6 4.500 5.800 4.300 9.200 4.100 12.400 9 13 12 11zM12 11c2.500-5 7.500-5.200 7.700-1.800.2 3.200-4.700 3.800-7.700 1.800z"/><circle ${F} cx="12" cy="11.200" r="1.700"/><path ${S} d="M11 12.500 8.800 18.500M13 12.500l2.200 6"/>`,
  flower: `<circle ${S} cx="12" cy="7.300" r="2.800"/><circle ${S} cx="16.400" cy="10.600" r="2.800"/><circle ${S} cx="14.700" cy="15.800" r="2.800"/><circle ${S} cx="9.300" cy="15.800" r="2.800"/><circle ${S} cx="7.600" cy="10.600" r="2.800"/><circle ${F} cx="12" cy="12" r="1.900"/>`,
  partyhat: `<path ${S} d="M6 20 12 5l6 15z"/><path ${S} d="M8.300 14.300l6.200-3.300M7.100 17.400l9.200-4.800"/><circle ${F} cx="12" cy="3.600" r="1.700"/>`,
  crown: `<path ${S} d="M4.500 17.500 3.500 8l4.500 4L12 6l4 6 4.500-4-1 9.500z"/><path ${S} d="M5 20.500h14"/>`,
  basket: `<path ${S} d="M3.500 11h17l-1.800 8.500H5.300z"/><path ${S} d="M7.500 11c0-4 2-6.500 4.500-6.500s4.500 2.500 4.500 6.500M5 15.200h14"/>`,
  milk: `<path ${S} d="M3.500 12.500h17a8.500 7 0 0 1-17 0z"/><path ${S} d="M6.500 12.500c1.500-1.200 3-1.200 4.500 0s3 1.200 4.500 0"/><path ${F} d="M12 3c1.600 2.300 2.500 3.700 2.500 4.800a2.500 2.500 0 0 1-5 0C9.500 6.700 10.400 5.300 12 3z"/>`,
  tag: `<path ${S} d="M3.500 12.500 11.500 4.500h7.500v7.500l-8 8z"/><circle ${F} cx="15.300" cy="8.200" r="1.400"/>`,
  dice: `<rect ${S} x="4.500" y="4.500" width="15" height="15" rx="3.500"/><circle ${F} cx="9" cy="9" r="1.300"/><circle ${F} cx="15" cy="15" r="1.300"/><circle ${F} cx="12" cy="12" r="1.300"/>`,
  camera: `<path ${S} d="M4 8.500h3.500L9 6h6l1.500 2.500H20v10H4z"/><circle ${S} cx="12" cy="13.200" r="3.300"/>`,
  trash: `<path ${S} d="M5 7h14M9.500 7V4.800h5V7M7 7l1 12.500h8L17 7M10.500 10.500v6M13.500 10.500v6"/>`,
  download: `<path ${S} d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 19.500h14"/>`,
  zoom: `<circle ${S} cx="10.500" cy="10.500" r="6.200"/><path ${S} d="M15.200 15.200 20 20M10.500 7.800v5.400M7.800 10.500h5.400"/>`,
  plus: `<path ${S} d="M12 5.500v13M5.500 12h13"/>`,
  minus: `<path ${S} d="M5.500 12h13"/>`,
} as const;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName, size = 24): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICONS[name]}</svg>`;
}
