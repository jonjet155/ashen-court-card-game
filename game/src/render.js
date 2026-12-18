// render.js — every screen as DOM: title + campaign map, the duel table, reward /
// deckbuilding, shop, rest, smith, victory and defeat. Pure presentation: it reads
// state and calls the action callbacks main.js provides; it never mutates the run.

import { SUITS, resolveCard, RELIC_BY_ID } from './cards.js';
import { NODES, NODE_BY_ID, MAX_COL, actForColumn, nodeState } from './campaign.js';
import { ENEMIES, CAPTAINS, CAPTAIN_BY_ID, describeIntent } from './enemy.js';
import { currentIntent, revealedEnemyCards, previewCard } from './battle.js';
import { suitIcon, portraitSVG, courtCrest, cardEmblem, intentEmblem } from './art.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function hpBar(hp, maxHp, cls = '') {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return `<div class="hpbar ${cls}"><div class="fill" style="width:${pct}%"></div>
    <div class="hptext">♥ ${hp} / ${maxHp} HP</div></div>`;
}

function relicRow(run) {
  if (!run.relics.length) return '<span style="color:var(--muted);font-size:15px">No relics yet — fell an elite.</span>';
  return `<div class="relic-row">${run.relics.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<span class="relic" title="${esc(r.text)}">${r.icon} ${esc(r.name)}</span>`;
  }).join('')}</div>`;
}

/**
 * Card art badge: the suit SHAPE stays big and solid (triangle/circle/diamond/star
 * read by silhouette at thumbnail size), with the card's own emblem as a chip
 * pinned to its lower-right corner.
 */
function artBadge(suit, emblemSVG, suitSize) {
  return `<div class="art-badge" style="width:${suitSize}px;height:${suitSize}px">
    ${suitIcon(suit, suitSize)}<span class="emblem-chip">${emblemSVG}</span></div>`;
}

/** One playable card. Cost orb, suit-shape badge + emblem chip, headline number, rules. */
export function cardHTML(entry, { size = '', key = null, disabled = false, action = null, selected = false, unaffordable = false } = {}) {
  const card = resolveCard(entry);
  const suit = SUITS[card.suit];
  const headline = card.dmg ? card.dmg : card.block ? card.block : card.draw ? `+${card.draw}` : '✦';
  const headlineLabel = card.dmg ? 'DMG' : card.block ? 'BLOCK' : card.draw ? 'DRAW' : '';
  const tag = action ? 'button' : 'div';
  return `<${tag} class="card ${card.suit} ${size}${selected ? ' selected' : ''}${unaffordable ? ' unaffordable' : ''}" ${action ? `data-action="${action}"` : ''}
    ${disabled ? 'disabled' : ''} ${selected ? 'aria-pressed="true"' : ''} aria-label="${esc(card.name)}, cost ${card.cost}, ${esc(card.text)}">
    <div class="head"><div class="cname">${esc(card.name)}</div><div class="cost">${card.cost}</div></div>
    <div class="art">${artBadge(card.suit,
      cardEmblem(card.id, card.suit, size === 'big' ? 46 : size === 'small' ? 27 : 40),
      size === 'big' ? 80 : size === 'small' ? 42 : 66)}
      <div><div class="big-num">${headline}</div>
      <div style="font-size:12px;font-weight:900;letter-spacing:2px;text-align:center">${headlineLabel}</div></div></div>
    <div class="ctype${key ? ' has-key' : ''}">${suitIcon(card.suit, 15)} ${suit.name} · ${card.type}${key ? `<span class="key">${key}</span>` : ''}</div>
    <div class="ctext">${esc(card.text)}</div>
  </${tag}>`;
}

function miniCardHTML(entry) {
  const card = resolveCard(entry);
  return `<span class="mini-card">${suitIcon(card.suit, 20)}<span class="mc-cost">${card.cost}</span>${esc(card.name)}</span>`;
}

function hudHTML(state, where) {
  const { run } = state;
  return `<div class="hud">
    <div class="brand">${courtCrest(30)} ASHEN COURT</div>
    <div class="where">${esc(where)}</div>
    <div class="spacer"></div>
    <div class="stat">♥ <b>${run.hp}/${run.maxHp}</b></div>
    <div class="stat">◉ <b>${run.gold}</b> gold</div>
    <div class="stat">▭ <b>${run.deck.length}</b> cards</div>
    <div class="stat">✦ <b>${run.relics.length}</b> relics</div>
    <button class="icon-btn" data-action="mute" title="Toggle sound">${state.muted ? '✕ ♪' : '♪'}</button>
    <button class="icon-btn" data-action="menu" title="Menu (Esc)">☰ Menu</button>
  </div>`;
}

/* ---------------- title screen + campaign map ---------------- */

const NODE_GLYPH = { battle: '⚔', elite: '♛', boss: '♜', rest: '♨', smith: '⚒', shop: '◉' };

