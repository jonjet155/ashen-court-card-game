// main.js — bootstrap and wiring: owns the live state, routes between screens,
// translates clicks/keys into battle.js calls, persists the saved build, plays sfx.

import {
  createRun, startBattle, playCard, endTurn, settleVictory, settleDefeat, riseAgain,
  applyRest, applySmithUpgrade, shopStock, buyShopItem, gainRelic, makeRng,
  ensureEndless, enterEndless, nextEndlessBattle, settleEndlessVictory, settleEndlessDefeat,
} from './battle.js';
import { NODE_BY_ID, availableNodes } from './campaign.js';
import { renderApp } from './render.js';
import { loadSavedBuild, storeSavedBuild } from './save.js';
import { stageShot } from './shots.js';
import { sfx, setMuted, isMuted } from './audio.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const rng = makeRng(seed);

const saved = loadSavedBuild();
let state = {
  screen: 'map',
  run: saved?.run || createRun(seed),
  battle: null, reward: null, shopItems: null, pendingNode: null, selected: null, selectedVia: null,
  menuOpen: false, toast: null, muted: false, hasSave: !!saved, endlessResult: null,
};
ensureEndless(state.run); // older saves gain the Endless Court record

// Screenshot staging: ?shot=battle|map|deckbuild|ends renders a fixed real state.
const staged = params.get('shot') ? stageShot(params.get('shot')) : null;
if (staged) state = { ...state, ...staged, menuOpen: false, toast: null };

function draw() { renderApp(root, state); }
function persist() { state.hasSave = true; storeSavedBuild(state); }
function toast(message) {
  state.toast = message;
  draw();
  setTimeout(() => { state.toast = null; draw(); }, 2200);
}

function newRun() {
  // The Endless Court record outlives the climb: unlock + best depth carry over.
  const record = ensureEndless(state.run);
  const run = createRun(Math.floor(Math.random() * 1e9));
  run.endless = { unlocked: record.unlocked, bestDepth: record.bestDepth, depth: 0, active: false, entryHp: null };
  state = { ...state, screen: 'map', run,
    battle: null, reward: null, shopItems: null, menuOpen: false, endlessResult: null };
  persist(); // saved build now holds the fresh run + endless record together
  sfx.deal();
  draw();
}

/** Enter the Endless Court from the title panel, victory screen, or its end screen. */
function doEnterEndless() {
  const battle = enterEndless(state.run, rng);
  if (!battle) { toast('Locked — fell the Ashen Regent to open the Endless Court.'); return; }
  state.battle = battle;
  state.reward = null;
  state.endlessResult = null;
  state.menuOpen = false;
  clearSelection();
  state.screen = 'battle';
  persist();
  sfx.deal();
  draw();
}

function enterNode(nodeId) {
  const node = NODE_BY_ID[nodeId];
  if (!node || !availableNodes(state.run).some((n) => n.id === nodeId)) return;
  if (state.run.hp <= 0) riseAgain(state.run); // a saved fall rises before the retry
  state.pendingNode = nodeId;
  sfx.click();
  if (node.kind === 'rest') { state.screen = 'rest'; }
  else if (node.kind === 'smith') { state.screen = 'smith'; }
  else if (node.kind === 'shop') { state.shopItems = shopStock(rng, state.run); state.screen = 'shop'; }
  else {
    state.battle = startBattle(state.run, nodeId, rng);
    clearSelection();
    state.screen = 'battle';
    sfx.deal();
  }
  draw();
}

function finishBattleIfOver() {
  const { battle, run } = state;
  if (!battle?.over) return false;
  draw(); // show the VICTORY / DEFEAT banner over the table first
  if (battle.over === 'won') sfx.win(); else sfx.lose();
  setTimeout(() => {
    if (battle.endlessDepth) {
      if (battle.over === 'lost') {
        state.endlessResult = settleEndlessDefeat(run, battle);
        persist(); // best depth recorded with the saved build
        state.battle = null;
        state.screen = 'endless-end';
        draw();
      } else {
        const settled = settleEndlessVictory(run, battle);
        state.battle = nextEndlessBattle(run, rng);
        clearSelection();
        state.screen = 'battle';
        persist();
        sfx.deal();
        draw();
        toast(`Depth ${settled.depth} cleared! +${settled.gold} gold, healed ${settled.healed} HP. `
          + `Depth ${state.battle.endlessDepth} — guardians scale +18% HP.`);
      }
      return;
    }
    if (battle.over === 'lost') {
      settleDefeat(run, battle);
      persist(); // the fall stays in the ledger; Rise again retries the duel
      state.screen = 'defeat';
    } else {
      const reward = settleVictory(run, battle, rng);
      if (reward.relic) gainRelic(run, reward.relic.id);
      state.reward = reward;
      state.screen = reward.boss ? 'victory' : 'reward';
      persist(); // boss win keeps the build: it now holds the Endless Court unlock
    }
    state.battle = null;
    draw();
  }, 1400);
  return true;
}

let suppressHoverUntil = 0;
function clearSelection() {
  state.selected = null;
  state.selectedVia = null;
  // The redraw puts a fresh card under the stationary cursor; don't let the
  // resulting pointerover instantly reselect what the player just cancelled.
  suppressHoverUntil = Date.now() + 700;
}

/**
 * Select a hand card to preview it; selecting the same card again plays it.
 * A hover selection is passive: the first click/keypress on a hover-selected
 * card only confirms the selection, the second one plays it.
 */
function doSelectCard(index, via = 'click') {
  if (state.screen !== 'battle' || state.menuOpen || state.battle.over) return;
  if (!state.battle.hand[index]) return;
  if (state.selected === index && state.selectedVia !== 'hover') { doPlayCard(index); return; }
  state.selected = index;
  state.selectedVia = via;
  sfx.click();
  draw();
}

