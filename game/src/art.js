// art.js — all artwork is code-drawn SVG: suit shapes and court guardian portraits.
// Suits differ by shape as well as colour so cards read at thumbnail size and for
// colour-blind players: Ember triangle, Tide circle, Thorn diamond, Gilt star.

import { SUITS } from './cards.js';

const SHAPE_PATHS = {
  triangle: 'M50 6 L94 88 L6 88 Z',
  circle: '', // drawn as <circle>
  diamond: 'M50 4 L92 50 L50 96 L8 50 Z',
  star: 'M50 2 L61 38 L99 38 L68 60 L80 97 L50 74 L20 97 L32 60 L1 38 L39 38 Z',
};

export function suitIcon(suit, size = 22) {
  const s = SUITS[suit];
  const inner = s.shape === 'circle'
    ? `<circle cx="50" cy="50" r="42" fill="${s.color}" stroke="#0b0e16" stroke-width="6"/>`
    : `<path d="${SHAPE_PATHS[s.shape]}" fill="${s.color}" stroke="#0b0e16" stroke-width="6" stroke-linejoin="round"/>`;
  return `<svg class="suit-icon" width="${size}" height="${size}" viewBox="0 0 100 100" aria-label="${s.name}">${inner}</svg>`;
}

/** Small court crest used in the HUD and on the title screen. */
export function courtCrest(size = 34) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100">
    <path d="M14 78 L22 30 L40 52 L50 18 L60 52 L78 30 L86 78 Z" fill="#ffc93c" stroke="#0b0e16" stroke-width="5" stroke-linejoin="round"/>
    <rect x="14" y="80" width="72" height="9" rx="3" fill="#ff5a3c" stroke="#0b0e16" stroke-width="4"/>
    <circle cx="50" cy="62" r="7" fill="#0b0e16"/></svg>`;
}

// Portrait variants: shared cloaked-figure rig, different headgear / props / palette.
const VARIANTS = {
  warden:      { robe:'#3b4356', trim:'#8a93a6', gear:'helm',    prop:'spear' },
  hound:       { robe:'#4a2c1c', trim:'#ff7a4d', gear:'ears',    prop:'none' },
  acolyte:     { robe:'#123a56', trim:'#38b6ff', gear:'hood',    prop:'orb' },
  duelist:     { robe:'#173d26', trim:'#4ade80', gear:'plume',   prop:'rapier' },
  knight:      { robe:'#571f14', trim:'#ff5a3c', gear:'horns',   prop:'sword' },
  taxman:      { robe:'#4d3a10', trim:'#ffc93c', gear:'hat',     prop:'coins' },
  herald:      { robe:'#2e2450', trim:'#c9b8ff', gear:'mirror',  prop:'none' },
  cantor:      { robe:'#0f3d3a', trim:'#2dd4bf', gear:'hood',    prop:'bell' },
  matriarch:   { robe:'#123d22', trim:'#22c55e', gear:'antlers', prop:'staff' },
  executioner: { robe:'#26262c', trim:'#e5e7eb', gear:'hood',    prop:'axe' },
  regent:      { robe:'#3d1408', trim:'#ffb03c', gear:'crown',   prop:'sword' },
  challenger:  { robe:'#1e2a4a', trim:'#ffd166', gear:'hood',    prop:'sword' },
};

function headgear(kind, trim) {
  switch (kind) {
    case 'crown': return `<path d="M62 52 L68 22 L86 40 L100 14 L114 40 L132 22 L138 52 Z" fill="#ffc93c" stroke="#0b0e16" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="42" r="6" fill="#ff5a3c"/>`;
    case 'horns': return `<path d="M66 54 Q44 40 40 12 Q62 26 76 44 Z M134 54 Q156 40 160 12 Q138 26 124 44 Z" fill="#e5e7eb" stroke="#0b0e16" stroke-width="4"/>`;
    case 'antlers': return `<path d="M70 50 Q52 30 54 8 M62 32 L46 24 M130 50 Q148 30 146 8 M138 32 L154 24" stroke="${trim}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    case 'ears': return `<path d="M68 56 L58 18 L88 40 Z M132 56 L142 18 L112 40 Z" fill="#2b1a10" stroke="#0b0e16" stroke-width="4" stroke-linejoin="round"/>`;
    case 'helm': return `<path d="M64 58 Q64 24 100 24 Q136 24 136 58 L124 58 Q124 38 100 38 Q76 38 76 58 Z" fill="#9aa5b8" stroke="#0b0e16" stroke-width="4"/><rect x="96" y="10" width="8" height="22" rx="3" fill="${trim}"/>`;
    case 'plume': return `<path d="M100 30 Q128 6 150 16 Q124 34 108 44 Z" fill="${trim}" stroke="#0b0e16" stroke-width="3"/>`;
    case 'hat': return `<rect x="58" y="46" width="84" height="10" rx="5" fill="#17130a" stroke="#0b0e16" stroke-width="3"/><rect x="74" y="12" width="52" height="36" rx="5" fill="#241c0c" stroke="#0b0e16" stroke-width="3"/><rect x="74" y="36" width="52" height="9" fill="${trim}"/>`;
    case 'mirror': return `<ellipse cx="100" cy="46" rx="34" ry="40" fill="#dbeafe" stroke="${trim}" stroke-width="6"/>`;
    default: return ''; // hood is part of the robe
  }
}