function mapHTML(run) {
  const pos = (node) => ({
    x: 6 + (node.col / MAX_COL) * 88,
    y: node.row === 0 ? (NODES.some((n) => n.col === node.col && n.row === 1) ? 31 : 55) : 79,
  });
  let lines = '';
  for (let col = 0; col < MAX_COL; col++) {
    for (const a of NODES.filter((n) => n.col === col)) {
      for (const b of NODES.filter((n) => n.col === col + 1)) {
        const pa = pos(a); const pb = pos(b);
        const lit = run.cleared.includes(a.id);
        lines += `<line x1="${pa.x}%" y1="${pa.y}%" x2="${pb.x}%" y2="${pb.y}%"
          stroke="${lit ? '#ffc93c' : '#39466e'}" stroke-width="${lit ? 3.5 : 2}" stroke-dasharray="${lit ? '' : '5 5'}"/>`;
      }
    }
  }
  const bands = [[0, 3, 'ACT I · THE GATE'], [4, 7, 'ACT II · THE COURT'], [8, 10, 'ACT III · THE THRONE']]
    .map(([from, to, label]) => {
      const left = 6 + (from / MAX_COL) * 88 - 4.4;
      const width = ((to - from) / MAX_COL) * 88 + 8.8;
      return `<div class="act-band" style="left:${left}%;width:${width}%"><span>${label}</span></div>`;
    }).join('');
  const nodes = NODES.map((node) => {
    const st = nodeState(run, node);
    const p = pos(node);
    const enemy = node.enemy ? ENEMIES[node.enemy] : null;
    const label = enemy ? enemy.name : node.label.split('·')[0].trim();
    const sub = node.kind === 'elite' ? 'ELITE' : node.kind === 'boss' ? 'BOSS'
      : node.kind === 'battle' ? `${enemy.hp} HP` : node.label.split('·')[1]?.trim() || '';
    return `<button class="map-node ${st} ${node.kind}" style="left:${p.x}%;top:${p.y}%"
      data-action="node" data-id="${node.id}" ${st !== 'available' ? 'disabled' : ''}
      title="${esc(node.label)}">
      ${st === 'cleared' ? '<span class="tick">✓</span>' : ''}
      <span class="glyph">${NODE_GLYPH[node.kind]}</span>${esc(label)}<br><small>${esc(sub)}</small>
    </button>`;
  }).join('');
  return `<div class="map-wrap">${bands}<svg class="map-lines">${lines}</svg>${nodes}</div>`;
}

/** The Endless Court panel: mode, unlock state, scaling rules, best depth. */
function endlessPanelHTML(run) {
  const e = run.endless || { unlocked: run.cleared.includes('n11'), bestDepth: 0 };
  const rules = 'Duel forever with this deck: <b>+18% enemy HP each depth</b>, '
    + '<b>+1 Strength every 2 depths</b>. Heal 30% per win.';
  const captains = '<div class="captains-row"><div class="captains-head">⚔ RIVAL CAPTAINS '
    + '<span>— a trait duel every 3rd depth (3·6·9…)</span></div><div class="captains-grid">'
    + CAPTAINS.map((c) => `<span class="captain-chip" title="${esc(c.traitText)}">`
      + `<b>${esc(c.name.replace('Captain ', ''))}</b> ${esc(c.traitName)}</span>`).join('')
    + '</div></div>';
  const record = (n) => `<div class="endless-record"><span class="l">BEST<br>DEPTH</span><span class="n">${n}</span></div>`;
  if (!e.unlocked) {
    return `<div class="endless-panel locked">
      <div class="endless-top">
        <div class="endless-head">♜ ENDLESS COURT <span class="endless-tag">LOCKED</span></div>
        ${record('—')}
      </div>
      <div class="endless-body">
        <div class="endless-main">
          <p><b>Fell the Ashen Regent</b> to unlock endless duels. ${rules}</p>
          ${captains}
        </div>
        <button class="btn ghost endless-btn" disabled>♜ Locked — beat the boss</button>
      </div>
    </div>`;
  }
  return `<div class="endless-panel">
    <div class="endless-top">
      <div class="endless-head">♜ ENDLESS COURT <span class="endless-tag open">UNLOCKED</span></div>
      ${record(e.bestDepth)}
    </div>
    <div class="endless-body">
      <div class="endless-main">
        <p>${rules}</p>
        ${captains}
      </div>
      <button class="btn endless-btn" data-action="endless">▶ Enter Endless Court</button>
    </div>
  </div>`;
}

export function showTitleAndMap(state) {
  const { run } = state;
  const cleared = run.cleared.length;
  const suitBlurbs = Object.entries(SUITS).map(([id, s]) =>
    `<div class="suit-blurb">${suitIcon(id, 30)}<div><b style="color:${s.color}">${s.name}</b><br>${s.motto}</div></div>`).join('');
  return `<div class="stage title-stage">
    <div class="title-row">
      <div>
        <h1 class="title">ASHEN COURT</h1>
        <p class="subtitle">Climb 14 duels, counter the scouted enemy hand, chain suit combos, take the Ember Throne.</p>
        <div class="howto">${suitBlurbs}</div>
        ${endlessPanelHTML(run)}
      </div>
      <div class="panel saved-panel">
        <h3>${state.hasSave ? 'SAVED BUILD' : 'YOUR BUILD'}</h3>
        <div class="row"><span>Progress</span><b>${cleared} / 14 nodes cleared</b></div>
        <div class="row"><span>Health</span><b>♥ ${run.hp} / ${run.maxHp}</b></div>
        <div class="row"><span>Gold</span><b>◉ ${run.gold}</b></div>
        <div class="row"><span>Deck</span><b>${run.deck.length} cards (${run.deck.filter((d) => d.up).length} upgraded)</b></div>
        ${relicRow(run)}
        <div class="saved-actions">
          <button class="btn" data-action="continue">${cleared >= 14 ? '♜ Enter Endless Court' : cleared ? '▶ Continue climb' : '▶ Begin the climb'}</button>
          <button class="btn ghost" data-action="new-run">↻ New run</button>
        </div>
        <p class="saved-help">Pick a glowing node. Press 1–6 to select a card and preview its combo, click again or Enter to play it, E ends turn, Esc opens the menu. Progress saves automatically.</p>
      </div>
    </div>
    ${mapHTML(run)}
  </div>`;
}

