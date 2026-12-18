// battle.js — pure game logic: run creation, duels, card resolution, enemy turns,
// rewards, shop/rest/smith outcomes. No DOM here; render.js draws what this computes,
// and the same functions are exercised headlessly in tests.

import { starterDeck, resolveCard, rollRewardCards, rollRelic, RELIC_BY_ID } from './cards.js';
import { ENEMIES, CAPTAIN_BY_ID, captainForDepth, telegraphIntent, describeIntent, intentCard } from './enemy.js';
import { NODE_BY_ID } from './campaign.js';

/** Deterministic RNG (mulberry32) so ?seed= and screenshot staging are reproducible. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(rng, arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createRun(seed = 1) {
  return {
    seed, hp: 72, maxHp: 72, gold: 60,
    deck: starterDeck(), relics: [],
    cleared: [], ledger: [],
    stats: { turns: 0, damageDealt: 0, cardsPlayed: 0, duelsWon: 0, goldEarned: 0 },
    // Endless Court record: lives inside the saved build, survives new runs.
    endless: { unlocked: false, bestDepth: 0, depth: 0, active: false, entryHp: null },
  };
}

/** Normalise the endless record on runs saved before the mode existed. */
export function ensureEndless(run) {
  if (!run.endless || typeof run.endless !== 'object') {
    run.endless = { unlocked: false, bestDepth: 0, depth: 0, active: false, entryHp: null };
  }
  const e = run.endless;
  e.unlocked = !!e.unlocked || run.cleared.includes('n11');
  e.bestDepth = Math.max(0, Math.floor(e.bestDepth) || 0);
  e.depth = Math.max(0, Math.floor(e.depth) || 0);
  e.active = !!e.active;
  return e;
}

function hasRelic(run, id) { return run.relics.includes(id); }

export function gainRelic(run, relicId) {
  if (!relicId || hasRelic(run, relicId)) return;
  run.relics.push(relicId);
  if (relicId === 'regents-key') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  if (relicId === 'deep-pockets') run.gold += 60;
}

function makeBattle(run, { nodeId, enemyId, enemyHp, enemyStrength, log, endlessDepth = null, captain = null }, rng) {
  const battle = {
    nodeId, enemyId, endlessDepth, captainId: captain?.id || null, enraged: false,
    enemyHp, enemyMaxHp: enemyHp,
    enemyBlock: captain?.trait === 'aegis' ? 12 : 0, enemyStrength,
    burn: 0, weaken: 0, expose: 0,
    hand: [], drawPile: shuffle(rng, run.deck.map((d) => ({ ...d }))), discard: [],
    energy: 3, maxEnergy: 3,
    block: hasRelic(run, 'thorn-crown') ? 8 : 0,
    playerWeaken: 0, playerBurn: captain?.trait === 'emberbrand' ? 2 : 0, mirrorUsed: false,
    turn: 1, lastSuit: null, intentIndex: 0,
    log: [log],
    floaters: [], shakeEnemy: false, shakePlayer: false, over: null,
  };
  if (hasRelic(run, 'ember-heart')) battle.energy += 1;
  drawCards(run, battle, 5 + (hasRelic(run, 'tide-pearl') ? 1 : 0), rng);
  return battle;
}

/** Start a duel at a campaign node. Returns the battle state render.js displays. */
export function startBattle(run, nodeId, rng) {
  const node = NODE_BY_ID[nodeId];
  const enemy = ENEMIES[node.enemy];
  return makeBattle(run, {
    nodeId, enemyId: node.enemy, enemyHp: enemy.hp, enemyStrength: 0,
    log: `${enemy.name} blocks the way. ${enemy.title}.`,
  }, rng);
}

/* ---------------- Endless Court ----------------
 * Unlocked by felling the Ashen Regent. Duel forever with the saved build:
 * guardians return in campaign order, each depth scaling them up. The exact
 * rules the title panel prints — implemented here, nowhere else:
 *   enemy HP +18% per depth past the first, +1 Strength every 2 depths,
 *   heal 30% of max HP and gain gold after each win, fall = run over and
 *   the deepest depth reached is recorded as the best depth. */

