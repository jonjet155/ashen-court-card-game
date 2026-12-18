// Bot test: preview math must equal what playing the card actually does,
// for every card in the catalogue across varied battle states (combo armed,
// Expose/Weaken up, enemy Block, relics owned). Run: node test/preview-bot.mjs
import assert from 'node:assert';
import { createRun, startBattle, playCard, previewCard, endTurn, makeRng } from '../game/src/battle.js';
import { CARDS } from '../game/src/cards.js';

let checks = 0;
const states = [
  { lastSuit: null, expose: 0, weaken: 0, enemyBlock: 0, block: 0, relics: [] },
  { lastSuit: 'tide', expose: 2, weaken: 1, enemyBlock: 0, block: 9, relics: ['ashen-blade', 'combo-locket', 'iron-fan'] },
  { lastSuit: 'ember', expose: 1, weaken: 0, enemyBlock: 7, block: 3, relics: ['ashen-blade'] },
  { lastSuit: 'thorn', expose: 0, weaken: 2, enemyBlock: 20, block: 0, relics: ['combo-locket', 'iron-fan'] },
  { lastSuit: 'gilt', expose: 3, weaken: 1, enemyBlock: 4, block: 12, relics: [] },
];

for (const [si, st] of states.entries()) {
  for (const cardDef of CARDS) {
    for (const up of [false, true]) {
      const run = createRun(3);
      run.relics = [...st.relics];
      const battle = startBattle(run, 'n11', makeRng(5));
      battle.hand = [{ id: cardDef.id, up }];
      battle.energy = 9; battle.lastSuit = st.lastSuit;
      battle.expose = st.expose; battle.weaken = st.weaken;
      battle.enemyBlock = st.enemyBlock; battle.block = st.block;
      battle.enemyHp = 180; battle.intentIndex = 3; // flurry NEXT
      const hpBefore = battle.enemyHp;
      const preview = previewCard(run, battle, 0);
      assert.ok(preview, `preview missing ${cardDef.id}`);
      // Preview must not mutate.
      assert.equal(battle.enemyHp, hpBefore);
      assert.equal(battle.hand.length, 1);
      const result = playCard(run, battle, 0, makeRng(9));
      assert.ok(result.ok, `play failed ${cardDef.id} state ${si}`);
      assert.equal(hpBefore - battle.enemyHp, preview.dealt,
        `${cardDef.id}${up ? '+' : ''} state ${si}: preview dealt ${preview.dealt}, actual ${hpBefore - battle.enemyHp} (${preview.mathLine})`);
      assert.equal(battle.enemyHp, preview.enemyHpAfter, `${cardDef.id} hp-after`);
      assert.equal(battle.block, preview.blockAfter, `${cardDef.id}${up ? '+' : ''} state ${si}: block preview ${preview.blockAfter}, actual ${battle.block}`);
      assert.equal(battle.weaken, preview.weakenAfter, `${cardDef.id} weaken-after`);
      checks += 1;
    }
  }
}

// Cover staging math, spelled out: 12 base +5 surge +2 blade = 19, x1.5 Expose = 29.
{
  const run = createRun(7);
  run.relics = ['ember-heart', 'ashen-blade', 'thorn-crown'];
  const battle = startBattle(run, 'n11', makeRng(11));
  battle.hand = [{ id: 'cinder-slash', up: true }];
  battle.lastSuit = 'tide'; battle.expose = 2; battle.weaken = 1;
  battle.enemyHp = 132; battle.enemyBlock = 0; battle.block = 9;
  battle.enemyStrength = 3; battle.intentIndex = 3;
  const p = previewCard(run, battle, 0);
  assert.equal(p.mathLine, '12 base +5 surge +2 blade = 19 ×1.5 Expose = 29 → 29 DMG');
  assert.equal(p.incomingAfter, 12); // flurry 2x9 weakened to 2x6
  assert.match(p.counterNote, /leaves 3 through/);
  checks += 1;
}

// A full bot duel: always preview, play the best affordable card, end turn.
{
  const run = createRun(42);
  const battle = startBattle(run, 'n1', makeRng(42));
  const rng = makeRng(7);
  for (let turn = 0; turn < 30 && !battle.over; turn++) {
    for (;;) {
      const previews = battle.hand.map((_, i) => previewCard(run, battle, i)).filter((p) => p.affordable);
      if (!previews.length) break;
      previews.sort((a, b) => (b.dealt + b.blockGain) - (a.dealt + a.blockGain));
      const hpBefore = battle.enemyHp;
      const res = playCard(run, battle, previews[0].index, rng);
      assert.ok(res.ok);
      assert.equal(battle.enemyHp, previews[0].enemyHpAfter, 'bot duel preview=outcome');
      assert.equal(hpBefore - battle.enemyHp, Math.min(previews[0].dealt, hpBefore), 'bot duel dealt (HP-capped)');
      checks += 1;
      if (battle.over) break;
    }
    if (!battle.over) endTurn(run, battle, rng);
  }
  assert.ok(battle.over, 'bot duel should finish');
  console.log(`bot duel: ${battle.over} in ${battle.turn} turns, player HP ${run.hp}`);
}

console.log(`preview-bot: ${checks} preview=outcome checks passed`);