/* ---------------- the duel table ---------------- */

function statusChips(battle) {
  const chips = [];
  if (battle.enemyBlock > 0) chips.push(`<span class="chip block">▣ Block ${battle.enemyBlock}</span>`);
  if (battle.burn > 0) chips.push(`<span class="chip burn">♨ Burn ${battle.burn}</span>`);
  if (battle.weaken > 0) chips.push(`<span class="chip weaken">▼ Weaken ${battle.weaken}</span>`);
  if (battle.expose > 0) chips.push(`<span class="chip expose">◎ Expose ${battle.expose}</span>`);
  if (battle.enemyStrength > 0) chips.push(`<span class="chip str">▲ Strength +${battle.enemyStrength}</span>`);
  return chips.join('') || '<span class="chip">No status effects</span>';
}

function floatersHTML(battle, target) {
  const list = battle.floaters.filter((f) => f.target === target);
  if (!list.length) return '';
  return `<div class="floaters">${list.map((f, i) =>
    `<div class="floater ${f.kind}" style="margin-left:${(i - (list.length - 1) / 2) * 110}px">${esc(f.text)}</div>`).join('')}</div>`;
}

/** Targeting arc from the selected card to its target, drawn over the table. */
function targetingArc(battle, preview) {
  if (!preview) return '';
  const count = battle.hand.length;
  const w = count > 5 ? 158 : 184;
  const total = count * w + (count - 1) * 10;
  const fromX = 20 + (1050 - total) / 2 + w / 2 + preview.index * (w + 10);
  const fromY = 552;
  const [toX, toY] = preview.target === 'enemy' ? [432, 288] : [146, 196];
  // Bow through the channel left of the preview bar so the arrow never crosses its text.
  const c1x = Math.min(fromX - 130, 220);
  return `<svg class="target-arc" viewBox="0 0 1280 800" preserveAspectRatio="none" aria-hidden="true">
    <defs><marker id="arc-head" markerWidth="16" markerHeight="16" refX="11" refY="8" orient="auto" markerUnits="userSpaceOnUse">
      <path d="M0 0 L16 8 L0 16 Z" fill="#ffc93c" stroke="#0b0e16" stroke-width="1.5"/></marker></defs>
    <path d="M${fromX} ${fromY} C ${c1x} 462, 278 368, ${toX} ${toY}"
      fill="none" stroke="#ffc93c" stroke-width="5" stroke-dasharray="13 9" stroke-linecap="round"
      marker-end="url(#arc-head)" class="arc-line"/>
    <circle cx="${fromX}" cy="${fromY}" r="9" fill="#ffc93c" stroke="#0b0e16" stroke-width="3"/>
    <circle cx="${toX}" cy="${toY}" r="17" fill="none" stroke="#ffc93c" stroke-width="4" class="arc-ring"/>
  </svg>`;
}

/** The preview bar: exact combo math + what the card does to the scouted NEXT. */
function previewBarHTML(state, preview) {
  const { battle } = state;
  if (!preview) {
    const lastSuit = battle.lastSuit ? SUITS[battle.lastSuit] : null;
    return `<div class="preview-bar idle">
      <div class="pv-main"><b>Select a card</b> <span>— click, hover, or press 1–${Math.max(1, battle.hand.length)} to preview its combo math before you commit.</span></div>
      <div class="pv-counter">${lastSuit
        ? `Last suit <b style="color:${lastSuit.color}">${lastSuit.name}</b> — a different suit combos <b>+3</b>${battle.lastSuit === 'tide' ? ', Tide → Ember <b>+5</b>' : ''}.`
        : 'Chain <b>different suits</b> for Combo <b>+3</b> — Tide → Ember <b>+5</b>.'}</div>
    </div>`;
  }
  const { card } = preview;
  const suit = SUITS[card.suit];
  return `<div class="preview-bar">
    <div class="pv-main">
      <span class="pv-name" style="color:${suit.color}">${esc(card.name)}</span>
      <span class="pv-math">${esc(preview.mathLine)}</span>
      ${preview.effects.length ? `<span class="pv-effects">${esc(preview.effects.join(' · '))}</span>` : ''}
    </div>
    <div class="pv-counter">◎ ${esc(preview.counterNote)}</div>
    <div class="pv-actions">
      <button class="btn pv-play" data-action="play-selected" ${preview.affordable ? '' : 'disabled'}>
        ${preview.affordable ? `▶ PLAY · ${card.cost}⚡` : `NEED ${card.cost}⚡`}</button>
      <button class="btn ghost pv-cancel" data-action="cancel-select">Esc</button>
    </div>
  </div>`;
}