export const ENDLESS_POOL = [
  'gate-warden', 'ash-hound', 'tide-acolyte', 'thorn-duelist', 'gilt-taxman',
  'mirror-herald', 'drowned-cantor', 'cinder-knight', 'thorn-matriarch',
  'court-executioner', 'ashen-regent',
];

export function endlessScaling(depth) {
  const d = Math.max(1, Math.floor(depth) || 1);
  return { hpMul: 1 + 0.18 * (d - 1), strength: Math.floor((d - 1) / 2) };
}

export function endlessEnemyForDepth(depth) {
  const d = Math.max(1, Math.floor(depth) || 1);
  const { hpMul, strength } = endlessScaling(d);
  const captain = captainForDepth(d);
  if (captain) {
    // Rival Captain duel: the captain's guardian pattern, +15% HP on top of scaling.
    return {
      enemyId: captain.base, captain,
      hp: Math.round(ENEMIES[captain.base].hp * 1.15 * hpMul), strength,
    };
  }
  const enemyId = ENDLESS_POOL[(d - 1) % ENDLESS_POOL.length];
  return { enemyId, captain: null, hp: Math.round(ENEMIES[enemyId].hp * hpMul), strength };
}

/**
 * Enter the Endless Court at depth 1, at full HP with the current deck and
 * relics. Campaign progress is untouched: the HP held on entry is restored
 * when the endless run ends. Returns the first battle, or null while locked.
 */
export function enterEndless(run, rng) {
  const e = ensureEndless(run);
  if (!e.unlocked) return null;
  e.active = true;
  e.depth = 0;
  e.entryHp = Math.max(1, run.hp);
  run.hp = run.maxHp;
  return nextEndlessBattle(run, rng);
}

/** Advance one depth and deal that duel. */
export function nextEndlessBattle(run, rng) {
  const e = ensureEndless(run);
  e.depth += 1;
  e.bestDepth = Math.max(e.bestDepth, e.depth);
  const { enemyId, hp, strength, captain } = endlessEnemyForDepth(e.depth);
  const enemy = ENEMIES[enemyId];
  return makeBattle(run, {
    nodeId: 'endless', enemyId, enemyHp: hp, enemyStrength: strength,
    endlessDepth: e.depth, captain,
    log: captain
      ? `Endless Court · Depth ${e.depth}: ${captain.name} bars the way — ${hp} HP. ${captain.traitText}`
      : `Endless Court · Depth ${e.depth}: ${enemy.name} returns — ${hp} HP`
        + `${strength ? `, +${strength} Strength` : ''}. Best depth ${e.bestDepth}.`,
  }, rng);
}

/** Settle a won endless duel: gold, the 30% heal, record kept. Caller deals next depth. */
export function settleEndlessVictory(run, battle) {
  const e = ensureEndless(run);
  const gold = 30 + 10 * battle.endlessDepth;
  run.gold += gold;
  run.stats.goldEarned += gold;
  const healed = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * 0.30));
  run.hp += healed;
  e.bestDepth = Math.max(e.bestDepth, battle.endlessDepth);
  return { depth: battle.endlessDepth, gold, healed, bestDepth: e.bestDepth };
}

/** Settle a fall in the Endless Court: record the depth, restore entry HP. */
export function settleEndlessDefeat(run, battle) {
  const e = ensureEndless(run);
  const depth = battle.endlessDepth;
  e.bestDepth = Math.max(e.bestDepth, depth);
  e.active = false;
  e.depth = 0;
  run.hp = e.entryHp != null ? Math.min(run.maxHp, e.entryHp) : run.maxHp;
  e.entryHp = null;
  return { depth, bestDepth: e.bestDepth };
}

export function currentIntent(battle) {
  return telegraphIntent(battle.enemyId, battle.intentIndex, battle.enemyHp, battle.enemyMaxHp);
}

/** Two face-up cards from the enemy's hand: what it plays next turn, and the turn after. */
export function revealedEnemyCards(battle) {
  return [0, 1].map((offset) => intentCard(
    telegraphIntent(battle.enemyId, battle.intentIndex + offset, battle.enemyHp, battle.enemyMaxHp),
    battle.enemyStrength,
    offset === 0 ? 'NEXT' : 'THEN',
    // Weaken decays after the NEXT intent resolves, so THEN sees one stack less.
    Math.max(0, battle.weaken - offset),
  ));
}

