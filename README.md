# Ashen Court — a campaign deckbuilder

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/jonjet155/ashen-court-card-game/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/jonjet155/ashen-court-card-game/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

You are the challenger. Climb **14 duels across 3 acts** — the Gate, the Court and the
Throne — counter every telegraphed enemy intent, chain suit combos, draft a deck from
**36 cards** and **12 relics**, and take the Ember Throne from the Ashen Regent.

Entry for the make.fun competition: https://make.fun/c/best-card-game-20261218-0000

## How to play

- Each turn you draw 5 cards and get 3 energy. Click, hover, or press `1`–`6` to
  **select** a card: it lifts, a targeting arc points at its target, and the preview
  bar shows the exact combo math (base + combo + relics, ×1.5 under Expose) and what
  the card does to the enemy's revealed `NEXT` card. Click again, press Enter, or hit
  **PLAY** to play it; `Esc` cancels the selection; `E` or **END TURN** lets the enemy act.
- The enemy's hand is **scouted**: its next two cards lie face-up beside its portrait
  (name, suit, cost and value readable — `NEXT` and `THEN`), the rest face-down.
  Every hand you play is a counter-play decision against cards you can see coming.
- **Four suit schools**, told apart by shape as well as colour:
  Ember ▲ (red, damage + Burn), Tide ● (blue, draw + Expose),
  Thorn ◆ (green, Block + Weaken), Gilt ★ (gold, energy + gold).
- **Court Combo:** playing a different suit than your previous card grants +3 damage or
  Block; Tide flowing into Ember surges for +5. Build a deck that alternates suits.
- Status effects: **Burn** ticks each turn, **Weaken** softens enemy attacks by 25%,
  **Expose** makes the enemy take +50% damage. Block absorbs hits and resets each turn.
- Win a duel to draft 1 of 3 reward cards; elites and the boss also grant a relic.
  Branching map nodes offer rest (heal), a smith (upgrade a card to its `+` version)
  and a shop. The boss enrages below half health with a second intent pattern.
- Fall in a duel and the ledger records the **DEFEAT**; **Rise again** retries that
  duel at full health, so a finished climb can hold both endings side by side.
- Fell the Regent and the **Endless Court** unlocks: duel forever with your saved
  deck and relics while the guardians return in order, scaled **+18% enemy HP per
  depth** and **+1 Strength every 2 depths**. You enter at full HP, heal 30% after
  each win, and falling records your **best depth** in the saved build (it survives
  new runs; your campaign progress and entry HP are restored untouched).
- Every third depth a **Rival Captain** bars the way — six named rivals with
  unique traits: Brannock's Aegis (Block every turn), Sable's Emberbrand (you
  burn), Odo's Gilt Tax (gold stolen), Yara's Thorns (damage reflected),
  Corvin's Combo Mirror (your combos feed her Strength) and Asha's Enrage
  (+3 Strength below half HP). The card preview warns you before a trait bites.
- Your campaign, deck and relics **save automatically** (localStorage) — Continue
  resumes the exact build. Procedural WebAudio sound, no downloads, fully offline.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # builds the judge dossier
```

Screenshot staging (deterministic): `?shot=battle`, `?shot=map`, `?shot=deckbuild`,
`?shot=ends` (both endings: the recorded DEFEAT beside the VICTORY) — see `shots.json`.

## Source layout

| File | Job |
| --- | --- |
| `game/src/cards.js` | 36 cards, 4 suits, 12 relics, reward drafting |
| `game/src/campaign.js` | the 14-node, 3-act campaign map |
| `game/src/enemy.js` | 11 guardians, telegraphed intent patterns, 6 Rival Captains with traits |
| `game/src/battle.js` | pure duel/run logic: combos, statuses, rewards, shop, card preview math, Endless Court scaling |
| `game/src/render.js` | every screen: title+map, duel table, reward, shop, victory, defeat |
| `game/src/art.js` | code-drawn SVG suit shapes, per-card emblems, guardian portraits |
| `test/preview-bot.mjs` | bot test: preview math equals played outcome for every card |
| `test/endless-bot.mjs` | bot test: Endless Court unlock, scaling, depth record, campaign untouched |
| `game/src/audio.js` | procedural WebAudio effects |
| `game/src/save.js` | saved-build persistence in localStorage |
| `game/src/shots.js` | deterministic staged states for screenshots |
| `game/src/main.js` | bootstrap, input, screen routing |
| `main.ts` + `vendor/makefun-game.ts` | hands `game/` + `screenshots/` to the judge |

MIT licensed — see `LICENSE`.