export function showBattleScreen(state) {
  const { run, battle } = state;
  const enemy = ENEMIES[battle.enemyId];
  const captain = battle.captainId ? CAPTAIN_BY_ID[battle.captainId] : null;
  const node = NODE_BY_ID[battle.nodeId];
  const intent = currentIntent(battle);
  const intentCls = intent.kind === 'block' ? 'safe' : intent.kind === 'buff' ? 'buff' : '';
  const selected = (state.selected != null && battle.hand[state.selected] && !battle.over) ? state.selected : null;
  const preview = selected != null ? previewCard(run, battle, selected) : null;
  const hand = battle.hand.map((entry, i) => {
    const card = resolveCard(entry);
    return cardHTML(entry, {
      key: i + 1, disabled: !!battle.over, action: `select-${i}`,
      selected: i === selected, unaffordable: card.cost > battle.energy,
    });
  }).join('');
  const lastSuit = battle.lastSuit ? SUITS[battle.lastSuit] : null;
  const revealed = revealedEnemyCards(battle);
  const revealedHTML = revealed.map((c) => `
    <div class="enemy-card ${c.suit}${preview && c.when === 'NEXT' ? ' countered' : ''}">
      <div class="ec-when">${c.when} · ${preview && c.when === 'NEXT' ? 'COUNTERED ◎' : 'REVEALED'}</div>
      <div class="ec-head"><span class="ec-name">${esc(c.name)}</span><span class="ec-cost">${c.cost}</span></div>
      <div class="ec-art">${artBadge(c.suit, intentEmblem(c.kind, c.suit, 27), 44)}<div><div class="ec-num">${esc(c.headline)}</div>
        <div class="ec-label">${c.label}</div></div></div>
      <div class="ec-text">${esc(c.text)}</div>
    </div>`).join('');
  return `<div class="stage battle-stage">
    ${hudHTML(state, battle.endlessDepth
      ? `ENDLESS · DEPTH ${battle.endlessDepth} · BEST ${run.endless?.bestDepth ?? battle.endlessDepth} · Turn ${battle.turn}`
      : `${actForColumn(node.col).name} · ${node.kind.toUpperCase()} · Turn ${battle.turn}`)}
    <div class="battle-main">
      <div class="panel fighter player-box">
        <div class="fighter-label">CHALLENGER (YOU)</div>
        <div class="${battle.shakePlayer ? 'shake' : ''}">${portraitSVG('challenger', '#ffd166')}</div>
        ${floatersHTML(battle, 'player')}
        ${hpBar(run.hp, run.maxHp, 'player')}
        <div class="status-row">
          ${battle.block > 0 ? `<span class="chip block big-chip">▣ Block ${battle.block}</span>` : '<span class="chip big-chip">No block</span>'}
          ${battle.playerBurn > 0 ? `<span class="chip burn big-chip">♨ Burn ${battle.playerBurn}</span>` : ''}
          ${battle.playerWeaken > 0 ? `<span class="chip weaken big-chip">▼ Weakened</span>` : ''}
        </div>
        <div class="energy-row"><div class="energy-orb">${battle.energy}/${battle.maxEnergy}</div>
          <div class="energy-label">ENERGY<br><span>spend it or lose it</span></div></div>
        <div class="combo-meter">${lastSuit
          ? `Last suit: <b style="color:${lastSuit.color}">${lastSuit.name}</b> — different suit = Combo <b>+3</b>${battle.lastSuit === 'tide' ? ', Ember <b>+5</b>!' : '.'}`
          : 'Different suits chain Combo <b>+3</b> · Tide → Ember <b>+5</b>'}</div>
      </div>
      <div class="fighter enemy-box">
        <div class="enemy-name">${esc(captain ? captain.name : enemy.name)}</div>
        <div class="enemy-title">${esc(captain ? captain.title : enemy.title)}${battle.endlessDepth ? ` · DEPTH ${battle.endlessDepth} (+18% HP/depth)` : ''}${intent.phase2 ? ' · ENRAGED PHASE' : ''}</div>
        ${captain ? `<div class="chip str" title="${esc(captain.traitText)}">⚔ ${esc(captain.traitText)}</div>` : ''}
        <div class="intent ${intentCls}"><small>NEXT</small> ${esc(describeIntent(intent, battle.enemyStrength, battle.weaken))}</div>
        <div class="enemy-stage">
          <div class="${battle.shakeEnemy ? 'shake' : ''}${preview?.target === 'enemy' ? ' targeted' : ''}">${portraitSVG(enemy.portrait, captain ? captain.hue : enemy.hue)}</div>
          <div class="enemy-hand">
            <div class="enemy-hand-label">${captain ? `${esc(captain.name)}'s hand` : enemy.name.includes('Regent') ? "Regent's hand" : `${esc(enemy.name)}'s hand`} — scouted</div>
            <div class="enemy-cards">${revealedHTML}
              <div class="enemy-backs">${[-14, 0, 14].map((deg, i) =>
                `<span class="back-card" style="transform:translateX(${(i - 1) * 24}px) rotate(${deg}deg)"></span>`).join('')}
                <div class="backs-label">3 hidden</div></div>
            </div>
          </div>
        </div>
        ${floatersHTML(battle, 'enemy')}
        ${hpBar(battle.enemyHp, battle.enemyMaxHp)}
        <div class="status-row">${statusChips(battle)}</div>
      </div>
      <div class="panel log-panel">
        <h3>DUEL LOG</h3>
        <div class="log-lines">${battle.log.slice(-2).map((l) => `<p>${esc(l)}</p>`).join('')}</div>
        <div class="piles">
          <div class="pile"><div class="n">${battle.drawPile.length}</div><div class="l">DRAW PILE</div></div>
          <div class="pile"><div class="n">${battle.discard.length}</div><div class="l">DISCARD</div></div>
          <div class="pile"><div class="n">${run.deck.length}</div><div class="l">DECK</div></div>
        </div>
        <h3>RELICS</h3>
        ${relicRow(run)}
      </div>
    </div>
    ${previewBarHTML(state, preview)}
    <div class="battle-bottom">
      <div class="hand${battle.hand.length > 5 ? ' six' : ''}">${hand || '<p style="font-size:19px;color:var(--muted);padding:60px 0">Hand empty — end your turn.</p>'}</div>
      <button class="btn end-turn" data-action="end-turn" ${battle.over ? 'disabled' : ''}>END TURN<small>press E · enemy acts next</small></button>
    </div>
    ${targetingArc(battle, preview)}
    ${battle.over ? `<div class="banner"><div class="word ${battle.over === 'lost' ? 'lost' : ''}">${battle.over === 'won' ? 'VICTORY' : 'DEFEAT'}</div></div>` : ''}
  </div>`;
}

/* ---------------- reward / deckbuilding ---------------- */

/** One line per owned relic: what it actually does, not just its name. */
function relicEffectsHTML(run) {
  if (!run.relics.length) return '<p class="relic-effect">No relics yet — fell an elite to claim one.</p>';
  return run.relics.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<p class="relic-effect"><b>${r.icon} ${esc(r.name)}</b><span>${esc(r.text)}</span></p>`;
  }).join('');
}