export function drawCards(run, battle, count, rng) {
  for (let i = 0; i < count; i++) {
    if (battle.drawPile.length === 0) {
      if (battle.discard.length === 0) return;
      battle.drawPile = shuffle(rng, battle.discard);
      battle.discard = [];
      battle.log.push('Discard reshuffled into the deck.');
    }
    battle.hand.push(battle.drawPile.pop());
  }
}

/**
 * Suit combo rule — the heart of deckbuilding here:
 * playing a different suit than your previous card grants Court Combo
 * (+3 damage or +3 Block), and Tide flowing into Ember hits even harder (+5).
 * Riptide-style cards instead reward repeating their own suit.
 */
export function comboBonus(battle, card) {
  if (!battle.lastSuit) return { dmg: 0, block: 0, label: null };
  if (card.comboSame && battle.lastSuit === card.suit) {
    return { dmg: card.comboSame, block: 0, label: `Same-suit flow +${card.comboSame}` };
  }
  if (battle.lastSuit !== card.suit) {
    if (battle.lastSuit === 'tide' && card.suit === 'ember') {
      return { dmg: card.dmg ? 5 : 0, block: card.dmg ? 0 : 3, label: 'Tide → Ember surge +5' };
    }
    return { dmg: card.dmg ? 3 : 0, block: card.dmg ? 0 : 3, label: 'Court Combo +3' };
  }
  return { dmg: 0, block: 0, label: null };
}

/**
 * Preview hand[index] without mutating anything: the exact math playCard will
 * apply — base, suit combo, relic bonuses, Expose multiplier, enemy Block —
 * plus what the card does to the scouted NEXT intent (Weaken cuts it, Block
 * covers it, lethal ends the duel before it fires). Render shows this; the
 * bot test asserts preview == outcome for every card in varied states.
 */
