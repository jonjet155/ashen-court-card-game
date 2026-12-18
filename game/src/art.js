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

/**
 * Per-card emblems: every card carries its own bold motif (flame, briar, seal,
 * dagger, wave…) drawn in its suit colour, so two Ember cards no longer look
 * alike. The suit shape stays on the type line; the big number stays beside it.
 */
const EMBLEM = {
  'cinder-slash': 'slash', 'ash-jab': 'jab', 'pyre-brand': 'brand', 'wildfire': 'wildfire',
  'ember-guard': 'flameshield', 'forge-heart': 'heart', 'magma-fist': 'fist',
  'phoenix-rise': 'phoenix', 'spark-chain': 'spark',
  'tide-lash': 'lash', 'undertow': 'spiral', 'deep-breath': 'bubbles', 'floodgate': 'gate',
  'mist-veil': 'mist', 'riptide': 'riptide', 'still-water': 'lotus', 'drown-the-court': 'drown',
  'foam-step': 'foam',
  'thorn-strike': 'thorn', 'briar-wall': 'briar', 'sap-drain': 'sap', 'venom-thorn': 'vial',
  'rooted-stance': 'tree', 'rose-thorns': 'rose', 'overgrow': 'sprout',
  'executioners-vine': 'axe', 'seed-bomb': 'seed',
  'gilded-cut': 'coincut', 'coin-shield': 'coinshield', 'royal-decree': 'scroll',
  'bribe': 'key', 'golden-hour': 'sunclock', 'crownfall': 'crownfall',
  'tax-collector': 'ledger', 'velvet-glove': 'glove', 'usurpers-pact': 'pact',
};

