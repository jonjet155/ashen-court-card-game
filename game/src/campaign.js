// campaign.js — the 14-node climb to the Ember Throne, in three acts.
// Nodes sit in columns; some columns offer a branch choice, then paths merge again.
// Kinds: battle, elite, boss, rest (heal), smith (upgrade), shop (buy cards/relics).

export const ACTS = [
  { id:'gate',   name:'ACT I · THE GATE',   columns:[0,3] },
  { id:'court',  name:'ACT II · THE COURT', columns:[4,7] },
  { id:'throne', name:'ACT III · THE THRONE', columns:[8,10] },
];

export const NODES = [
  { id:'n1',  col:0, row:0, kind:'battle', enemy:'gate-warden',      label:'Ashen Gate' },
  { id:'n2a', col:1, row:0, kind:'battle', enemy:'ash-hound',        label:'Kennels' },
  { id:'n2b', col:1, row:1, kind:'battle', enemy:'tide-acolyte',     label:'Flooded Steps' },
  { id:'n3',  col:2, row:0, kind:'battle', enemy:'thorn-duelist',    label:'Briar Yard' },
  { id:'n4',  col:3, row:0, kind:'elite',  enemy:'cinder-knight',    label:'ELITE · Cinder Knight' },
  { id:'n5a', col:4, row:0, kind:'rest',   label:'Ember Shrine · Rest' },
  { id:'n5b', col:4, row:1, kind:'smith',  label:'Court Smith · Upgrade' },
  { id:'n6',  col:5, row:0, kind:'battle', enemy:'gilt-taxman',      label:'Treasury' },
  { id:'n7a', col:6, row:0, kind:'battle', enemy:'mirror-herald',    label:'Hall of Mirrors' },
  { id:'n7b', col:6, row:1, kind:'battle', enemy:'drowned-cantor',   label:'Sunken Chapel' },
  { id:'n8',  col:7, row:0, kind:'elite',  enemy:'thorn-matriarch',  label:'ELITE · Thorn Matriarch' },
  { id:'n9',  col:8, row:0, kind:'shop',   label:'Ash Market · Shop' },
  { id:'n10', col:9, row:0, kind:'battle', enemy:'court-executioner',label:'Execution Yard' },
  { id:'n11', col:10,row:0, kind:'boss',   enemy:'ashen-regent',     label:'BOSS · The Ashen Regent' },
];

export const NODE_BY_ID = Object.fromEntries(NODES.map((n) => [n.id, n]));
export const MAX_COL = Math.max(...NODES.map((n) => n.col));

export function actForColumn(col) {
  return ACTS.find((a) => col >= a.columns[0] && col <= a.columns[1]) || ACTS[ACTS.length - 1];
}

/** Nodes the player may enter next: every node in the next uncleared column. */
export function availableNodes(run) {
  const clearedCols = run.cleared.map((id) => NODE_BY_ID[id].col);
  const nextCol = clearedCols.length ? Math.max(...clearedCols) + 1 : 0;
  if (nextCol > MAX_COL) return [];
  return NODES.filter((n) => n.col === nextCol);
}

export function nodeState(run, node) {
  if (run.cleared.includes(node.id)) return 'cleared';
  if (availableNodes(run).some((n) => n.id === node.id)) return 'available';
  const clearedCols = run.cleared.map((id) => NODE_BY_ID[id].col);
  const nextCol = clearedCols.length ? Math.max(...clearedCols) + 1 : 0;
  return node.col < nextCol ? 'skipped' : 'locked';
}
