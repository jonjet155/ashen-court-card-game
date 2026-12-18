// battle.js — pure game logic: run creation, duels, card resolution, enemy turns,
// rewards, shop/rest/smith outcomes. No DOM here; render.js draws what this computes,
// and the same functions are exercised headlessly in tests.

import { starterDeck, resolveCard, rollRewardCards, rollRelic, RELIC_BY_ID } from './cards.js';
import { ENEMIES, telegraphIntent, describeIntent, intentCard } from './enemy.js';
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
  };
}

function hasRelic(run, id) { return run.relics.includes(id); }

export function gainRelic(run, relicId) {
  if (!relicId || hasRelic(run, relicId)) return;
  run.relics.push(relicId);
  if (relicId === 'regents-key') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  if (relicId === 'deep-pockets') run.gold += 60;
}

/** Start a duel at a campaign node. Returns the battle state render.js displays. */
export function startBattle(run, nodeId, rng) {
  const node = NODE_BY_ID[nodeId];
  const enemy = ENEMIES[node.enemy];
  const battle = {
    nodeId, enemyId: node.enemy,
    enemyHp: enemy.hp, enemyMaxHp: enemy.hp, enemyBlock: 0, enemyStrength: 0,
    burn: 0, weaken: 0, expose: 0,
    hand: [], drawPile: shuffle(rng, run.deck.map((d) => ({ ...d }))), discard: [],
    energy: 3, maxEnergy: 3,
    block: hasRelic(run, 'thorn-crown') ? 8 : 0,
    playerWeaken: 0, playerBurn: 0, mirrorUsed: false,
    turn: 1, lastSuit: null, intentIndex: 0,
    log: [`${enemy.name} blocks the way. ${enemy.title}.`],
    floaters: [], shakeEnemy: false, shakePlayer: false, over: null,
  };
  if (hasRelic(run, 'ember-heart')) battle.energy += 1;
  drawCards(run, battle, 5 + (hasRelic(run, 'tide-pearl') ? 1 : 0), rng);
  return battle;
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

function damageEnemy(run, battle, amount, sourceLabel) {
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

  battle.energy -= card.cost;
  battle.hand.splice(index, 1);
  battle.discard.push(entry);
  run.stats.cardsPlayed += 1;
  battle.floaters = [];
  battle.shakeEnemy = false; battle.shakePlayer = false;

  const combo = comboBonus(battle, card);
  const locket = hasRelic(run, 'combo-locket') && combo.label ? 3 : 0;
  if (combo.label) {
    battle.log.push(`${combo.label}${locket ? ' (+3 locket)' : ''}!`);
    battle.floaters.push({ target: 'enemy', text: 'COMBO', kind: 'combo' });
  }

  if (card.dmg) {
    const total = card.dmg + combo.dmg + locket + (hasRelic(run, 'ashen-blade') ? 2 : 0);
    damageEnemy(run, battle, total, `${card.name} hits for {dmg}.`);
  } else if (combo.block) {
    battle.block += combo.block + locket;
  }
  if (card.block) {
    const gained = card.block + (hasRelic(run, 'iron-fan') ? 3 : 0);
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
  return { ok: true, card };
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

  if (battle.burn > 0) {
    const tick = battle.burn + (hasRelic(run, 'burning-oath') ? 2 : 0);
    damageEnemy(run, battle, tick, `Burn sears for {dmg}.`);
    battle.burn = Math.max(0, battle.burn - 1);
    checkBattleEnd(run, battle);
    if (battle.over) return;
  }

  const intent = currentIntent(battle);
  const enemy = ENEMIES[battle.enemyId];
  battle.log.push(`${enemy.name}: ${describeIntent(intent, battle.enemyStrength)}.`);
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
