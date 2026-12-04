// Custom toy-block outlined SVG icons and strict emoji-stripping text sanitizers.
// Zero emoji characters are used anywhere in this file.

const EMOJI_REGEX = (() => {
  try {
    return new RegExp(
      '[\\p{Extended_Pictographic}\\p{Emoji_Presentation}\\u{1F1E6}-\\u{1F1FF}\\u{2600}-\\u{27BF}\\u{FE0E}\\u{FE0F}\\u{200D}\\u{20E3}]',
      'gu'
    );
  } catch (_) {
    // Fallback for older regex engines
    return /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\uFE0E\uFE0F\u200D\u20E3]/g;
  }
})();

export function stripEmojis(text) {
  if (typeof text !== 'string') return '';
  return text.replace(EMOJI_REGEX, '').replace(/[^\x20-\x7E\u00A0-\u024F]/g, '');
}

export function sanitizeName(text, fallback = 'Player', maxLen = 16) {
  const cleaned = stripEmojis(text).replace(/\s+/g, ' ').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeRoomName(text, fallback = 'Toybox Run', maxLen = 28) {
  const cleaned = stripEmojis(text).replace(/\s+/g, ' ').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeRoomCode(text) {
  return stripEmojis(text).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
}

export function escapeHtml(str) {
  return stripEmojis(String(str ?? ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Helper to build consistent chunky toy-block SVGs
function svg(body, viewBox = '0 0 32 32') {
  return `<svg class="toy-icon" viewBox="${viewBox}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

const INK = '#23192d';

export const ICONS = {
  // Menu and HUD icons
  play: svg(`
    <polygon points="8,5 27,16 8,27" fill="#ffd84d" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  `),
  host: svg(`
    <rect x="4" y="14" width="24" height="14" rx="3" fill="#ff6b9d" stroke="${INK}" stroke-width="2.6"/>
    <polygon points="3,15 16,4 29,15" fill="#ffd84d" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <rect x="13" y="19" width="6" height="9" rx="1.5" fill="#fffdf9" stroke="${INK}" stroke-width="2.2"/>
  `),
  code: svg(`
    <rect x="3" y="8" width="26" height="16" rx="4" fill="#c4a1ff" stroke="${INK}" stroke-width="2.6"/>
    <line x1="9" y1="16" x2="14" y2="16" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="18" y1="16" x2="23" y2="16" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="11.5" cy="12.5" r="1.4" fill="${INK}"/>
    <circle cx="20.5" cy="19.5" r="1.4" fill="${INK}"/>
  `),
  customize: svg(`
    <path d="M16 4C9.4 4 4 9.1 4 15.4C4 21.7 9.1 26.5 15.4 26.5H17.5C19.4 26.5 20.6 25 20.1 23.2C19.8 22.1 20.5 21 21.7 21H23.6C26.2 21 28 19 28 16.4C28 9.6 22.7 4 16 4Z" fill="#fffdf9" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="11" cy="12" r="2.3" fill="#ff6b9d" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="17" cy="9.5" r="2.3" fill="#ffd84d" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="22.5" cy="13" r="2.3" fill="#4ce0a7" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="10.5" cy="18.5" r="2.3" fill="#5ecbff" stroke="${INK}" stroke-width="1.6"/>
  `),
  settings: svg(`
    <circle cx="16" cy="16" r="6" fill="#5ecbff" stroke="${INK}" stroke-width="2.6"/>
    <path d="M14 3H18L19 7L22.5 8.5L26 6.5L28.5 9L26.5 12.5L28 16L26.5 19.5L28.5 23L26 25.5L22.5 23.5L19 25L18 29H14L13 25L9.5 23.5L6 25.5L3.5 23L5.5 19.5L4 16L5.5 12.5L3.5 9L6 6.5L9.5 8.5L13 7L14 3Z" fill="#ffd84d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="16" cy="16" r="4.5" fill="#fffdf9" stroke="${INK}" stroke-width="2.4"/>
  `),
  soundOn: svg(`
    <polygon points="4,12 11,12 18,6 18,26 11,20 4,20" fill="#4ce0a7" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M22 11C24.2 13.5 24.2 18.5 22 21" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M25.5 8C29 12 29 20 25.5 24" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
  `),
  soundOff: svg(`
    <polygon points="4,12 11,12 18,6 18,26 11,20 4,20" fill="#ffb8c9" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <line x1="21" y1="11" x2="29" y2="21" stroke="#ff4d6d" stroke-width="3" stroke-linecap="round"/>
    <line x1="29" y1="11" x2="21" y2="21" stroke="#ff4d6d" stroke-width="3" stroke-linecap="round"/>
  `),
  back: svg(`
    <path d="M25 16H8M8 16L15 9M8 16L15 23" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  refresh: svg(`
    <path d="M25 11A10 10 0 1 0 26 18" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <polygon points="26,5 27,13 19,12" fill="#ffd84d" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  `),
  trophy: svg(`
    <path d="M9 5H23V13C23 17.5 19.9 21 16 21C12.1 21 9 17.5 9 13V5Z" fill="#ffd84d" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M9 8H4.5V12C4.5 14.5 6.5 16 9 16" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M23 8H27.5V12C27.5 14.5 25.5 16 23 16" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="14" y="21" width="4" height="4" fill="#ffd84d" stroke="${INK}" stroke-width="2.2"/>
    <rect x="10" y="25" width="12" height="3.5" rx="1.5" fill="#ff6b9d" stroke="${INK}" stroke-width="2.2"/>
  `),
  crown: svg(`
    <polygon points="4,24 6,9 12,15 16,7 20,15 26,9 28,24" fill="#ffd84d" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <rect x="5" y="23" width="22" height="4" rx="1.5" fill="#ff6b9d" stroke="${INK}" stroke-width="2.2"/>
  `),
  runner: svg(`
    <rect x="12" y="4" width="8" height="8" rx="2" fill="#4ce0a7" stroke="${INK}" stroke-width="2.4"/>
    <rect x="11" y="13" width="10" height="9" rx="2" fill="#5ecbff" stroke="${INK}" stroke-width="2.4"/>
    <line x1="13" y1="22" x2="9" y2="28" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <line x1="19" y1="22" x2="24" y2="27" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  `),
  trapper: svg(`
    <rect x="5" y="16" width="22" height="11" rx="3" fill="#ff6b9d" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="16" cy="11" r="6" fill="#ffd84d" stroke="${INK}" stroke-width="2.5"/>
    <rect x="12" y="19" width="8" height="5" rx="1.5" fill="#fffdf9" stroke="${INK}" stroke-width="2"/>
  `),
  jump: svg(`
    <path d="M16 25V7M16 7L8 15M16 7L24 15" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  slide: svg(`
    <path d="M5 10H19L26 22H12" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    <polygon points="27,22 20,17 20,26" fill="#ffd84d" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <line x1="5" y1="22" x2="15" y2="22" stroke="#5ecbff" stroke-width="3" stroke-linecap="round"/>
  `),
  sprint: svg(`
    <polygon points="18,3 7,17 15,17 13,29 25,14 17,14" fill="#ffd84d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  `),
  rotateIpad: svg(`
    <rect x="8" y="4" width="16" height="24" rx="3" fill="#fffdf9" stroke="${INK}" stroke-width="2.6"/>
    <circle cx="16" cy="24.5" r="1.4" fill="${INK}"/>
    <path d="M27 11A12 12 0 0 1 25 23" stroke="#ff6b9d" stroke-width="2.8" stroke-linecap="round"/>
    <polygon points="28,23 21,25 24,18" fill="#ff6b9d" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
  `),
  lock: svg(`
    <rect x="7" y="14" width="18" height="14" rx="3" fill="#ffd84d" stroke="${INK}" stroke-width="2.5"/>
    <path d="M11 14V10A5 5 0 0 1 21 10V14" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="16" cy="21" r="2" fill="${INK}"/>
  `),
  globe: svg(`
    <circle cx="16" cy="16" r="11" fill="#5ecbff" stroke="${INK}" stroke-width="2.5"/>
    <ellipse cx="16" cy="16" rx="5.5" ry="11" stroke="${INK}" stroke-width="2.2"/>
    <line x1="5" y1="16" x2="27" y2="16" stroke="${INK}" stroke-width="2.2"/>
  `),
  homeScreen: svg(`
    <rect x="6" y="4" width="20" height="24" rx="4" fill="#fffdf9" stroke="${INK}" stroke-width="2.5"/>
    <path d="M16 10V20M11 15H21" stroke="#ff6b9d" stroke-width="3" stroke-linecap="round"/>
  `),
  camera: svg(`
    <rect x="4" y="9" width="17" height="14" rx="3" fill="#c4a1ff" stroke="${INK}" stroke-width="2.4"/>
    <polygon points="21,13 28,9 28,23 21,19" fill="#ffd84d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  `),

  // Trap icons (11 distinct toy-block icons)
  trap_sweeping_bar: svg(`
    <rect x="3" y="9" width="26" height="7" rx="2.5" fill="#ffd84d" stroke="${INK}" stroke-width="2.4"/>
    <line x1="9" y1="9" x2="6" y2="16" stroke="${INK}" stroke-width="2.4"/>
    <line x1="16" y1="9" x2="13" y2="16" stroke="${INK}" stroke-width="2.4"/>
    <line x1="23" y1="9" x2="20" y2="16" stroke="${INK}" stroke-width="2.4"/>
    <path d="M16 20V28M12 24L16 28L20 24" stroke="#5ecbff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  trap_closing_gate: svg(`
    <rect x="4" y="4" width="24" height="17" rx="2" fill="#ff6b9d" stroke="${INK}" stroke-width="2.4"/>
    <line x1="4" y1="10" x2="28" y2="10" stroke="${INK}" stroke-width="2.2"/>
    <line x1="4" y1="15" x2="28" y2="15" stroke="${INK}" stroke-width="2.2"/>
    <rect x="4" y="25" width="24" height="4" rx="1.5" fill="#4ce0a7" stroke="${INK}" stroke-width="2.2"/>
  `),
  trap_spike_ceiling: svg(`
    <rect x="4" y="4" width="24" height="6" rx="2" fill="#c4a1ff" stroke="${INK}" stroke-width="2.4"/>
    <polygon points="6,10 10,20 14,10" fill="#ff4d6d" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <polygon points="12,10 16,20 20,10" fill="#ff4d6d" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <polygon points="18,10 22,20 26,10" fill="#ff4d6d" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <line x1="4" y1="27" x2="28" y2="27" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  `),
  trap_ice_floor: svg(`
    <rect x="3" y="18" width="26" height="9" rx="3" fill="#7be8ff" stroke="${INK}" stroke-width="2.4"/>
    <polygon points="16,4 19,10 25,10 20,14 22,19 16,16 10,19 12,14 7,10 13,10" fill="#d9f8ff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  `),
  trap_slippery_ramp: svg(`
    <polygon points="4,10 28,22 28,27 4,15" fill="#ff9f43" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M9 6L24 14M24 14L22 9M24 14L19 15" stroke="#ff4d6d" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  trap_boost_ramp: svg(`
    <polygon points="4,11 28,22 28,27 4,16" fill="#4ce0a7" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <polyline points="10,7 16,10 10,13" stroke="#ffd84d" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="17,10 23,13 17,16" stroke="#ffd84d" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  trap_conveyor_platform: svg(`
    <rect x="4" y="12" width="24" height="9" rx="4.5" fill="#5ecbff" stroke="${INK}" stroke-width="2.4"/>
    <circle cx="9.5" cy="16.5" r="2.2" fill="#ffd84d" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="22.5" cy="16.5" r="2.2" fill="#ffd84d" stroke="${INK}" stroke-width="1.6"/>
    <path d="M8 7H24M24 7L20 4M24 7L20 10" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24 26H8M8 26L12 23M8 26L12 29" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  trap_slide_tunnel: svg(`
    <path d="M4 27V13A12 12 0 0 1 28 13V27H21V18A5 5 0 0 0 11 18V27H4Z" fill="#c4a1ff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="12" y="13" width="8" height="6" rx="1.5" fill="#ff4d6d" stroke="${INK}" stroke-width="2"/>
  `),
  trap_falling_floor: svg(`
    <rect x="4" y="6" width="10" height="7" rx="2" fill="#4ce0a7" stroke="${INK}" stroke-width="2.2"/>
    <rect x="18" y="6" width="10" height="7" rx="2" fill="#ffd84d" stroke="${INK}" stroke-width="2.2"/>
    <rect x="11" y="19" width="10" height="7" rx="2" fill="#ff6b9d" stroke="${INK}" stroke-width="2.2" transform="rotate(14 16 22)"/>
  `),
  trap_swinging_hammer: svg(`
    <line x1="16" y1="4" x2="21" y2="18" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <rect x="13" y="17" width="15" height="9" rx="2.5" fill="#ff6b9d" stroke="${INK}" stroke-width="2.4" transform="rotate(-18 20 21)"/>
    <circle cx="16" cy="5" r="2.5" fill="#ffd84d" stroke="${INK}" stroke-width="2"/>
  `),
  trap_pushing_wall: svg(`
    <rect x="4" y="6" width="9" height="20" rx="2.5" fill="#ff9f43" stroke="${INK}" stroke-width="2.4"/>
    <path d="M15 16H28M28 16L22 10M28 16L22 22" stroke="#ff4d6d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  `),
};
