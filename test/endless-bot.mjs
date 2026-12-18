// Bot test: the Endless Court is a real mode, not a panel. Locked before the
// boss falls, unlocked by the boss win, guardians scale per depth, a greedy
// bot duels until it falls, the best depth is recorded, and the campaign
// build (cleared nodes, ledger, entry HP) comes back untouched.
// Run: node test/endless-bot.mjs
import assert from 'node:assert';
import {
  createRun, startBattle, playCard, previewCard, endTurn, makeRng, settleVictory,
  ensureEndless, enterEndless, nextEndlessBattle, settleEndlessVictory,
  settleEndlessDefeat, endlessScaling, endlessEnemyForDepth, ENDLESS_POOL,
} from '../game/src/battle.js';
import { ENEMIES, CAPTAINS, captainForDepth } from '../game/src/enemy.js';

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks += 1; };

// Scaling rules exactly as the title panel prints them.
{
  assert.deepEqual(endlessScaling(1), { hpMul: 1, strength: 0 });
  assert.equal(endlessScaling(2).hpMul, 1.18);
  assert.equal(endlessScaling(3).strength, 1);
  assert.equal(endlessScaling(5).strength, 2);
  checks += 4;
  let prevMul = 0;
  for (let d = 1; d <= 25; d++) {
    const { enemyId, hp, strength, captain } = endlessEnemyForDepth(d);
    if (d % 3 === 0) {
      // Rival Captain depth: captain's guardian pattern, +15% HP over scaling.
      assert.equal(captain, CAPTAINS[(d / 3 - 1) % CAPTAINS.length]);
      assert.equal(enemyId, captain.base);
      assert.equal(hp, Math.round(ENEMIES[enemyId].hp * 1.15 * (1 + 0.18 * (d - 1))));
    } else {
      assert.equal(captain, null);
      assert.equal(enemyId, ENDLESS_POOL[(d - 1) % ENDLESS_POOL.length]);
      assert.equal(hp, Math.round(ENEMIES[enemyId].hp * (1 + 0.18 * (d - 1))));
    }
    assert.equal(strength, Math.floor((d - 1) / 2));
    ok(endlessScaling(d).hpMul > prevMul, `hp scaling rises at depth ${d}`);
    prevMul = endlessScaling(d).hpMul;
  }
  assert.equal(captainForDepth(3).id, 'brannock');
  assert.equal(captainForDepth(18).id, 'asha');
  assert.equal(captainForDepth(21).id, 'brannock'); // roster cycles, scaling does not reset
  checks += 3;
  // Same guardian, deeper: strictly more HP (depth 1 vs depth 12 gate warden).
  ok(endlessEnemyForDepth(12).hp > endlessEnemyForDepth(1).hp, 'returning guardian is tougher');
}

// Locked before the boss; the boss win itself turns the key.
const run = createRun(7);
run.hp = 41; run.gold = 142;
run.cleared = ['n1', 'n2a', 'n3', 'n4', 'n5b'];
run.ledger = [{ node: 'Ashen Gate', enemy: 'Gate Warden', result: 'WON', turns: 4 }];
ok(enterEndless(run, makeRng(1)) === null, 'endless locked before boss');
ok(run.hp === 41, 'locked entry does not heal');
{
  const bossRun = createRun(7);
  const battle = startBattle(bossRun, 'n11', makeRng(11));
  battle.over = 'won';
  const reward = settleVictory(bossRun, battle, makeRng(3));
  ok(reward.boss && bossRun.endless.unlocked, 'boss win unlocks endless');
}
// A returning champion: record carried in the saved build.
run.endless = { unlocked: true, bestDepth: 7, depth: 0, active: false, entryHp: null };
ensureEndless(run);

const clearedBefore = [...run.cleared];
const ledgerBefore = run.ledger.length;
const rng = makeRng(99);
let battle = enterEndless(run, rng);
ok(battle && battle.endlessDepth === 1, 'entered at depth 1');
ok(run.hp === run.maxHp, 'enter at full HP');
ok(battle.enemyId === 'gate-warden' && battle.enemyMaxHp === ENEMIES['gate-warden'].hp,
  'depth 1 is the unscaled gate warden');