function motif(kind, c, d) {
  const o = 'stroke="#221a0c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
  const flame = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -34 Q20 -8 14 12 Q10 30 -2 34 Q-18 28 -16 6 Q-14 -12 0 -34 Z" fill="${c}" ${o}/>`;
  const wave = (y) => `<path d="M6 ${y} Q24 ${y - 16} 42 ${y} T78 ${y} T114 ${y}" transform="translate(-7 0)" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`;
  const coin = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffc93c" ${o}/><text x="${x}" y="${y + r * 0.42}" font-size="${r * 1.15}" font-weight="900" text-anchor="middle" fill="#7a5410">G</text>`;
  const crown = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-34 22 L-26 -18 L-8 4 L0 -26 L10 4 L27 -18 L34 22 Z" fill="#ffc93c" ${o}/>`;
  switch (kind) {
    case 'slash': return `<path d="M18 82 L72 14 L84 22 L34 90 Z M40 90 L88 34 L96 44 L54 94 Z" fill="${c}" ${o}/>`;
    case 'jab': return `<path d="M50 4 L62 52 L50 66 L38 52 Z" fill="${c}" ${o}/><rect x="28" y="66" width="44" height="9" rx="4" fill="${d}" ${o}/><rect x="45" y="75" width="10" height="20" rx="4" fill="#5b4326" ${o}/>`;
    case 'brand': return `<circle cx="50" cy="50" r="40" fill="none" stroke="${d}" stroke-width="8"/>${flame(50, 52, 0.95)}`;
    case 'wildfire': return `${flame(30, 58, 0.8)}${flame(70, 58, 0.8)}${flame(50, 46, 1.25)}`;
    case 'flameshield': return `<path d="M50 6 L86 18 V50 Q86 80 50 96 Q14 80 14 50 V18 Z" fill="${d}" ${o}/>${flame(50, 52, 0.85)}`;
    case 'heart': return `<path d="M50 88 Q8 58 14 30 Q18 10 38 14 Q50 18 50 30 Q50 18 62 14 Q82 10 86 30 Q92 58 50 88 Z" fill="${c}" ${o}/>${flame(50, 44, 0.55)}`;
    case 'fist': return `<path d="M26 96 V44 Q26 30 38 30 V22 Q38 10 50 12 Q62 10 62 22 V30 Q76 28 76 44 V96 Z" fill="${c}" ${o}/><path d="M38 44 L50 58 L42 72 M62 44 L54 60" stroke="#221a0c" stroke-width="4" fill="none"/>`;
    case 'phoenix': return `<path d="M50 92 Q44 60 50 34 Q56 60 50 92 Z" fill="${c}" ${o}/><path d="M48 52 Q16 56 6 22 Q34 26 48 40 Z M52 52 Q84 56 94 22 Q66 26 52 40 Z" fill="${d}" ${o}/><circle cx="50" cy="26" r="9" fill="${c}" ${o}/>`;
    case 'spark': return `<path d="M56 4 L24 56 H46 L38 96 L78 40 H54 Z" fill="${c}" ${o}/><circle cx="18" cy="84" r="7" fill="none" stroke="${d}" stroke-width="5"/><circle cx="84" cy="16" r="7" fill="none" stroke="${d}" stroke-width="5"/>`;
    case 'lash': return `<path d="M12 84 Q44 84 48 52 Q52 18 88 14" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="round"/><path d="M88 14 L70 8 L78 26 Z" fill="${d}" ${o}/>${wave(92)}`;
    case 'spiral': return `<path d="M50 50 m-6 0 a6 6 0 1 1 12 0 a14 14 0 1 1 -28 0 a24 24 0 1 1 48 0 a36 36 0 1 1 -72 0" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`;
    case 'bubbles': return `<circle cx="34" cy="66" r="20" fill="${c}" opacity="0.85" ${o}/><circle cx="66" cy="40" r="15" fill="${c}" ${o}/><circle cx="52" cy="80" r="10" fill="${d}" ${o}/><circle cx="27" cy="58" r="5" fill="#fff"/>`;
    case 'gate': return `<rect x="16" y="8" width="10" height="62" fill="${d}" ${o}/><rect x="45" y="8" width="10" height="62" fill="${d}" ${o}/><rect x="74" y="8" width="10" height="62" fill="${d}" ${o}/><rect x="8" y="8" width="84" height="12" fill="${c}" ${o}/>${wave(84)}`;
    case 'mist': return `<path d="M22 62 Q8 62 12 46 Q16 32 34 34 Q42 16 62 22 Q82 26 80 44 Q94 50 86 62 Z" fill="${c}" ${o}/><ellipse cx="50" cy="50" rx="13" ry="8" fill="#fff" ${o}/><circle cx="50" cy="50" r="4" fill="#221a0c"/>`;
    case 'riptide': return `<path d="M82 30 A36 36 0 1 0 88 58" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/><path d="M94 34 L80 58 L62 40 Z" fill="${d}" ${o}/>${wave(52)}`;
    case 'lotus': return `<path d="M50 18 Q64 44 50 66 Q36 44 50 18 Z" fill="${c}" ${o}/><path d="M14 44 Q38 50 46 72 Q22 72 14 44 Z M86 44 Q62 50 54 72 Q78 72 86 44 Z" fill="${d}" ${o}/>${wave(88)}`;
    case 'drown': return `${crown(50, 34, 0.95)}${wave(70)}${wave(88)}`;
    case 'foam': return `<circle cx="26" cy="76" r="15" fill="${c}" ${o}/><circle cx="54" cy="54" r="13" fill="${c}" opacity="0.8" ${o}/><circle cx="78" cy="34" r="11" fill="${d}" ${o}/><circle cx="21" cy="70" r="4" fill="#fff"/>`;
    case 'thorn': return `<path d="M50 96 Q44 50 58 8 Q66 48 58 96 Z" fill="${c}" ${o}/><path d="M50 62 Q28 58 18 38 Q40 40 50 52 Z M56 44 Q78 40 86 20 Q66 24 56 34 Z" fill="${d}" ${o}/>`;
    case 'briar': return `<path d="M14 96 Q10 40 50 14 Q90 40 86 96" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/><path d="M22 58 L6 48 M36 30 L24 14 M64 30 L76 14 M78 58 L94 48" stroke="${d}" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="66" r="11" fill="${d}" ${o}/>`;
    case 'sap': return `<path d="M50 8 Q78 44 74 66 Q70 90 50 90 Q30 90 26 66 Q22 44 50 8 Z" fill="${c}" ${o}/><path d="M50 34 Q66 22 80 26 Q72 44 54 46 Z" fill="${d}" ${o}/>`;
    case 'vial': return `<rect x="42" y="6" width="16" height="18" fill="${d}" ${o}/><path d="M42 24 H58 L72 58 Q78 90 50 90 Q22 90 28 58 Z" fill="${c}" ${o}/><circle cx="42" cy="70" r="6" fill="#fff" opacity="0.8"/><circle cx="58" cy="56" r="4" fill="#fff" opacity="0.8"/>`;
    case 'tree': return `<circle cx="50" cy="32" r="26" fill="${c}" ${o}/><path d="M50 52 V78 M50 78 Q34 84 24 96 M50 78 Q50 88 50 96 M50 78 Q66 84 76 96" stroke="${d}" stroke-width="9" fill="none" stroke-linecap="round"/>`;
    case 'rose': return `<circle cx="50" cy="40" r="27" fill="${c}" ${o}/><path d="M50 40 m-14 0 a14 14 0 1 1 28 0 a8 8 0 1 1 -16 0" fill="none" stroke="${d}" stroke-width="6"/><path d="M50 67 V96 M50 82 Q30 80 22 64 Q42 64 50 74 Z" stroke="${d}" stroke-width="7" fill="${d}"/>`;
    case 'sprout': return `<path d="M50 96 V52" stroke="${d}" stroke-width="9" stroke-linecap="round"/><path d="M50 56 Q18 58 12 24 Q46 24 50 48 Z M50 44 Q82 46 88 12 Q54 12 50 36 Z" fill="${c}" ${o}/>`;
    case 'axe': return `<g transform="rotate(-16 50 50)"><rect x="45" y="22" width="10" height="74" rx="4" fill="#5b4326" ${o}/><path d="M55 10 Q92 24 86 60 Q68 44 55 44 Z" fill="${c}" ${o}/></g><path d="M22 88 Q36 70 30 52" stroke="${d}" stroke-width="6" fill="none"/>`;
    case 'seed': return `<ellipse cx="50" cy="62" rx="20" ry="27" fill="${c}" ${o}/><path d="M50 8 V24 M16 22 L28 34 M84 22 L72 34 M8 56 H24 M92 56 H76" stroke="${d}" stroke-width="8" stroke-linecap="round"/>`;
    case 'coincut': return `${coin(44, 54, 32)}<path d="M30 88 L84 12 L94 20 L44 94 Z" fill="#e5e7eb" ${o}/>`;
    case 'coinshield': return `<path d="M50 6 L86 18 V50 Q86 80 50 96 Q14 80 14 50 V18 Z" fill="${d}" ${o}/>${coin(50, 50, 24)}`;
    case 'scroll': return `<rect x="24" y="10" width="52" height="76" rx="8" fill="#f7ecd2" ${o}/><path d="M34 30 H66 M34 46 H66" stroke="${d}" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="70" r="13" fill="${c}" ${o}/>`;
    case 'key': return `<circle cx="34" cy="34" r="20" fill="none" stroke="${c}" stroke-width="11"/><path d="M48 48 L88 88 M72 72 L86 60 M82 82 L94 70" stroke="${c}" stroke-width="11" stroke-linecap="round"/>${coin(76, 26, 15)}`;
    case 'sunclock': return `<circle cx="50" cy="50" r="27" fill="${c}" ${o}/><path d="M50 34 V50 L64 58" stroke="#221a0c" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M50 4 V16 M50 84 V96 M4 50 H16 M84 50 H96 M18 18 L26 26 M74 74 L82 82 M82 18 L74 26 M26 74 L18 82" stroke="${d}" stroke-width="7" stroke-linecap="round"/>`;
    case 'crownfall': return `<g transform="rotate(24 50 44)">${crown(50, 44, 1.05)}</g><path d="M24 78 V94 M50 84 V98 M76 78 V94" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`;
    case 'ledger': return `<rect x="18" y="12" width="50" height="76" rx="6" fill="${d}" ${o}/><path d="M28 32 H58 M28 48 H58 M28 64 H46" stroke="#f7ecd2" stroke-width="6" stroke-linecap="round"/>${coin(76, 74, 17)}`;
    case 'glove': return `<path d="M34 96 V44 Q34 32 44 34 V22 Q44 10 54 12 Q62 12 62 24 V34 Q74 30 76 44 L72 96 Z" fill="${c}" ${o}/><rect x="30" y="82" width="46" height="14" rx="5" fill="${d}" ${o}/>`;
    case 'pact': return `<rect x="20" y="8" width="60" height="84" rx="6" fill="#f7ecd2" ${o}/><path d="M32 28 H68 M32 42 H68" stroke="${d}" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="68" r="14" fill="${c}" ${o}/><path d="M44 68 L50 62 L57 70" stroke="#fff" stroke-width="4" fill="none"/>`;
    default: return `<circle cx="50" cy="50" r="34" fill="${c}" ${o}/>`;
  }
}

