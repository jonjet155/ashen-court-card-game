// cards.js — card catalogue: four suit schools, each with its own colour AND shape,
// plus the relic pool. Pure data + small lookup helpers; no DOM, no battle state.

export const SUITS = {
  ember: { name: 'Ember', shape: 'triangle', color: '#ff5a3c', dark: '#7a1e10', motto: 'Burn them down' },
  tide:  { name: 'Tide',  shape: 'circle',   color: '#38b6ff', dark: '#0d4a73', motto: 'Flow, then strike' },
  thorn: { name: 'Thorn', shape: 'diamond',  color: '#4ade80', dark: '#14532d', motto: 'Bleed and endure' },
  gilt:  { name: 'Gilt',  shape: 'star',     color: '#ffc93c', dark: '#7a5410', motto: 'Gold buys tempo' },
};

// Field guide: dmg / block / draw / energy / heal are flat numbers.
// burn = damage at end of each enemy turn, weaken = enemy attacks deal 25% less,
// expose = enemy takes +50% damage. `up` overrides fields for the upgraded (+) version.
export const CARDS = [
  // ---- Ember (triangle, red): raw damage and Burn ----
  { id:'cinder-slash', name:'Cinder Slash', suit:'ember', cost:1, type:'Attack', dmg:8,  text:'Deal 8 damage.', up:{ dmg:12, text:'Deal 12 damage.' } },
  { id:'ash-jab',      name:'Ash Jab',      suit:'ember', cost:0, type:'Attack', dmg:4,  text:'Deal 4 damage.', up:{ dmg:7, text:'Deal 7 damage.' } },
  { id:'pyre-brand',   name:'Pyre Brand',   suit:'ember', cost:1, type:'Attack', dmg:5, burn:3, text:'Deal 5. Apply 3 Burn.', up:{ dmg:7, burn:5, text:'Deal 7. Apply 5 Burn.' } },
  { id:'wildfire',     name:'Wildfire',     suit:'ember', cost:2, type:'Attack', dmg:10, burn:4, text:'Deal 10. Apply 4 Burn.', up:{ dmg:14, burn:6, text:'Deal 14. Apply 6 Burn.' } },
  { id:'ember-guard',  name:'Ember Guard',  suit:'ember', cost:1, type:'Skill', block:7, burn:2, text:'Gain 7 Block. Apply 2 Burn.', up:{ block:10, burn:3, text:'Gain 10 Block. Apply 3 Burn.' } },
  { id:'forge-heart',  name:'Forge Heart',  suit:'ember', cost:1, type:'Skill', energy:1, draw:1, text:'Gain 1 Energy. Draw 1.', up:{ energy:2, draw:1, text:'Gain 2 Energy. Draw 1.' } },
  { id:'magma-fist',   name:'Magma Fist',   suit:'ember', cost:2, type:'Attack', dmg:16, text:'Deal 16 damage.', up:{ dmg:22, text:'Deal 22 damage.' } },
  { id:'phoenix-rise', name:'Phoenix Rise', suit:'ember', cost:2, type:'Skill', heal:8, block:6, text:'Heal 8. Gain 6 Block.', up:{ heal:13, block:9, text:'Heal 13. Gain 9 Block.' } },
  { id:'spark-chain',  name:'Spark Chain',  suit:'ember', cost:1, type:'Attack', dmg:6, draw:1, text:'Deal 6. Draw 1.', up:{ dmg:9, draw:1, text:'Deal 9. Draw 1.' } },

  // ---- Tide (circle, blue): draw, Expose, flow into Ember ----
  { id:'tide-lash',    name:'Tide Lash',    suit:'tide', cost:1, type:'Attack', dmg:7, expose:1, text:'Deal 7. Apply 1 Expose.', up:{ dmg:10, expose:2, text:'Deal 10. Apply 2 Expose.' } },
  { id:'undertow',     name:'Undertow',     suit:'tide', cost:1, type:'Skill', block:8, draw:1, text:'Gain 8 Block. Draw 1.', up:{ block:11, draw:1, text:'Gain 11 Block. Draw 1.' } },
  { id:'deep-breath',  name:'Deep Breath',  suit:'tide', cost:0, type:'Skill', draw:2, text:'Draw 2 cards.', up:{ draw:3, text:'Draw 3 cards.' } },
  { id:'floodgate',    name:'Floodgate',    suit:'tide', cost:2, type:'Attack', dmg:13, draw:1, text:'Deal 13. Draw 1.', up:{ dmg:18, draw:2, text:'Deal 18. Draw 2.' } },
  { id:'mist-veil',    name:'Mist Veil',    suit:'tide', cost:1, type:'Skill', block:6, weaken:1, text:'Gain 6 Block. Apply 1 Weaken.', up:{ block:9, weaken:2, text:'Gain 9 Block. Apply 2 Weaken.' } },
  { id:'riptide',      name:'Riptide',      suit:'tide', cost:1, type:'Attack', dmg:9, text:'Deal 9. +4 after a Tide card.', comboSame:4, up:{ dmg:12, comboSame:6, text:'Deal 12. +6 after a Tide card.' } },
  { id:'still-water',  name:'Still Water',  suit:'tide', cost:1, type:'Skill', heal:6, draw:1, text:'Heal 6. Draw 1.', up:{ heal:10, draw:1, text:'Heal 10. Draw 1.' } },
  { id:'drown-the-court', name:'Drown the Court', suit:'tide', cost:3, type:'Attack', dmg:20, expose:2, text:'Deal 20. Apply 2 Expose.', up:{ dmg:27, expose:3, text:'Deal 27. Apply 3 Expose.' } },
  { id:'foam-step',    name:'Foam Step',    suit:'tide', cost:0, type:'Skill', block:4, text:'Gain 4 Block.', up:{ block:7, text:'Gain 7 Block.' } },

  // ---- Thorn (diamond, green): block, Weaken, grind ----
  { id:'thorn-strike', name:'Thorn Strike', suit:'thorn', cost:1, type:'Attack', dmg:7, weaken:1, text:'Deal 7. Apply 1 Weaken.', up:{ dmg:10, weaken:2, text:'Deal 10. Apply 2 Weaken.' } },
  { id:'briar-wall',   name:'Briar Wall',   suit:'thorn', cost:1, type:'Skill', block:10, text:'Gain 10 Block.', up:{ block:14, text:'Gain 14 Block.' } },
  { id:'sap-drain',    name:'Sap Drain',    suit:'thorn', cost:1, type:'Attack', dmg:6, heal:4, text:'Deal 6. Heal 4.', up:{ dmg:9, heal:6, text:'Deal 9. Heal 6.' } },
  { id:'venom-thorn',  name:'Venom Thorn',  suit:'thorn', cost:1, type:'Attack', dmg:5, burn:2, weaken:1, text:'Deal 5. 2 Burn, 1 Weaken.', up:{ dmg:8, burn:3, weaken:1, text:'Deal 8. 3 Burn, 1 Weaken.' } },
  { id:'rooted-stance',name:'Rooted Stance',suit:'thorn', cost:2, type:'Skill', block:16, text:'Gain 16 Block.', up:{ block:22, text:'Gain 22 Block.' } },
  { id:'rose-thorns',  name:'Rose of Thorns',suit:'thorn', cost:2, type:'Attack', dmg:12, block:6, text:'Deal 12. Gain 6 Block.', up:{ dmg:16, block:9, text:'Deal 16. Gain 9 Block.' } },
  { id:'overgrow',     name:'Overgrow',     suit:'thorn', cost:1, type:'Skill', block:5, draw:1, heal:3, text:'5 Block. Draw 1. Heal 3.', up:{ block:8, draw:1, heal:5, text:'8 Block. Draw 1. Heal 5.' } },
  { id:'executioners-vine', name:'Vine Headsman', suit:'thorn', cost:2, type:'Attack', dmg:15, weaken:2, text:'Deal 15. Apply 2 Weaken.', up:{ dmg:20, weaken:3, text:'Deal 20. Apply 3 Weaken.' } },
  { id:'seed-bomb',    name:'Seed Bomb',    suit:'thorn', cost:0, type:'Attack', dmg:3, burn:2, text:'Deal 3. Apply 2 Burn.', up:{ dmg:5, burn:3, text:'Deal 5. Apply 3 Burn.' } },

  // ---- Gilt (star, gold): energy, gold, tempo ----
  { id:'gilded-cut',   name:'Gilded Cut',   suit:'gilt', cost:1, type:'Attack', dmg:8, gold:4, text:'Deal 8. Gain 4 gold.', up:{ dmg:11, gold:7, text:'Deal 11. Gain 7 gold.' } },
  { id:'coin-shield',  name:'Coin Shield',  suit:'gilt', cost:1, type:'Skill', block:8, gold:3, text:'Gain 8 Block, 3 gold.', up:{ block:11, gold:5, text:'Gain 11 Block, 5 gold.' } },
  { id:'royal-decree', name:'Royal Decree', suit:'gilt', cost:2, type:'Skill', draw:3, energy:1, text:'Draw 3. Gain 1 Energy.', up:{ draw:3, energy:2, text:'Draw 3. Gain 2 Energy.' } },
  { id:'bribe',        name:'Bribe the Guard', suit:'gilt', cost:1, type:'Skill', weaken:2, expose:1, text:'Apply 2 Weaken, 1 Expose.', up:{ weaken:3, expose:2, text:'Apply 3 Weaken, 2 Expose.' } },
  { id:'golden-hour',  name:'Golden Hour',  suit:'gilt', cost:1, type:'Skill', energy:2, text:'Gain 2 Energy.', up:{ energy:2, draw:1, text:'Gain 2 Energy. Draw 1.' } },
  { id:'crownfall',    name:'Crownfall',    suit:'gilt', cost:3, type:'Attack', dmg:24, text:'Deal 24 damage.', up:{ dmg:32, text:'Deal 32 damage.' } },
  { id:'tax-collector',name:'Tax Collector',suit:'gilt', cost:1, type:'Attack', dmg:6, gold:8, text:'Deal 6. Gain 8 gold.', up:{ dmg:8, gold:12, text:'Deal 8. Gain 12 gold.' } },
  { id:'velvet-glove', name:'Velvet Glove', suit:'gilt', cost:0, type:'Skill', block:3, draw:1, text:'Gain 3 Block. Draw 1.', up:{ block:5, draw:1, text:'Gain 5 Block. Draw 1.' } },
  { id:'usurpers-pact',name:"Usurper's Pact",suit:'gilt', cost:1, type:'Skill', dmgSelf:3, energy:2, draw:1, text:'Lose 3 HP. +2 Energy, draw 1.', up:{ dmgSelf:2, energy:2, draw:2, text:'Lose 2 HP. +2 Energy, draw 2.' } },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

/** Resolve a deck entry {id, up} into full stats (upgraded fields merged in). */
export function resolveCard(entry) {
  const base = CARD_BY_ID[entry.id];
  if (!base) throw new Error(`unknown card ${entry.id}`);
  if (!entry.up) return { ...base, up: false };
  const { up, ...rest } = base;
  return { ...rest, ...up, up: true, name: `${base.name}+` };
}

/** The 10-card starter deck: two suits to teach combos from turn one. */
export function starterDeck() {
  return ['cinder-slash','cinder-slash','ash-jab','pyre-brand','ember-guard',
          'tide-lash','undertow','foam-step','thorn-strike','briar-wall']
    .map((id) => ({ id, up: false }));
}

export const RELICS = [
  { id:'ember-heart',  name:'Ember Heart',   icon:'▲', text:'+1 Energy on turn 1 of each duel.' },
  { id:'tide-pearl',   name:'Tide Pearl',    icon:'●', text:'Draw +1 card each turn.' },
  { id:'thorn-crown',  name:'Thorn Crown',   icon:'◆', text:'Start each duel with 8 Block.' },
  { id:'gilt-seal',    name:'Gilt Seal',     icon:'★', text:'+40% gold from duels.' },
  { id:'ashen-blade',  name:'Ashen Blade',   icon:'†', text:'Attacks deal +2 damage.' },
  { id:'court-mirror', name:'Court Mirror',  icon:'◐', text:'First hit each duel is halved.' },
  { id:'phoenix-feather', name:'Phoenix Feather', icon:'❋', text:'Heal 6 after every duel.' },
  { id:'iron-fan',     name:'Iron Fan',      icon:'✦', text:'Block cards give +3 Block.' },
  { id:'burning-oath', name:'Burning Oath',  icon:'♨', text:'Burn ticks for +2.' },
  { id:'deep-pockets', name:'Deep Pockets',  icon:'⬢', text:'+60 gold now, shop prices −20%.' },
  { id:'regents-key',  name:"Regent's Key",  icon:'⚷', text:'+12 Max HP and heal 12.' },
  { id:'combo-locket', name:'Combo Locket',  icon:'♥', text:'Suit combos deal +3 more.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

/** Three distinct reward cards, weighted toward suits already in the deck. */
export function rollRewardCards(rng, deck) {
  const owned = new Set(deck.map((d) => CARD_BY_ID[d.id].suit));
  const pool = CARDS.filter((c) => !['cinder-slash','foam-step'].includes(c.id));
  const picks = [];
  while (picks.length < 3) {
    const c = pool[Math.floor(rng() * pool.length)];
    if (picks.includes(c)) continue;
    if (!owned.has(c.suit) && rng() < 0.45) continue; // favour a coherent build
    picks.push(c);
  }
  return picks.map((c) => ({ id: c.id, up: false }));
}

export function rollRelic(rng, ownedIds) {
  const pool = RELICS.filter((r) => !ownedIds.includes(r.id));
  return pool.length ? pool[Math.floor(rng() * pool.length)] : null;
}