/** Deck curve from the real deck: suit mix (combo fuel) and energy costs. */
function deckCurveHTML(run) {
  const cards = run.deck.map(resolveCard);
  const maxSuit = Math.max(1, ...Object.keys(SUITS).map((s) => cards.filter((c) => c.suit === s).length));
  const suitRows = Object.entries(SUITS).map(([id, s]) => {
    const n = cards.filter((c) => c.suit === id).length;
    return `<div class="curve-row">${suitIcon(id, 18)}<span class="curve-label" style="color:${s.color}">${s.name}</span>
      <span class="curve-track"><span class="curve-fill" style="width:${(n / maxSuit) * 100}%;background:${s.color}"></span></span>
      <b>${n}</b></div>`;
  }).join('');
  const costs = [0, 1, 2, 3].map((cost) => cards.filter((c) => c.cost === cost).length);
  const maxCost = Math.max(1, ...costs);
  const costCols = costs.map((n, cost) =>
    `<div class="cost-col"><b>${n}</b><span class="cost-bar" style="height:${8 + (n / maxCost) * 44}px"></span><span>${cost}⚡</span></div>`).join('');
  const avg = (cards.reduce((sum, c) => sum + c.cost, 0) / Math.max(1, cards.length)).toFixed(1);
  return `<div class="curve-grid"><div>${suitRows}</div>
    <div class="cost-curve">${costCols}</div></div>
    <p class="curve-note">Avg cost ${avg}⚡ · ${cards.filter((c) => c.up).length} upgraded · mix suits to chain combos.</p>`;
}

export function showRewardScreen(state) {
  const { run, reward } = state;
  const upgradeDemo = run.deck.find((d) => !d.up) || { id: 'cinder-slash', up: false };
  return `<div class="stage">
    ${hudHTML(state, 'Spoils of the duel')}
    <div class="screen-head">
      <h2>DUEL WON · +${reward.gold} GOLD</h2>
      <p>Choose one card for your deck${reward.relic ? ` — and claim the relic <b style="color:var(--gold)">${reward.relic.icon} ${esc(reward.relic.name)}</b> (${esc(reward.relic.text)})` : ''}.</p>
    </div>
    <div class="deckbuild-grid">
      <div style="display:flex;flex-direction:column;gap:12px">
        <div class="reward-row">
          ${reward.cards.map((entry, i) => cardHTML(entry, { size: 'big', action: `reward-${i}` })).join('')}
        </div>
        <div class="center-actions">
          <button class="btn ghost" data-action="reward-skip">Skip — keep the deck lean</button>
        </div>
        <div class="scale-strip">♛ ELITE = RELIC &nbsp;·&nbsp; ◉ SHOP &nbsp;·&nbsp; ♨ REST +35% HP &nbsp;·&nbsp; ⚒ SMITH UPGRADE</div>
        <div class="build-panels">
          <div class="panel"><h3>YOUR RELICS · ${run.relics.length} — WHAT THEY DO</h3>
            <div style="margin-top:8px">${relicEffectsHTML(run)}</div></div>
          <div class="panel"><h3>DECK CURVE · ${run.deck.length} CARDS</h3>
            <div style="margin-top:8px">${deckCurveHTML(run)}</div></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;min-height:0">
        <div class="panel">
          <h3>UPGRADE AT THE SMITH (BASE → +)</h3>
          <div class="upgrade-compare" style="margin-top:9px">
            ${cardHTML({ id: upgradeDemo.id, up: false }, { size: 'small' })}
            <div class="arrow">→</div>
            ${cardHTML({ id: upgradeDemo.id, up: true }, { size: 'small' })}
          </div>
        </div>
        <div class="panel" style="flex:1;overflow:hidden">
          <h3>YOUR DECK · ${run.deck.length} CARDS</h3>
          <div class="deck-grid" style="margin-top:9px">${run.deck.map(miniCardHTML).join('')}</div>
        </div>
      </div>
    </div>
  </div>`;
}

/* ---------------- shop / rest / smith ---------------- */

