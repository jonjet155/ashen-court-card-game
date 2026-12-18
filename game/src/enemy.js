// enemy.js — court guardians and their telegraphed intent patterns.
// Intent kinds: attack (damage), block (gain block), buff (+strength), debuff (player Weaken),
// burn (player takes burn ticks), multi (several small hits). The player always sees the
// next intent before committing cards — counter-play is the core decision.

export const ENEMIES = {
  'gate-warden': { name:'Gate Warden', title:'Keeper of the Ashen Gate', hp:46, portrait:'warden', hue:'#8a93a6',
    pattern:[{kind:'attack',amt:7},{kind:'block',amt:8},{kind:'attack',amt:9},{kind:'buff',amt:2}] },
  'ash-hound': { name:'Ash Hound', title:'The Regent\'s hunting beast', hp:52, portrait:'hound', hue:'#ff7a4d',
    pattern:[{kind:'multi',amt:4,hits:2},{kind:'attack',amt:8},{kind:'burn',amt:2},{kind:'multi',amt:4,hits:3}] },
  'tide-acolyte': { name:'Tide Acolyte', title:'Priest of the Drowned Court', hp:50, portrait:'acolyte', hue:'#38b6ff',
    pattern:[{kind:'debuff',amt:1},{kind:'attack',amt:8},{kind:'block',amt:10},{kind:'attack',amt:11}] },
  'thorn-duelist': { name:'Thorn Duelist', title:'Champion of the Briar Yard', hp:70, portrait:'duelist', hue:'#4ade80',
    pattern:[{kind:'attack',amt:10},{kind:'attack',amt:7},{kind:'block',amt:9},{kind:'buff',amt:2},{kind:'attack',amt:13}] },
  'cinder-knight': { name:'Cinder Knight', title:'ELITE — Blade of the First Fire', hp:110, portrait:'knight', hue:'#ff5a3c', elite:true,
    pattern:[{kind:'attack',amt:12},{kind:'burn',amt:3},{kind:'block',amt:14},{kind:'attack',amt:16},{kind:'buff',amt:3}] },
  'gilt-taxman': { name:'Gilt Taxman', title:'He collects in blood or coin', hp:80, portrait:'taxman', hue:'#ffc93c',
    pattern:[{kind:'attack',amt:9},{kind:'debuff',amt:1},{kind:'attack',amt:12},{kind:'block',amt:12}] },
  'mirror-herald': { name:'Mirror Herald', title:'It wears your face', hp:86, portrait:'herald', hue:'#c9b8ff',
    pattern:[{kind:'block',amt:14},{kind:'attack',amt:11},{kind:'multi',amt:5,hits:2},{kind:'buff',amt:2}] },
  'drowned-cantor': { name:'Drowned Cantor', title:'Singer of the Sunken Chapel', hp:88, portrait:'cantor', hue:'#2dd4bf',
    pattern:[{kind:'debuff',amt:2},{kind:'attack',amt:12},{kind:'burn',amt:2},{kind:'attack',amt:15}] },
  'thorn-matriarch': { name:'Thorn Matriarch', title:'ELITE — Mother of the Briar Court', hp:134, portrait:'matriarch', hue:'#22c55e', elite:true,
    pattern:[{kind:'attack',amt:13},{kind:'block',amt:16},{kind:'multi',amt:6,hits:2},{kind:'debuff',amt:1},{kind:'attack',amt:18}] },
  'court-executioner': { name:'Court Executioner', title:'The axe remembers every name', hp:120, portrait:'executioner', hue:'#e5e7eb',
    pattern:[{kind:'buff',amt:3},{kind:'attack',amt:14},{kind:'attack',amt:10},{kind:'block',amt:12},{kind:'attack',amt:19}] },
  'ashen-regent': { name:'The Ashen Regent', title:'BOSS — Usurper of the Ember Throne', hp:196, portrait:'regent', hue:'#ffb03c', boss:true,
    pattern:[{kind:'attack',amt:13},{kind:'block',amt:16},{kind:'burn',amt:3},{kind:'multi',amt:6,hits:2},{kind:'buff',amt:3}],
    // Phase 2 below half HP: faster, heavier, no mercy.
    pattern2:[{kind:'attack',amt:17},{kind:'debuff',amt:1},{kind:'multi',amt:7,hits:3},{kind:'attack',amt:21},{kind:'block',amt:18}] },
};

export const INTENT_META = {
  attack: { icon:'⚔', label:'Attack', color:'#ff6b5e' },
  multi:  { icon:'⚔⚔', label:'Flurry', color:'#ff6b5e' },
  block:  { icon:'▣', label:'Block', color:'#7dd3fc' },
  buff:   { icon:'▲', label:'Strength', color:'#ffc93c' },
  debuff: { icon:'▼', label:'Weaken you', color:'#c9b8ff' },
  burn:   { icon:'♨', label:'Burn you', color:'#ff9a3c' },
};

/** The intent the enemy will perform at end of turn — shown to the player all turn. */
export function telegraphIntent(enemyId, turnIndex, enemyHp, enemyMaxHp) {
  const e = ENEMIES[enemyId];
  const phase2 = e.pattern2 && enemyHp <= enemyMaxHp / 2;
  const pattern = phase2 ? e.pattern2 : e.pattern;
  const raw = pattern[turnIndex % pattern.length];
  return { ...raw, phase2: !!phase2 };
}

/**
 * The enemy's hand, scouted: the next two intents are face-up cards the player can
 * read (name, suit, cost, value) before committing; the rest of the hand stays
 * face-down. These are the exact cards the enemy plays on the coming turns.
 */