function doPlayCard(index) {
  if (state.screen !== 'battle' || state.menuOpen) return;
  const before = state.battle.enemyHp;
  const result = playCard(state.run, state.battle, index, rng);
  if (!result.ok) { toast(result.reason === 'not enough energy' ? 'Not enough energy for that card.' : 'That card cannot be played now.'); return; }
  clearSelection();
  if (state.battle.floaters.some((f) => f.kind === 'combo')) sfx.combo();
  else if (state.battle.enemyHp < before) sfx.hit();
  else if (result.card.block) sfx.block();
  else sfx.play();
  if (result.card.gold) sfx.coin();
  draw();
  finishBattleIfOver();
}

function doEndTurn() {
  if (state.screen !== 'battle' || state.menuOpen || state.battle.over) return;
  clearSelection();
  const hpBefore = state.run.hp;
  endTurn(state.run, state.battle, rng);
  if (state.run.hp < hpBefore) sfx.hurt(); else sfx.turn();
  setTimeout(() => sfx.deal(), 180);
  draw();
  finishBattleIfOver();
}

const actions = {
  'new-run': newRun,
  'continue': () => {
    const next = availableNodes(state.run);
    if (next.length === 1) enterNode(next[0].id);
    else if (!next.length && ensureEndless(state.run).unlocked) doEnterEndless();
    else toast('Choose a glowing node on the map to climb.');
  },
  'endless': doEnterEndless,
  'node': (el) => enterNode(el.dataset.id),
  'end-turn': doEndTurn,
  'play-selected': () => { if (state.selected != null) doPlayCard(state.selected); },
  'cancel-select': () => { clearSelection(); draw(); },
  'reward-skip': () => { state.reward = null; state.screen = 'map'; persist(); sfx.click(); draw(); },
  'leave-shop': () => {
    if (!state.run.cleared.includes(state.pendingNode)) {
      state.run.cleared.push(state.pendingNode);
      state.run.ledger.push({ node: NODE_BY_ID[state.pendingNode].label, enemy: '—', result: 'VISITED', turns: 0 });
    }
    state.screen = 'map'; persist(); draw();
  },
  'rest': () => { applyRest(state.run, state.pendingNode); state.screen = 'map'; persist(); sfx.coin(); draw(); },
  'rest-skip': () => {
    state.run.cleared.push(state.pendingNode);
    state.run.ledger.push({ node: NODE_BY_ID[state.pendingNode].label, enemy: '—', result: 'PRESSED ON', turns: 0 });
    state.screen = 'map'; persist(); draw();
  },
  'smith-skip': () => {
    state.run.cleared.push(state.pendingNode);
    state.run.ledger.push({ node: NODE_BY_ID[state.pendingNode].label, enemy: '—', result: 'NO UPGRADE', turns: 0 });
    state.screen = 'map'; persist(); draw();
  },
  'to-map': () => { state.screen = 'map'; state.menuOpen = false; draw(); },
  'ends': () => { state.screen = 'ends'; state.menuOpen = false; sfx.click(); draw(); },
  'rise-again': () => {
    riseAgain(state.run);
    state.screen = 'map'; persist(); sfx.deal(); draw();
    toast('You rise again at full health. The ledger keeps the fall.');
  },
  'menu': () => { state.menuOpen = true; draw(); },
  'menu-close': () => { state.menuOpen = false; draw(); },
  'mute': () => { setMuted(!isMuted()); state.muted = isMuted(); draw(); },
};

root.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = el.dataset.action;
  if (action.startsWith('select-')) return doSelectCard(Number(action.slice(7)));
  if (action.startsWith('reward-') && action !== 'reward-skip') {
    const entry = state.reward.cards[Number(action.slice(7))];
    if (entry) { state.run.deck.push({ ...entry }); sfx.coin(); }
    state.reward = null; state.screen = 'map'; persist(); draw();
    return;
  }
  if (action.startsWith('buy-')) {
    const item = state.shopItems[Number(action.slice(4))];
    if (item && !item.sold && buyShopItem(state.run, item)) {
      item.sold = true; sfx.coin(); persist(); draw();
    } else toast('Not enough gold.');
    return;
  }
  if (action.startsWith('smith-') && action !== 'smith-skip') {
    const upgraded = applySmithUpgrade(state.run, state.pendingNode, Number(action.slice(6)));
    if (upgraded) { sfx.combo(); state.screen = 'map'; persist(); draw(); }
    return;
  }
  actions[action]?.(el);
});

// Hovering a hand card selects it for preview (click / Enter then plays it).
root.addEventListener('pointerover', (event) => {
  if (state.screen !== 'battle' || state.menuOpen || state.battle?.over) return;
  if (Date.now() < suppressHoverUntil) return;
  const el = event.target.closest('[data-action^="select-"]');
  if (!el) return;
  const index = Number(el.dataset.action.slice(7));
  if (index !== state.selected && state.battle.hand[index]) {
    state.selected = index;
    state.selectedVia = 'hover';
    draw();
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    // Esc first cancels a selection; with nothing selected it toggles the menu.
    if (!state.menuOpen && state.screen === 'battle' && state.selected != null) {
      clearSelection(); draw(); return;
    }
    state.menuOpen = !state.menuOpen; draw(); return;
  }
  if (state.menuOpen) return;
  if (state.screen === 'battle') {
    if (/^[1-6]$/.test(event.key)) doSelectCard(Number(event.key) - 1, 'key');
    else if (event.key === 'Enter') {
      event.preventDefault(); // don't also activate the focused card button
      if (state.selected != null) doPlayCard(state.selected);
      else doEndTurn();
    } else if (event.key === 'e' || event.key === 'E') doEndTurn();
  }
});

draw();