export function showShopScreen(state) {
  const { run, shopItems } = state;
  const items = shopItems.map((item, i) => {
    let visual;
    if (item.kind === 'card') visual = cardHTML(item.entry, {});
    else if (item.kind === 'relic') visual = `<div class="panel" style="width:178px;height:252px;text-align:center;display:flex;flex-direction:column;justify-content:center;gap:10px">
        <div style="font-size:56px">${item.relic.icon}</div><b style="font-size:20px;color:var(--gold)">${esc(item.relic.name)}</b>
        <p style="font-size:15.5px;color:var(--muted)">${esc(item.relic.text)}</p></div>`;
    else visual = `<div class="panel" style="width:178px;height:252px;text-align:center;display:flex;flex-direction:column;justify-content:center;gap:10px">
        <div style="font-size:56px">♥</div><b style="font-size:20px;color:#4ade80">Ember Tonic</b>
        <p style="font-size:15.5px;color:var(--muted)">Heal 18 HP now.</p></div>`;
    return `<div class="shop-item">${visual}
      <div class="price">◉ ${item.price} gold</div>
      <button class="btn" data-action="buy-${i}" ${run.gold < item.price || item.sold ? 'disabled' : ''}>${item.sold ? 'SOLD' : 'Buy'}</button></div>`;
  }).join('');
  return `<div class="stage">
    ${hudHTML(state, 'Act III · The Ash Market')}
    <div class="screen-head"><h2>THE ASH MARKET</h2>
      <p>“Cards, relics, tonics — everything the Regent taxed, half price.” You hold ◉ ${run.gold}.</p></div>
    <div class="shop-row">${items}</div>
    <div class="center-actions"><button class="btn ghost" data-action="leave-shop">Leave the market →</button></div>
  </div>`;
}

export function showRestScreen(state) {
  const { run } = state;
  const heal = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * 0.35));
  return `<div class="stage">
    ${hudHTML(state, 'The Ember Shrine')}
    <div class="screen-head"><h2>EMBER SHRINE</h2><p>The coals remember challengers who rested — and those who did not.</p></div>
    <div style="flex:1;display:flex;align-items:center;justify-content:center;gap:26px">
      <div style="font-size:150px;filter:drop-shadow(0 0 34px rgba(255,122,77,.8))">♨</div>
      <div class="panel" style="width:430px;display:flex;flex-direction:column;gap:13px">
        <div class="row" style="display:flex;justify-content:space-between;font-size:18px"><span>Health now</span><b>♥ ${run.hp}/${run.maxHp}</b></div>
        <div class="row" style="display:flex;justify-content:space-between;font-size:18px"><span>Resting heals</span><b style="color:#4ade80">+${heal} HP</b></div>
        ${hpBar(run.hp, run.maxHp, 'player')}
        <button class="btn" data-action="rest">Rest and heal +${heal}</button>
        <button class="btn ghost" data-action="rest-skip">Press on without resting</button>
      </div>
    </div>
  </div>`;
}

export function showSmithScreen(state) {
  const { run } = state;
  const options = run.deck.map((entry, i) => entry.up ? '' :
    `<button class="mini-card" data-action="smith-${i}" style="cursor:pointer">${suitIcon(resolveCard(entry).suit, 20)}
      <span class="mc-cost">${resolveCard(entry).cost}</span>${esc(resolveCard(entry).name)} → <b>${esc(resolveCard({ ...entry, up: true }).name)}</b></button>`).join('');
  const demo = run.deck.find((d) => !d.up) || { id: 'magma-fist', up: false };
  return `<div class="stage">
    ${hudHTML(state, 'The Court Smith')}
    <div class="screen-head"><h2>COURT SMITH</h2><p>“One card, reforged stronger. Choose well, challenger.”</p></div>
    <div class="deckbuild-grid">
      <div class="panel"><h3>CHOOSE A CARD TO UPGRADE</h3>
        <div class="deck-grid" style="margin-top:11px">${options || '<p>Every card is already upgraded.</p>'}</div>
        <div class="center-actions" style="margin-top:16px"><button class="btn ghost" data-action="smith-skip">Leave without upgrading</button></div>
      </div>
      <div class="panel"><h3>WHAT “+” MEANS</h3>
        <div class="upgrade-compare" style="margin-top:11px">
          ${cardHTML({ id: demo.id, up: false }, { size: 'small' })}<div class="arrow">→</div>
          ${cardHTML({ id: demo.id, up: true }, { size: 'small' })}
        </div>
        <p style="color:var(--muted);font-size:15.5px;margin-top:11px;line-height:1.45">Upgraded cards keep their cost and suit — combos still chain — but every number grows.</p>
      </div>
    </div>
  </div>`;
}

/* ---------------- victory / defeat ---------------- */

function ledgerHTML(run) {
  const rows = run.ledger.map((entry) => {
    const cls = entry.result === 'WON' ? 'won' : (entry.result === 'LOST' || entry.result === 'DEFEAT') ? 'lost' : 'other';
    return `<tr><td>${esc(entry.node)}</td><td style="color:var(--muted)">${esc(entry.enemy)}</td>
      <td class="res ${cls}">${esc(entry.result)}</td></tr>`;
  }).join('');
  return `<table class="ledger">${rows || '<tr><td>No duels yet.</td></tr>'}</table>`;
}