export function previewCard(run, battle, index) {
  const entry = battle.hand[index];
  if (!entry) return null;
  const card = resolveCard(entry);
  const combo = comboBonus(battle, card);
  const locket = hasRelic(run, 'combo-locket') && combo.label ? 3 : 0;
  const blade = card.dmg && hasRelic(run, 'ashen-blade') ? 2 : 0;
  const subtotal = card.dmg ? card.dmg + combo.dmg + locket + blade : 0;
  const gross = battle.expose > 0 ? Math.round(subtotal * 1.5) : subtotal;
  const blockedByEnemy = Math.min(battle.enemyBlock, gross);
  const dealt = gross - blockedByEnemy;
  const comboBlock = !card.dmg && combo.block ? combo.block + locket : 0;
  const fan = card.block && hasRelic(run, 'iron-fan') ? 3 : 0;
  const blockGain = (card.block || 0) + fan + comboBlock;
  const weakenAfter = battle.weaken + (card.weaken || 0);
  const intent = currentIntent(battle);
  const hits = intent.kind === 'multi' ? intent.hits : 1;
  const perHit = (weaken) => {
    if (intent.kind !== 'attack' && intent.kind !== 'multi') return 0;
    const raw = intent.amt + battle.enemyStrength;
    return weaken > 0 ? Math.floor(raw * 0.75) : raw;
  };
  const incomingBefore = perHit(battle.weaken) * hits;
  const incomingAfter = perHit(weakenAfter) * hits;
  const blockAfter = battle.block + blockGain;
  const kills = dealt >= battle.enemyHp && dealt > 0;
  const nextLabel = describeIntent(intent, battle.enemyStrength, battle.weaken);

  const comboShort = combo.label?.includes('surge') ? 'surge'
    : combo.label?.includes('Same-suit') ? 'same-suit flow' : 'Court Combo';
  let mathLine;
  if (card.dmg) {
    const parts = [`${card.dmg} base`];
    if (combo.dmg) parts.push(`+${combo.dmg} ${comboShort}`);
    if (locket) parts.push(`+${locket} locket`);
    if (blade) parts.push(`+${blade} blade`);
    mathLine = parts.join(' ');
    if (parts.length > 1) mathLine += ` = ${subtotal}`;
    if (battle.expose > 0) mathLine += ` ×1.5 Expose = ${gross}`;
    if (blockedByEnemy > 0) mathLine += ` − ${blockedByEnemy} Block`;
    mathLine += ` → ${dealt} DMG`;
  } else if (blockGain) {
    const parts = [`${card.block || 0} Block`];
    if (comboBlock) parts.push(`+${comboBlock} ${comboShort}`);
    if (fan) parts.push(`+${fan} Iron Fan`);
    mathLine = parts.join(' ') + (parts.length > 1 ? ` = ${blockGain} Block` : '');
    mathLine += ` (you will hold ${blockAfter})`;
  } else {
    mathLine = card.text;
  }

  const effects = [];
  if (card.burn) effects.push(`+${card.burn} Burn`);
  if (card.weaken) effects.push(`+${card.weaken} Weaken`);
  if (card.expose) effects.push(`+${card.expose} Expose`);
  if (card.draw) effects.push(`draw ${card.draw}`);
  if (card.energy) effects.push(`+${card.energy} Energy`);
  if (card.heal) effects.push(`heal ${Math.min(card.heal, run.maxHp - run.hp)}`);
  if (card.gold) effects.push(`+${card.gold} gold`);
  if (card.dmgSelf) effects.push(`−${card.dmgSelf} HP pact`);

  let counterNote;
  if (kills) counterNote = `Lethal — NEXT (${nextLabel}) never fires.`;
  else if (intent.kind === 'attack' || intent.kind === 'multi') {
    const through = Math.max(0, incomingAfter - blockAfter);
    if (blockAfter >= incomingAfter && incomingAfter > 0) {
      counterNote = `Counters NEXT ${nextLabel}: Block ${blockAfter} covers all ${incomingAfter}.`;
    } else if (card.weaken && incomingAfter < incomingBefore) {
      counterNote = `Counters NEXT: Weaken cuts ${incomingBefore} → ${incomingAfter}; ${through} gets through Block ${blockAfter}.`;
    } else {
      counterNote = `NEXT ${nextLabel} = ${incomingAfter} incoming; Block ${blockAfter} leaves ${through} through.`;
    }
  } else if (intent.kind === 'block') {
    counterNote = card.dmg ? `Hit now — NEXT (${nextLabel}) lands after your turn.` : `NEXT is ${nextLabel}; build for the turn after.`;
  } else if (intent.kind === 'buff') {
    counterNote = `NEXT ${nextLabel} — race it down before it grows.`;
  } else {
    counterNote = `NEXT is ${nextLabel} — answer it or outrace it.`;
  }
  // Rival Captain traits the preview must not hide.
  const captain = battle.captainId ? CAPTAIN_BY_ID[battle.captainId] : null;
  if (captain?.trait === 'thorns' && dealt > 0 && !kills) counterNote += ' Thorns: 2 back to you.';
  if (captain?.trait === 'combo-mirror' && combo.label) counterNote += ' Combo Mirror: +1 STR to her.';
  if (captain?.trait === 'enrage' && !battle.enraged && !kills
    && battle.enemyHp - dealt <= battle.enemyMaxHp / 2 && battle.enemyHp > battle.enemyMaxHp / 2) {
    counterNote += ' Enrage: +3 STR below half HP.';
  }

  return {
    index, card, combo, locket, blade, fan, comboBlock,
    affordable: card.cost <= battle.energy && !battle.over,
    energyAfter: battle.energy - card.cost + (card.energy || 0),
    base: card.dmg || 0, subtotal, gross, blockedByEnemy, dealt,
    enemyHpAfter: Math.max(0, battle.enemyHp - dealt), kills,
    blockGain, blockAfter, weakenAfter, intent, nextLabel,
    incomingBefore, incomingAfter, mathLine, effects, counterNote,
    target: (card.dmg || card.burn || card.weaken || card.expose) ? 'enemy' : 'self',
  };
}