const INTENT_CARD = {
  attack: { name: 'Ashen Strike', suit: 'ember', cost: 1, label: 'DMG' },
  multi:  { name: 'Flurry of Ash', suit: 'ember', cost: 2, label: 'DMG' },
  block:  { name: 'Court Guard', suit: 'thorn', cost: 1, label: 'BLOCK' },
  buff:   { name: 'Court Edict', suit: 'gilt', cost: 2, label: 'STR' },
  debuff: { name: 'Withering Decree', suit: 'thorn', cost: 1, label: 'WEAKEN' },
  burn:   { name: 'Cinder Brand', suit: 'ember', cost: 1, label: 'BURN' },
};

export function intentCard(intent, strength = 0, when = 'NEXT', weaken = 0) {
  const meta = INTENT_CARD[intent.kind];
  // Weaken already on the enemy cuts its attacks by 25% — the scouted card shows
  // the number that will actually land, not the unweakened print value.
  const hit = weaken > 0 ? Math.floor((intent.amt + strength) * 0.75) : intent.amt + strength;
  const weakenedNote = weaken > 0 && (intent.kind === 'attack' || intent.kind === 'multi') ? ' (Weakened)' : '';
  let headline; let text;
  if (intent.kind === 'attack') { headline = `${hit}`; text = `Deal ${hit} to you.${weakenedNote}`; }
  else if (intent.kind === 'multi') { headline = `${intent.hits}×${hit}`; text = `${hit} dmg ×${intent.hits}.${weakenedNote}`; }
  else if (intent.kind === 'block') { headline = `${intent.amt}`; text = `Gain ${intent.amt} Block.`; }
  else if (intent.kind === 'buff') { headline = `+${intent.amt}`; text = `Gain +${intent.amt} STR.`; }
  else if (intent.kind === 'debuff') { headline = `${intent.amt}`; text = `Weaken you ${intent.amt}.`; }
  else { headline = `${intent.amt}`; text = `Apply ${intent.amt} Burn to you.`; }
  return { ...meta, headline, text, when, kind: intent.kind };
}

/**
 * Rival Captains: six named rivals who stalk the Endless Court — every third
 * depth (3, 6, 9, …) is a captain duel. Each fights with a guardian's intent
 * pattern and silhouette, +15% HP, and one unique trait that battle.js
 * enforces for real (the trait text below is the rule, printed in-game).
 */
export const CAPTAINS = [
  { id:'brannock', name:'Captain Brannock', title:'RIVAL CAPTAIN — the Iron Aegis', base:'cinder-knight',
    hue:'#ff8a5c', trait:'aegis', traitName:'Aegis',
    traitText:'Aegis: starts with 12 Block, gains 6 Block each turn.' },
  { id:'sable', name:'Captain Sable', title:'RIVAL CAPTAIN — the Emberbrand', base:'ash-hound',
    hue:'#ff5a3c', trait:'emberbrand', traitName:'Emberbrand',
    traitText:'Emberbrand: you start Burning 2 and catch +1 Burn each turn.' },
  { id:'odo', name:'Captain Odo', title:'RIVAL CAPTAIN — the Gilt Tax', base:'gilt-taxman',
    hue:'#ffc93c', trait:'gilt-tax', traitName:'Gilt Tax',
    traitText:'Gilt Tax: steals 8 of your gold at the end of each turn.' },
  { id:'yara', name:'Captain Yara', title:'RIVAL CAPTAIN — the Thornveil', base:'thorn-matriarch',
    hue:'#4ade80', trait:'thorns', traitName:'Thorns',
    traitText:'Thorns: every card that wounds her deals 2 back to you.' },
  { id:'corvin', name:'Captain Corvin', title:'RIVAL CAPTAIN — the Combo Mirror', base:'mirror-herald',
    hue:'#c9b8ff', trait:'combo-mirror', traitName:'Combo Mirror',
    traitText:'Combo Mirror: gains +1 Strength whenever you chain a suit combo.' },
  { id:'asha', name:'Captain Asha', title:"RIVAL CAPTAIN — the Regent's Heir", base:'ashen-regent',
    hue:'#ffb03c', trait:'enrage', traitName:'Enrage',
    traitText:'Enrage: below half HP she gains +3 Strength, once.' },
];

export const CAPTAIN_BY_ID = Object.fromEntries(CAPTAINS.map((c) => [c.id, c]));

/** The captain waiting at a depth, or null on ordinary guardian depths. */
export function captainForDepth(depth) {
  if (!depth || depth % 3 !== 0) return null;
  return CAPTAINS[(depth / 3 - 1) % CAPTAINS.length];
}

export function describeIntent(intent, strength = 0, weaken = 0) {
  const meta = INTENT_META[intent.kind];
  const hit = weaken > 0 ? Math.floor((intent.amt + strength) * 0.75) : intent.amt + strength;
  if (intent.kind === 'attack') return `${meta.icon} Attack ${hit}`;
  if (intent.kind === 'multi') return `${meta.icon} ${intent.hits}×${hit}`;
  if (intent.kind === 'block') return `${meta.icon} Block ${intent.amt}`;
  if (intent.kind === 'buff') return `${meta.icon} +${intent.amt} Strength`;
  if (intent.kind === 'debuff') return `${meta.icon} Weaken you ${intent.amt}`;
  if (intent.kind === 'burn') return `${meta.icon} Burn you ${intent.amt}`;
  return meta.label;
}