function prop(kind, trim) {
  switch (kind) {
    case 'sword': return `<g transform="rotate(24 158 150)"><rect x="153" y="66" width="10" height="86" rx="4" fill="#e5e7eb" stroke="#0b0e16" stroke-width="3"/><rect x="140" y="148" width="36" height="9" rx="4" fill="${trim}" stroke="#0b0e16" stroke-width="3"/><rect x="154" y="157" width="8" height="24" rx="3" fill="#3a2a18"/></g>`;
    case 'axe': return `<g transform="rotate(-18 158 140)"><rect x="153" y="70" width="9" height="110" rx="4" fill="#5b4326" stroke="#0b0e16" stroke-width="3"/><path d="M162 66 Q196 84 190 122 Q172 104 162 104 Z" fill="#e5e7eb" stroke="#0b0e16" stroke-width="3"/></g>`;
    case 'spear': return `<rect x="160" y="34" width="7" height="150" rx="3" fill="#5b4326"/><path d="M163 6 L176 38 L150 38 Z" fill="#e5e7eb" stroke="#0b0e16" stroke-width="3"/>`;
    case 'rapier': return `<g transform="rotate(30 156 150)"><rect x="154" y="58" width="5" height="96" rx="2" fill="#e5e7eb"/><circle cx="156" cy="158" r="11" fill="none" stroke="${trim}" stroke-width="5"/></g>`;
    case 'staff': return `<rect x="158" y="52" width="8" height="132" rx="4" fill="#3f2d18"/><circle cx="162" cy="42" r="15" fill="${trim}" stroke="#0b0e16" stroke-width="4"/>`;
    case 'orb': return `<circle cx="156" cy="128" r="20" fill="${trim}" opacity="0.9" stroke="#0b0e16" stroke-width="4"/><circle cx="149" cy="120" r="6" fill="#fff" opacity="0.8"/>`;
    case 'bell': return `<path d="M140 108 Q156 92 172 108 L176 132 L136 132 Z" fill="${trim}" stroke="#0b0e16" stroke-width="4"/><circle cx="156" cy="140" r="7" fill="#0b0e16"/>`;
    case 'coins': return `<circle cx="148" cy="150" r="14" fill="#ffc93c" stroke="#0b0e16" stroke-width="4"/><circle cx="168" cy="128" r="11" fill="#ffd970" stroke="#0b0e16" stroke-width="4"/><text x="148" y="157" font-size="16" font-weight="900" text-anchor="middle" fill="#7a5410">G</text>`;
    default: return '';
  }
}

/** A guardian portrait: arched backdrop, cloaked figure, glowing eyes, signature prop. */
export function portraitSVG(key, hue = '#ffb03c') {
  const v = VARIANTS[key] || VARIANTS.warden;
  const mirrorFace = v.gear === 'mirror';
  return `<svg class="portrait" viewBox="0 0 200 210" role="img" aria-label="${key} portrait">
    <defs><radialGradient id="bg-${key}" cx="50%" cy="34%" r="75%">
      <stop offset="0%" stop-color="${hue}" stop-opacity="0.55"/><stop offset="100%" stop-color="#0b0e16" stop-opacity="0"/>
    </radialGradient></defs>
    <path d="M14 206 L14 84 Q14 8 100 8 Q186 8 186 84 L186 206 Z" fill="#141a2a" stroke="${hue}" stroke-width="3"/>
    <path d="M14 206 L14 84 Q14 8 100 8 Q186 8 186 84 L186 206 Z" fill="url(#bg-${key})"/>
    <path d="M38 206 Q44 128 78 106 L122 106 Q156 128 162 206 Z" fill="${v.robe}" stroke="#0b0e16" stroke-width="4"/>
    <path d="M78 106 L100 150 L122 106 L112 100 L100 122 L88 100 Z" fill="${v.trim}"/>
    <path d="M62 206 Q66 150 84 128 M138 206 Q134 150 116 128" stroke="#0b0e16" stroke-width="4" fill="none" opacity="0.45"/>
    ${mirrorFace ? '' : `<path d="M64 92 Q62 40 100 38 Q138 40 136 92 Q128 116 100 116 Q72 116 64 92 Z" fill="#10131f" stroke="#0b0e16" stroke-width="4"/>
    <ellipse cx="84" cy="80" rx="7" ry="5" fill="${hue}"/><ellipse cx="116" cy="80" rx="7" ry="5" fill="${hue}"/>
    <path d="M86 100 Q100 106 114 100" stroke="${hue}" stroke-width="3" fill="none" opacity="0.8"/>`}
    ${headgear(v.gear, v.trim)}
    ${prop(v.prop, v.trim)}
    <circle cx="34" cy="182" r="3" fill="${hue}" opacity="0.8"/><circle cx="166" cy="188" r="2.5" fill="${hue}" opacity="0.7"/>
    <circle cx="48" cy="52" r="2.5" fill="#fff" opacity="0.55"/><circle cx="154" cy="44" r="2" fill="#fff" opacity="0.5"/>
  </svg>`;
}