function damageEnemy(run, battle, amount, sourceLabel, direct = false) {
  let dmg = amount;
  if (battle.expose > 0) dmg = Math.round(dmg * 1.5);
  const blocked = Math.min(battle.enemyBlock, dmg);
  battle.enemyBlock -= blocked;
  const dealt = dmg - blocked;
  battle.enemyHp = Math.max(0, battle.enemyHp - dealt);
  run.stats.damageDealt += dealt;
  battle.floaters.push({ target: 'enemy', text: dealt > 0 ? `-${dealt}` : 'BLOCKED', kind: 'dmg' });
  battle.shakeEnemy = dealt > 0;
  if (sourceLabel) battle.log.push(sourceLabel.replace('{dmg}', String(dealt)));
  // Rival Captain traits that answer being wounded.
  const captain = battle.captainId ? CAPTAIN_BY_ID[battle.captainId] : null;
  if (captain && dealt > 0 && battle.enemyHp > 0) {
    if (captain.trait === 'thorns' && direct) {
      damagePlayer(run, battle, 2, 'Thorns: 2 damage back to you.');
    } else if (captain.trait === 'enrage' && !battle.enraged
      && battle.enemyHp <= battle.enemyMaxHp / 2) {
      battle.enraged = true;
      battle.enemyStrength += 3;
      battle.log.push(`${captain.name} enrages: +3 Strength.`);
      battle.floaters.push({ target: 'enemy', text: '+3 STR', kind: 'combo' });
    }
  }
  return dealt;
}

function damagePlayer(run, battle, amount, sourceLabel) {
  let dmg = amount;
  if (hasRelic(run, 'court-mirror') && !battle.mirrorUsed && dmg > 0) {
    dmg = Math.ceil(dmg / 2);
    battle.mirrorUsed = true;
    battle.log.push('Court Mirror halves the blow.');
  }
  const blocked = Math.min(battle.block, dmg);
  battle.block -= blocked;
  const dealt = dmg - blocked;
  run.hp = Math.max(0, run.hp - dealt);
  battle.floaters.push({ target: 'player', text: dealt > 0 ? `-${dealt}` : 'BLOCKED', kind: 'hurt' });
  battle.shakePlayer = dealt > 0;
  if (sourceLabel) battle.log.push(sourceLabel.replace('{dmg}', String(dealt)));
  return dealt;
}

/** Play hand[index]. Returns {ok, reason} — illegal plays never mutate state. */
export function playCard(run, battle, index, rng) {
  if (battle.over) return { ok: false, reason: 'duel over' };
  const entry = battle.hand[index];
  if (!entry) return { ok: false, reason: 'no such card' };
  const card = resolveCard(entry);
  if (card.cost > battle.energy) return { ok: false, reason: 'not enough energy' };
  // The preview computed before any mutation IS the resolution math — what the
  // player read in the preview bar is exactly what lands below.
  const preview = previewCard(run, battle, index);

  battle.energy -= card.cost;
  battle.hand.splice(index, 1);
  battle.discard.push(entry);
  run.stats.cardsPlayed += 1;
  battle.floaters = [];
  battle.shakeEnemy = false; battle.shakePlayer = false;

  const { combo, locket } = preview;
  if (combo.label) {
    battle.log.push(`${combo.label}${locket ? ' (+3 locket)' : ''}!`);
    battle.floaters.push({ target: 'enemy', text: 'COMBO', kind: 'combo' });
    const captain = battle.captainId ? CAPTAIN_BY_ID[battle.captainId] : null;
    if (captain?.trait === 'combo-mirror') {
      battle.enemyStrength += 1;
      battle.log.push(`Combo Mirror: ${captain.name} gains +1 Strength (now +${battle.enemyStrength}).`);
    }
  }

  if (card.dmg) {
    damageEnemy(run, battle, preview.subtotal, `${card.name} hits for {dmg}.`, true);
  } else if (preview.comboBlock) {
    battle.block += preview.comboBlock;
  }
  if (card.block) {
    const gained = card.block + preview.fan;
    battle.block += gained;
    battle.log.push(`${card.name}: +${gained} Block.`);
    battle.floaters.push({ target: 'player', text: `+${gained} ▣`, kind: 'block' });
  }
  if (card.burn) { battle.burn += card.burn; battle.log.push(`Enemy gains ${card.burn} Burn (now ${battle.burn}).`); }
  if (card.weaken) { battle.weaken += card.weaken; battle.log.push(`Enemy Weakened ${card.weaken} (attacks −25%).`); }
  if (card.expose) { battle.expose += card.expose; battle.log.push(`Enemy Exposed ${card.expose} (takes +50%).`); }
  if (card.energy) { battle.energy += card.energy; battle.log.push(`+${card.energy} Energy.`); }
  if (card.heal) {
    run.hp = Math.min(run.maxHp, run.hp + card.heal);
    battle.log.push(`Healed ${card.heal} HP.`);
    battle.floaters.push({ target: 'player', text: `+${card.heal} HP`, kind: 'heal' });
  }
  if (card.gold) { run.gold += card.gold; run.stats.goldEarned += card.gold; battle.log.push(`+${card.gold} gold.`); }
  if (card.dmgSelf) { run.hp = Math.max(1, run.hp - card.dmgSelf); battle.log.push(`Pact price: −${card.dmgSelf} HP.`); }
  if (card.draw) drawCards(run, battle, card.draw, rng);

  battle.lastSuit = card.suit;
  checkBattleEnd(run, battle);
  return { ok: true, card, preview };
}

