// shots.js — deterministic staged states for screenshots (?shot=battle|map|deckbuild|ends).
// Each stage is a real game state built with the same logic a player reaches mid-run:
// a boss duel in progress, a half-climbed campaign map, a reward choice, both endings.

import { createRun, startBattle, makeRng } from './battle.js';

function midRun() {
  const run = createRun(7);
  run.hp = 54; run.maxHp = 72; run.gold = 186;
  run.deck = [
    { id: 'cinder-slash', up: true }, { id: 'pyre-brand', up: false }, { id: 'wildfire', up: false },
    { id: 'tide-lash', up: true }, { id: 'undertow', up: false }, { id: 'deep-breath', up: false },
    { id: 'thorn-strike', up: false }, { id: 'briar-wall', up: true }, { id: 'gilded-cut', up: false },
    { id: 'royal-decree', up: false }, { id: 'magma-fist', up: false }, { id: 'mist-veil', up: false },
    { id: 'sap-drain', up: false }, { id: 'golden-hour', up: false },
  ];
  run.relics = ['ember-heart', 'ashen-blade', 'thorn-crown'];
  run.cleared = ['n1', 'n2a', 'n3', 'n4', 'n5b', 'n6', 'n7a', 'n8', 'n9'];
  run.ledger = [
    { node: 'Ashen Gate', enemy: 'Gate Warden', result: 'WON', turns: 4 },
    { node: 'Kennels', enemy: 'Ash Hound', result: 'WON', turns: 5 },
    { node: 'Briar Yard', enemy: 'Thorn Duelist', result: 'WON', turns: 6 },
    { node: 'ELITE · Cinder Knight', enemy: 'Cinder Knight', result: 'WON', turns: 7 },
    { node: 'Court Smith · Upgrade', enemy: '—', result: 'UPGRADED Cinder Slash+', turns: 0 },
    { node: 'Treasury', enemy: 'Gilt Taxman', result: 'WON', turns: 5 },
    { node: 'Hall of Mirrors', enemy: 'Mirror Herald', result: 'WON', turns: 6 },
    { node: 'ELITE · Thorn Matriarch', enemy: 'Thorn Matriarch', result: 'WON', turns: 8 },
    { node: 'Ash Market · Shop', enemy: '—', result: 'BOUGHT Royal Decree', turns: 0 },
  ];
  run.stats = { turns: 41, damageDealt: 612, cardsPlayed: 96, duelsWon: 8, goldEarned: 540 };
  return run;
}

/** Cover shot: mid-combo against the boss — Cinder Slash+ is selected, so the real
 *  preview bar, targeting arc and countered NEXT card are all on screen. */
function stageBattle() {
  const run = midRun();
  run.cleared.push('n10');
  run.ledger.push({ node: 'Execution Yard', enemy: 'Court Executioner', result: 'WON', turns: 7 });
  const battle = startBattle(run, 'n11', makeRng(11));
  battle.enemyHp = 132; battle.enemyBlock = 0; battle.enemyStrength = 3;
  battle.burn = 3; battle.expose = 2; battle.weaken = 1;
  battle.turn = 6; battle.intentIndex = 3; // telegraphs the multi-hit flurry
  battle.energy = 3; battle.block = 9; battle.lastSuit = 'tide';
  battle.hand = [
    { id: 'wildfire', up: false }, { id: 'cinder-slash', up: true }, { id: 'briar-wall', up: true },
    { id: 'royal-decree', up: false }, { id: 'gilded-cut', up: false },
  ];
  battle.drawPile = battle.drawPile.slice(0, 5);
  battle.discard = [{ id: 'tide-lash', up: true }, { id: 'pyre-brand', up: false },
    { id: 'undertow', up: false }, { id: 'thorn-strike', up: false }];
  battle.log = [
    'Pyre Brand hits for 8. Enemy gains 3 Burn (now 3).',
    'Briar Wall+: +14 Block.',
    'Tide → Ember surge armed: play Ember for +5.',
  ];
  // Selected through the same state a click/hover sets: preview math reads
  // 12 base +5 Tide→Ember surge +2 Ashen Blade = 19 ×1.5 Expose = 29 DMG.
  return { screen: 'battle', run, battle, selected: 1 };
}

function stageMap() {
  const run = midRun();
  run.cleared = ['n1', 'n2a', 'n3', 'n4', 'n5b'];
  run.ledger = run.ledger.slice(0, 5);
  run.hp = 61; run.gold = 142;
  // A returning champion on a fresh climb: the Endless Court record (unlocked
  // by felling the Regent last run, best depth 7) rides in the saved build.
  run.endless = { unlocked: true, bestDepth: 7, depth: 0, active: false, entryHp: null };
  return { screen: 'map', run, hasSave: true };
}

function stageDeckbuild() {
  const run = midRun();
  return {
    screen: 'reward', run,
    reward: {
      gold: 84,
      cards: [{ id: 'drown-the-court', up: false }, { id: 'crownfall', up: false }, { id: 'executioners-vine', up: false }],
      relic: { id: 'combo-locket', name: 'Combo Locket', icon: '♥', text: 'Suit combos deal +3 more.' },
    },
  };
}

function stageEnds() {
  const run = midRun();
  run.hp = 31; run.gold = 248;
  run.cleared = ['n1', 'n2a', 'n3', 'n4', 'n5b', 'n6', 'n7a', 'n8', 'n9', 'n10', 'n11'];
  run.ledger.push(
    { node: 'Execution Yard', enemy: 'Court Executioner', result: 'WON', turns: 7 },
    { node: 'First attempt · Throne', enemy: 'The Ashen Regent', result: 'DEFEAT', turns: 6 },
    { node: 'BOSS · The Ashen Regent', enemy: 'The Ashen Regent', result: 'WON', turns: 9 },
  );
  run.relics = ['ember-heart', 'ashen-blade', 'thorn-crown', 'combo-locket'];
  run.stats = { turns: 57, damageDealt: 934, cardsPlayed: 131, duelsWon: 9, goldEarned: 812 };
  return { screen: 'ends', run };
}

export function stageShot(name) {
  switch (name) {
    case 'battle': return stageBattle();
    case 'map': return stageMap();
    case 'deckbuild': return stageDeckbuild();
    case 'ends': return stageEnds();
    case 'victory': return stageEnds();
    default: return null;
  }
}