export function cardEmblem(cardId, suit, size = 62) {
  const s = SUITS[suit];
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${motif(EMBLEM[cardId] || 'slash', s.color, s.dark)}</svg>`;
}

const INTENT_EMBLEM = { attack: 'slash', multi: 'spark', block: 'flameshield', buff: 'scroll', debuff: 'mist', burn: 'brand' };
export function intentEmblem(kind, suit, size = 40) {
  const s = SUITS[suit];
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${motif(INTENT_EMBLEM[kind] || 'slash', s.color, s.dark)}</svg>`;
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

/** Silhouette extras so rank reads at a glance: throne spikes + pauldrons for the
 *  Regent, pauldrons/mantle for elites, scarf for the challenger, muzzle for the hound. */
function silhouette(key, v, hue) {
  const o = 'stroke="#0b0e16" stroke-width="4" stroke-linejoin="round"';
  switch (key) {
    case 'regent': return `<path d="M30 206 Q36 132 66 112 L52 206 Z M170 206 Q164 132 134 112 L148 206 Z" fill="#571f14" ${o}/>
      <ellipse cx="58" cy="122" rx="24" ry="15" fill="#8a6a1c" ${o}/><ellipse cx="142" cy="122" rx="24" ry="15" fill="#8a6a1c" ${o}/>
      <path d="M72 108 Q100 132 128 108" fill="none" stroke="#ffc93c" stroke-width="6"/><circle cx="100" cy="124" r="8" fill="#ff5a3c" ${o}/>`;
    case 'knight': case 'matriarch': return `<ellipse cx="56" cy="124" rx="25" ry="16" fill="${v.trim}" ${o}/><ellipse cx="144" cy="124" rx="25" ry="16" fill="${v.trim}" ${o}/>
      <path d="M34 206 Q40 146 62 128 L54 206 Z M166 206 Q160 146 138 128 L146 206 Z" fill="${v.robe}" ${o}/>`;
    case 'challenger': return `<path d="M66 108 Q100 126 134 108 L128 132 Q100 146 72 132 Z" fill="#ff5a3c" ${o}/>
      <path d="M126 126 L146 168 L128 174 L116 136 Z" fill="#c22e18" ${o}/>`;
    case 'hound': return `<path d="M74 92 Q100 78 126 92 Q124 118 100 122 Q76 118 74 92 Z" fill="#2b1a10" ${o}/>
      <ellipse cx="100" cy="98" rx="10" ry="7" fill="#0b0e16"/><path d="M88 112 L94 124 L100 112 L106 124 L112 112" fill="#f4f1e6" ${o}/>`;
    case 'warden': return `<path d="M18 206 V132 Q18 118 34 114 L52 120 V160 Q52 190 34 206 Z" fill="#8a93a6" ${o}/><circle cx="35" cy="152" r="9" fill="${v.trim}" ${o}/>`;
    case 'duelist': return `<rect x="66" y="70" width="68" height="17" rx="8" fill="${v.trim}" ${o}/>`;
    case 'taxman': return `<circle cx="118" cy="80" r="13" fill="none" stroke="#ffc93c" stroke-width="4"/><path d="M128 90 Q140 118 128 140" fill="none" stroke="#ffc93c" stroke-width="3"/>`;
    case 'executioner': return `<path d="M78 62 H122 M78 78 H122 M86 54 V110 M100 54 V114 M114 54 V110" stroke="#e5e7eb" stroke-width="4"/>`;
    case 'acolyte': return `<path d="M100 30 Q116 52 100 66 Q84 52 100 30 Z" fill="${v.trim}" ${o}/>`;
    case 'cantor': return `<path d="M64 108 Q100 128 136 108 L132 128 Q100 144 68 128 Z" fill="${v.trim}" ${o}/>`;
    default: return '';
  }
}

/** A guardian portrait: arched backdrop, cloaked figure, glowing eyes, signature prop. */
export function portraitSVG(key, hue = '#ffb03c') {
  const v = VARIANTS[key] || VARIANTS.warden;
  const mirrorFace = v.gear === 'mirror';
  const boss = key === 'regent';
  return `<svg class="portrait${boss ? ' boss' : ''}" viewBox="0 0 200 210" role="img" aria-label="${key} portrait">
    <defs><radialGradient id="bg-${key}" cx="50%" cy="34%" r="75%">
      <stop offset="0%" stop-color="${hue}" stop-opacity="0.55"/><stop offset="100%" stop-color="#0b0e16" stop-opacity="0"/>
    </radialGradient></defs>
    <path d="M14 206 L14 84 Q14 8 100 8 Q186 8 186 84 L186 206 Z" fill="#141a2a" stroke="${hue}" stroke-width="${boss ? 5 : 3}"/>
    <path d="M14 206 L14 84 Q14 8 100 8 Q186 8 186 84 L186 206 Z" fill="url(#bg-${key})"/>
    ${boss ? `<path d="M22 206 L30 60 L44 118 L56 34 L70 104 L100 22 L130 104 L144 34 L156 118 L170 60 L178 206 Z" fill="#24102e" stroke="${hue}" stroke-width="3"/>` : ''}
    <path d="M38 206 Q44 128 78 106 L122 106 Q156 128 162 206 Z" fill="${v.robe}" stroke="#0b0e16" stroke-width="4"/>
    <path d="M78 106 L100 150 L122 106 L112 100 L100 122 L88 100 Z" fill="${v.trim}"/>
    <path d="M62 206 Q66 150 84 128 M138 206 Q134 150 116 128" stroke="#0b0e16" stroke-width="4" fill="none" opacity="0.45"/>
    ${mirrorFace ? '' : `<path d="M64 92 Q62 40 100 38 Q138 40 136 92 Q128 116 100 116 Q72 116 64 92 Z" fill="#10131f" stroke="#0b0e16" stroke-width="4"/>
    <ellipse cx="84" cy="80" rx="7" ry="5" fill="${hue}"/><ellipse cx="116" cy="80" rx="7" ry="5" fill="${hue}"/>
    ${key === 'regent' ? '<path d="M82 98 Q100 128 118 98 Q112 122 100 126 Q88 122 82 98 Z" fill="#b8b2a4" stroke="#0b0e16" stroke-width="3"/>' : key === 'hound' ? '' : `<path d="M86 100 Q100 106 114 100" stroke="${hue}" stroke-width="3" fill="none" opacity="0.8"/>`}`}
    ${silhouette(key, v, hue)}
    ${headgear(v.gear, v.trim)}
    ${prop(v.prop, v.trim)}
    <circle cx="34" cy="182" r="3" fill="${hue}" opacity="0.8"/><circle cx="166" cy="188" r="2.5" fill="${hue}" opacity="0.7"/>
    <circle cx="48" cy="52" r="2.5" fill="#fff" opacity="0.55"/><circle cx="154" cy="44" r="2" fill="#fff" opacity="0.5"/>
  </svg>`;
}