function runStatsHTML(run) {
  const s = run.stats;
  const boxes = [
    [s.duelsWon, 'DUELS WON'], [s.turns, 'TURNS TAKEN'], [s.damageDealt, 'DAMAGE DEALT'],
    [s.cardsPlayed, 'CARDS PLAYED'], [run.deck.length, 'FINAL DECK'], [s.goldEarned, 'GOLD EARNED'],
  ];
  return `<div class="stats-grid">${boxes.map(([n, l]) =>
    `<div class="stat-box"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('')}</div>`;
}

export function showVictoryScreen(state) {
  const { run } = state;
  return `<div class="stage">
    ${hudHTML(state, 'The Ember Throne is yours')}
    <div>
      <div class="victory-word">VICTORY</div>
      <p class="subtitle" style="text-align:center">The Ashen Regent falls. The court kneels. Long live the challenger — ♥ ${run.hp}/${run.maxHp} HP remaining.</p>
    </div>
    <div class="end-layout">
      <div style="display:flex;flex-direction:column;gap:12px;min-height:0">
        ${runStatsHTML(run)}
        <div class="panel" style="flex:1;overflow:hidden"><h3>RELICS CLAIMED</h3>
          <div style="margin-top:9px">${relicRow(run)}</div>
          <h3 style="margin-top:14px">FINAL DECK · ${run.deck.length} CARDS</h3>
          <div class="deck-grid" style="margin-top:9px">${run.deck.map(miniCardHTML).join('')}</div>
        </div>
      </div>
      <div class="panel" style="overflow:hidden"><h3>CAMPAIGN LEDGER · ${run.cleared.length}/14 NODES</h3>
        <div style="margin-top:8px">${ledgerHTML(run)}</div>
      </div>
    </div>
    <div class="center-actions">
      <button class="btn" data-action="endless">♜ Enter Endless Court — duel forever</button>
      <button class="btn ghost" data-action="new-run">↻ New run — climb again</button>
      <button class="btn ghost" data-action="ends">Both endings</button>
      <button class="btn ghost" data-action="to-map">View the campaign map</button>
    </div>
  </div>`;
}

/** The endless run ends: depth reached, best depth, straight back in or to the map. */
export function showEndlessEndScreen(state) {
  const { run } = state;
  const result = state.endlessResult || { depth: 0, bestDepth: run.endless?.bestDepth || 0 };
  const record = result.depth >= result.bestDepth && result.depth > 0;
  return `<div class="stage">
    ${hudHTML(state, 'The Endless Court keeps its record')}
    <div>
      <div class="victory-word defeat-word">DEPTH ${result.depth}</div>
      <p class="subtitle" style="text-align:center">You fell at depth ${result.depth} of the Endless Court.
      ${record ? 'A new best depth — the court carves it in ash.' : `Best depth reached: ${result.bestDepth}.`}
      Your campaign build is untouched, HP restored to what you carried in.</p>
    </div>
    <div class="end-layout" style="flex:none">
      <div class="panel" style="text-align:center;padding:22px">
        <div class="stats-grid">
          <div class="stat-box"><div class="n">${result.depth}</div><div class="l">DEPTH REACHED</div></div>
          <div class="stat-box"><div class="n">${result.bestDepth}</div><div class="l">BEST DEPTH</div></div>
          <div class="stat-box"><div class="n">+18%</div><div class="l">ENEMY HP / DEPTH</div></div>
          <div class="stat-box"><div class="n">+1</div><div class="l">STRENGTH / 2 DEPTHS</div></div>
          <div class="stat-box"><div class="n">${run.deck.length}</div><div class="l">DECK CARDS</div></div>
          <div class="stat-box"><div class="n">${run.relics.length}</div><div class="l">RELICS</div></div>
        </div>
      </div>
    </div>
    <div class="center-actions">
      <button class="btn" data-action="endless">♜ Enter Endless Court again</button>
      <button class="btn ghost" data-action="to-map">View the campaign map</button>
      <button class="btn ghost" data-action="new-run">↻ New run — climb again</button>
    </div>
  </div>`;
}

export function showDefeatScreen(state) {
  const { run } = state;
  const last = run.ledger[run.ledger.length - 1];
  return `<div class="stage">
    ${hudHTML(state, 'The climb ends here')}
    <div>
      <div class="victory-word defeat-word">DEFEAT</div>
      <p class="subtitle" style="text-align:center">${last ? `${esc(last.enemy)} ends your climb at ${esc(last.node)}.` : 'The court keeps its throne.'}
      You cleared ${run.cleared.length} of 14 nodes. Rise again at full health — the ledger keeps the fall.</p>
    </div>
    <div class="end-layout">
      <div style="display:flex;flex-direction:column;gap:12px;min-height:0">
        ${runStatsHTML(run)}
        <div class="panel" style="flex:1;overflow:hidden"><h3>RELICS CLAIMED</h3>
          <div style="margin-top:9px">${relicRow(run)}</div>
          <h3 style="margin-top:14px">DECK THAT FELL · ${run.deck.length} CARDS</h3>
          <div class="deck-grid" style="margin-top:9px">${run.deck.map(miniCardHTML).join('')}</div>
        </div>
      </div>
      <div class="panel" style="overflow:hidden"><h3>CAMPAIGN LEDGER · ${run.cleared.length}/14 NODES</h3>
        <div style="margin-top:8px">${ledgerHTML(run)}</div>
      </div>
    </div>
    <div class="center-actions">
      <button class="btn" data-action="rise-again">↻ Rise again — retry this duel</button>
      <button class="btn ghost" data-action="ends">Both endings</button>
      <button class="btn ghost" data-action="new-run">Abandon — new run</button>
    </div>
  </div>`;
}

/**
 * Both endings of one climb, side by side: the fall(s) recorded in the ledger
 * and the triumph that followed. Reached from the victory and defeat screens.
 */
export function showEndsScreen(state) {
  const { run } = state;
  const falls = run.ledger.filter((e) => e.result === 'DEFEAT' || e.result === 'LOST');
  const wins = run.ledger.filter((e) => e.result === 'WON');
  const won = run.cleared.includes('n11');
  const ledgerRows = (rows) => rows.map((entry) => {
    const cls = entry.result === 'WON' ? 'won' : 'lost';
    return `<tr><td>${esc(entry.node)}</td><td style="color:var(--muted)">${esc(entry.enemy)}</td>
      <td class="res ${cls}">${esc(entry.result)}</td></tr>`;
  }).join('');
  return `<div class="stage">
    ${hudHTML(state, 'Both endings of the climb')}
    <div class="ends-head">TWO ENDINGS · ONE CLIMB</div>
    <div class="ends-grid">
      <div class="panel end-panel defeat-panel">
        <div class="end-word defeat-word">DEFEAT</div>
        <p class="end-sub">${falls.length
          ? `${esc(falls[falls.length - 1].enemy)} ended the first climb at ${esc(falls[falls.length - 1].node)}.`
          : 'No fall recorded — a flawless climb.'}</p>
        <div class="stats-grid ends-stats">
          <div class="stat-box"><div class="n">${falls.length}</div><div class="l">FALLS</div></div>
          <div class="stat-box"><div class="n">${run.cleared.length}/14</div><div class="l">NODES</div></div>
          <div class="stat-box"><div class="n">${run.deck.length}</div><div class="l">DECK</div></div>
        </div>
        <table class="ledger ends-ledger">${falls.length ? ledgerRows(falls.slice(-4))
          : '<tr><td>The court never took this challenger.</td><td class="res won">UNBOWED</td></tr>'}</table>
        ${falls.length > 4 ? `<p class="end-note">Showing last 4 of ${falls.length} falls.</p>` : ''}
        <h3 style="margin-top:12px">DECK THAT FELL · ALL ${run.deck.length} CARDS</h3>
        <div class="deck-grid compact" style="margin-top:8px">${run.deck.map(miniCardHTML).join('')}</div>
        <p class="end-note">Rise again at full health — the ledger keeps the fall.</p>
      </div>
      <div class="panel end-panel victory-panel">
        <div class="end-word">VICTORY</div>
        <p class="end-sub">${won
          ? `The Ashen Regent falls. The court kneels — ♥ ${run.hp}/${run.maxHp} HP remaining.`
          : 'The Ember Throne still waits at the top of the climb.'}</p>
        <div class="stats-grid ends-stats">
          <div class="stat-box"><div class="n">${run.stats.duelsWon}</div><div class="l">DUELS WON</div></div>
          <div class="stat-box"><div class="n">${run.stats.damageDealt}</div><div class="l">DAMAGE</div></div>
          <div class="stat-box"><div class="n">${run.stats.cardsPlayed}</div><div class="l">CARDS PLAYED</div></div>
        </div>
        <h3>CAMPAIGN LEDGER · ${wins.length > 10 ? `LAST 10 OF ${wins.length} WINS` : `ALL ${wins.length} WINS`}</h3>
        <table class="ledger ends-ledger compact-ledger">${wins.length ? ledgerRows(wins.slice(-10))
          : '<tr><td>No duel won yet.</td><td class="res lost">—</td></tr>'}</table>
        <h3 style="margin-top:10px">RELICS CLAIMED · ${run.relics.length}</h3>
        <div style="margin-top:8px">${relicRow(run)}</div>
        <p class="end-note">14 duels · 36 cards · 12 relics · 4 suit schools · 3 acts.</p>
      </div>
    </div>
    <div class="center-actions">
      <button class="btn" data-action="new-run">↻ New run — climb again</button>
      <button class="btn ghost" data-action="to-map">View the campaign map</button>
    </div>
  </div>`;
}

/* ---------------- shell ---------------- */

export function renderApp(root, state) {
  const screens = {
    map: showTitleAndMap, battle: showBattleScreen, reward: showRewardScreen,
    shop: showShopScreen, rest: showRestScreen, smith: showSmithScreen,
    victory: showVictoryScreen, defeat: showDefeatScreen, ends: showEndsScreen,
    'endless-end': showEndlessEndScreen,
  };
  let html = (screens[state.screen] || showTitleAndMap)(state);
  if (state.menuOpen) {
    html += `<div class="menu-overlay"><div class="panel menu-box">
      <h2>ASHEN COURT</h2>
      <p>Counter the telegraphed intent. Chain different suits for Court Combo +3 (Tide → Ember +5).
      Burn ticks, Weaken softens attacks, Expose makes hits land half again as hard.
      Fell the Regent to unlock the <b>Endless Court</b>: duel forever, +18% enemy HP each depth,
      +1 Strength every 2 depths, a Rival Captain with a unique trait every third depth,
      best depth recorded in your saved build.</p>
      <p><b>Keys:</b> 1–6 select a card (preview shows the combo math) · Enter or click again plays it · E end turn · Esc cancel / menu</p>
      <button class="btn" data-action="menu-close">Resume</button>
      <button class="btn ghost" data-action="to-map">Campaign map</button>
      <button class="btn ghost" data-action="new-run">Abandon run — start over</button>
    </div></div>`;
  }
  if (state.toast) html += `<div class="toast">${esc(state.toast)}</div>`;
  root.innerHTML = html;
}