function checkBattleEnd(run, battle) {
  if (battle.enemyHp <= 0 && !battle.over) battle.over = 'won';
  if (run.hp <= 0 && !battle.over) battle.over = 'lost';
}

/** End the player turn: Burn ticks, the telegraphed intent resolves, a fresh hand is dealt. */
export function endTurn(run, battle, rng) {
  if (battle.over) return;
  battle.floaters = [];
  battle.shakeEnemy = false; battle.shakePlayer = false;
  run.stats.turns += 1;

  const captain = battle.captainId ? CAPTAIN_BY_ID[battle.captainId] : null;
  if (captain?.trait === 'gilt-tax' && run.gold > 0) {
    const stolen = Math.min(8, run.gold);
    run.gold -= stolen;
    battle.log.push(`Gilt Tax: ${captain.name} pockets ${stolen} of your gold.`);
  }

  if (battle.burn > 0) {
    const tick = battle.burn + (hasRelic(run, 'burning-oath') ? 2 : 0);
    damageEnemy(run, battle, tick, `Burn sears for {dmg}.`);
    battle.burn = Math.max(0, battle.burn - 1);
    checkBattleEnd(run, battle);
    if (battle.over) return;
  }

  const intent = currentIntent(battle);
  const enemy = ENEMIES[battle.enemyId];
  battle.log.push(`${enemy.name}: ${describeIntent(intent, battle.enemyStrength, battle.weaken)}.`);
  const weakened = (amt) => (battle.weaken > 0 ? Math.floor(amt * 0.75) : amt);
  if (intent.kind === 'attack') {
    damagePlayer(run, battle, weakened(intent.amt + battle.enemyStrength), `You take {dmg} damage.`);
  } else if (intent.kind === 'multi') {
    for (let h = 0; h < intent.hits; h++) {
      damagePlayer(run, battle, weakened(intent.amt + battle.enemyStrength), null);
      if (run.hp <= 0) break;
    }
    battle.log.push(`Flurry lands ${intent.hits} times.`);
  } else if (intent.kind === 'block') {
    battle.enemyBlock += intent.amt;
    battle.floaters.push({ target: 'enemy', text: `+${intent.amt} ▣`, kind: 'block' });
  } else if (intent.kind === 'buff') {
    battle.enemyStrength += intent.amt;
    battle.floaters.push({ target: 'enemy', text: `+${intent.amt} STR`, kind: 'combo' });
  } else if (intent.kind === 'debuff') {
    battle.playerWeaken += intent.amt;
    battle.log.push(`You are Weakened ${intent.amt} — your Block cards are frailer.`);
  } else if (intent.kind === 'burn') {
    battle.playerBurn += intent.amt;
    battle.log.push(`You catch fire: ${intent.amt} Burn.`);
  }
  checkBattleEnd(run, battle);
  if (battle.over) return;

  if (battle.playerBurn > 0) {
    damagePlayer(run, battle, battle.playerBurn, 'Your Burn ticks for {dmg}.');
    battle.playerBurn = Math.max(0, battle.playerBurn - 1);
    checkBattleEnd(run, battle);
    if (battle.over) return;
  }

  // Rival Captain upkeep as the new turn opens.
  if (captain?.trait === 'aegis') {
    battle.enemyBlock += 6;
    battle.log.push(`Aegis: ${captain.name} gains 6 Block (now ${battle.enemyBlock}).`);
  } else if (captain?.trait === 'emberbrand') {
    battle.playerBurn += 1;
    battle.log.push(`Emberbrand: you catch +1 Burn (now ${battle.playerBurn}).`);
  }

  // Fresh turn: block and statuses decay, energy refills, new hand of five.
  battle.discard.push(...battle.hand);
  battle.hand = [];
  battle.block = 0;
  battle.energy = battle.maxEnergy;
  battle.lastSuit = null;
  battle.turn += 1;
  battle.intentIndex += 1;
  if (battle.weaken > 0) battle.weaken -= 1;
  if (battle.expose > 0) battle.expose -= 1;
  if (battle.playerWeaken > 0) battle.playerWeaken -= 1;
  drawCards(run, battle, 5 + (hasRelic(run, 'tide-pearl') ? 1 : 0), rng);
}