// Greedy bot: preview every card, play the best, end turn; settle wins and
// deal the next depth exactly as main.js does, until the scaling wins.
let depthsCleared = 0;
let lastEnemyHpByDepth = {};
while (battle && run.endless.depth <= 40) {
  lastEnemyHpByDepth[battle.endlessDepth] = battle.enemyMaxHp;
  for (let turn = 0; turn < 60 && !battle.over; turn++) {
    for (;;) {
      const previews = battle.hand.map((_, i) => previewCard(run, battle, i)).filter((p) => p.affordable);
      if (!previews.length) break;
      previews.sort((a, b) => (b.dealt + b.blockGain) - (a.dealt + a.blockGain));
      const res = playCard(run, battle, previews[0].index, rng);
      assert.ok(res.ok, 'endless card play legal');
      assert.equal(battle.enemyHp, previews[0].enemyHpAfter, 'endless preview=outcome');
      checks += 2;
      if (battle.over) break;
    }
    if (!battle.over) endTurn(run, battle, rng);
  }
  assert.ok(battle.over, `depth ${battle.endlessDepth} duel finishes`);
  if (battle.over === 'won') {
    const hpBefore = run.hp;
    const settled = settleEndlessVictory(run, battle);
    depthsCleared += 1;
    ok(settled.gold === 30 + 10 * settled.depth, 'endless gold scales with depth');
    ok(run.hp === Math.min(run.maxHp, hpBefore + Math.round(run.maxHp * 0.30)), '30% heal after win');
    battle = nextEndlessBattle(run, rng);
    ok(battle.endlessDepth === settled.depth + 1, 'depth counter advances');
    const expect = endlessEnemyForDepth(battle.endlessDepth);
    ok(battle.enemyMaxHp === expect.hp && battle.enemyStrength === expect.strength,
      'next guardian carries the scaling');
  } else {
    const fellAt = battle.endlessDepth;
    const result = settleEndlessDefeat(run, battle);
    ok(result.depth === fellAt, 'fall depth reported');
    ok(result.bestDepth === Math.max(7, fellAt), 'best depth recorded on fall');
    ok(run.endless.bestDepth === result.bestDepth && !run.endless.active, 'record persisted in run');
    ok(run.hp === 41, 'entry HP restored after the fall');
    battle = null;
    console.log(`endless bot: cleared ${depthsCleared} depths, fell at depth ${fellAt}, best ${result.bestDepth}`);
  }
}
ok(depthsCleared >= 1, 'bot cleared at least one endless depth');
assert.deepEqual(run.cleared, clearedBefore, 'campaign nodes untouched');
assert.equal(run.ledger.length, ledgerBefore, 'campaign ledger untouched');
checks += 2;

// Every Rival Captain trait fires for real.
{
  const captainBattle = (depth) => {
    const r = createRun(5);
    r.endless = { unlocked: true, bestDepth: 0, depth: depth - 1, active: true, entryHp: 72 };
    r.hp = r.maxHp; r.gold = 100;
    return [r, nextEndlessBattle(r, makeRng(4))];
  };
  // Aegis (depth 3): 12 Block up front, +6 as each new turn opens.
  {
    const [r, b] = captainBattle(3);
    ok(b.captainId === 'brannock' && b.enemyBlock === 12, 'aegis starts with 12 block');
    b.enemyBlock = 0; endTurn(r, b, makeRng(2));
    ok(b.enemyBlock === 6, 'aegis gains 6 block per turn');
  }
  // Emberbrand (depth 6): player starts Burning 2, +1 each turn.
  {
    const [r, b] = captainBattle(6);
    ok(b.captainId === 'sable' && b.playerBurn === 2, 'emberbrand starts burn 2');
    endTurn(r, b, makeRng(2)); // tick 2 -> 1, then emberbrand +1 -> 2
    ok(b.playerBurn === 2 && r.hp < r.maxHp, 'emberbrand rekindles burn each turn');
  }
  // Gilt Tax (depth 9): 8 gold pocketed per turn, never below zero.
  {
    const [r, b] = captainBattle(9);
    ok(b.captainId === 'odo', 'odo at depth 9');
    endTurn(r, b, makeRng(2));
    ok(r.gold === 92, 'gilt tax steals 8');
    r.gold = 3; endTurn(r, b, makeRng(2));
    ok(r.gold === 0, 'gilt tax floors at zero');
  }
  // Thorns (depth 12): a wounding card deals 2 back; preview warns first.
  {
    const [r, b] = captainBattle(12);
    ok(b.captainId === 'yara', 'yara at depth 12');
    b.hand = [{ id: 'cinder-slash', up: false }]; b.energy = 3; b.block = 0;
    const p = previewCard(r, b, 0);
    ok(p.counterNote.includes('Thorns: 2 back'), 'preview warns about thorns');
    const hpBefore = r.hp;
    playCard(r, b, 0, makeRng(2));
    ok(r.hp === hpBefore - 2, 'thorns deals 2 back');
  }
  // Combo Mirror (depth 15): chaining suits feeds her Strength.
  {
    const [r, b] = captainBattle(15);
    ok(b.captainId === 'corvin', 'corvin at depth 15');
    b.hand = [{ id: 'tide-lash', up: false }]; b.energy = 3; b.lastSuit = 'ember';
    const strBefore = b.enemyStrength;
    const p = previewCard(r, b, 0);
    ok(p.counterNote.includes('Combo Mirror'), 'preview warns about combo mirror');
    playCard(r, b, 0, makeRng(2));
    ok(b.enemyStrength === strBefore + 1, 'combo mirror gains +1 strength');
  }
  // Enrage (depth 18): crossing half HP grants +3 Strength, once.
  {
    const [r, b] = captainBattle(18);
    ok(b.captainId === 'asha', 'asha at depth 18');
    b.hand = [{ id: 'cinder-slash', up: true }, { id: 'cinder-slash', up: true }];
    b.energy = 9; b.enemyHp = Math.floor(b.enemyMaxHp / 2) + 5;
    const strBefore = b.enemyStrength;
    playCard(r, b, 0, makeRng(2));
    ok(b.enraged && b.enemyStrength === strBefore + 3, 'enrage +3 strength below half');
    playCard(r, b, 0, makeRng(2));
    ok(b.enemyStrength === strBefore + 3, 'enrage fires only once');
  }
}

console.log(`endless-bot: ${checks} checks passed`);