/** Settle a won duel: gold, ledger entry, reward choices (card + relic for elite/boss). */
export function settleVictory(run, battle, rng) {
  const node = NODE_BY_ID[battle.nodeId];
  const enemy = ENEMIES[battle.enemyId];
  let gold = enemy.boss ? 120 : enemy.elite ? 75 : 38 + Math.floor(rng() * 18);
  if (hasRelic(run, 'gilt-seal')) gold = Math.round(gold * 1.4);
  run.gold += gold;
  run.stats.goldEarned += gold;
  run.stats.duelsWon += 1;
  if (hasRelic(run, 'phoenix-feather')) run.hp = Math.min(run.maxHp, run.hp + 6);
  run.cleared.push(battle.nodeId);
  run.ledger.push({ node: node.label, enemy: enemy.name, result: 'WON', turns: battle.turn });
  if (enemy.boss) ensureEndless(run).unlocked = true; // the throne opens the Endless Court
  const relic = (enemy.elite || enemy.boss) ? rollRelic(rng, run.relics) : null;
  return { gold, cards: rollRewardCards(rng, run.deck), relic, boss: !!enemy.boss };
}

export function settleDefeat(run, battle) {
  const node = NODE_BY_ID[battle.nodeId];
  run.ledger.push({ node: node.label, enemy: ENEMIES[battle.enemyId].name, result: 'DEFEAT', turns: battle.turn });
}

/**
 * Rise again after a fall: health restored, the node stays uncleared, and the
 * ledger keeps the DEFEAT — a finished climb can hold both endings.
 */
export function riseAgain(run) {
  run.hp = run.maxHp;
  return run;
}

/** Non-duel nodes. Each returns a human-readable outcome line for the ledger/log. */
export function applyRest(run, nodeId) {
  const healed = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * 0.35));
  run.hp += healed;
  run.cleared.push(nodeId);
  run.ledger.push({ node: NODE_BY_ID[nodeId].label, enemy: '—', result: `REST +${healed} HP`, turns: 0 });
  return healed;
}

export function applySmithUpgrade(run, nodeId, deckIndex) {
  const entry = run.deck[deckIndex];
  if (!entry || entry.up) return null;
  entry.up = true;
  run.cleared.push(nodeId);
  run.ledger.push({ node: NODE_BY_ID[nodeId].label, enemy: '—', result: `UPGRADED ${resolveCard(entry).name}`, turns: 0 });
  return entry;
}

export function shopStock(rng, run) {
  const discount = hasRelic(run, 'deep-pockets') ? 0.8 : 1;
  const cards = rollRewardCards(rng, run.deck).map((c) => ({
    kind: 'card', entry: c, price: Math.round((55 + resolveCard(c).cost * 25) * discount),
  }));
  const relic = rollRelic(rng, run.relics);
  const items = [...cards];
  if (relic) items.push({ kind: 'relic', relic, price: Math.round(140 * discount) });
  items.push({ kind: 'heal', price: Math.round(45 * discount) });
  return items;
}

export function buyShopItem(run, item) {
  if (run.gold < item.price) return false;
  run.gold -= item.price;
  if (item.kind === 'card') run.deck.push({ ...item.entry });
  else if (item.kind === 'relic') gainRelic(run, item.relic.id);
  else if (item.kind === 'heal') run.hp = Math.min(run.maxHp, run.hp + 18);
  return true;
}

export function relicName(id) { return RELIC_BY_ID[id]?.name || id; }
