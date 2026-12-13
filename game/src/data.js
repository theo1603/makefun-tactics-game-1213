// Ember Banner — original turn-based tactics. All names, map and numbers are original.
export const COLS = 13, ROWS = 9, TILE = 64;
export const BOARD_X = 28, BOARD_Y = 104;

// . plain  F forest  W water  ^ high ground  # ruined wall  = bridge  , meadow flowers
export const MAP = [
  "..F...W...F..",
  ".F..^^W..F.#.",
  "...F..=...^^.",
  "..#...W.F....",
  ".F....W..#F..",
  "....F.=....F.",
  ".^^...W..F...",
  "..F.#.W...^^.",
  ".....FW.F....",
];
export const TERRAIN = {
  '.': { name: 'Grassland', cost: 1, def: 0, note: 'Open ground.' },
  ',': { name: 'Meadow', cost: 1, def: 0, note: 'Open ground.' },
  'F': { name: 'Emberwood', cost: 2, def: 2, note: '+2 DEF, costs 2 to enter.' },
  'W': { name: 'River Sarn', cost: 99, def: 0, note: 'Impassable. Cross at a bridge.' },
  '^': { name: 'High ground', cost: 2, def: 1, atk: 2, note: '+1 DEF, +2 ATK, costs 2.' },
  '#': { name: 'Ruined wall', cost: 99, def: 0, note: 'Impassable. Blocks the way.' },
  '=': { name: 'Stone bridge', cost: 1, def: 0, note: 'Cross the river here.' },
};

// cls: move, atk, def, hp, range [min,max], speed (initiative order), weapon kind
export const CLASSES = {
  knight: { label: 'Knight',   hp: 34, atk: 11, def: 5, move: 4, range: [1, 1], speed: 5, kind: 'sword',  desc: 'Armoured front line. Shrugs off blows.' },
  lancer: { label: 'Lancer',   hp: 28, atk: 12, def: 3, move: 6, range: [1, 1], speed: 8, kind: 'lance',  desc: 'Fast rider. Charges the flanks.' },
  archer: { label: 'Archer',   hp: 22, atk: 10, def: 2, move: 4, range: [2, 3], speed: 7, kind: 'bow',    desc: 'Shoots over 2–3 tiles. Cannot counter up close.' },
  mage:   { label: 'Pyromancer', hp: 20, atk: 14, def: 1, move: 4, range: [1, 2], speed: 6, kind: 'magic', desc: 'Ember magic ignores half of DEF.' },
  healer: { label: 'Lanternbearer', hp: 21, atk: 6, def: 2, move: 5, range: [1, 2], speed: 9, kind: 'heal', desc: 'Restores 14 HP to an ally in range.' },
  brute:  { label: 'Ash Brute', hp: 38, atk: 12, def: 4, move: 3, range: [1, 1], speed: 3, kind: 'axe',   desc: 'Slow, huge, hits like a falling gate.' },
  stalker:{ label: 'Thorn Stalker', hp: 24, atk: 11, def: 2, move: 6, range: [1, 1], speed: 10, kind: 'dagger', desc: 'Darts through the trees to stab.' },
  slinger:{ label: 'Cinder Slinger', hp: 21, atk: 9, def: 1, move: 4, range: [2, 3], speed: 7, kind: 'bow', desc: 'Hurls burning stones from afar.' },
  hexer:  { label: 'Gloom Hexer', hp: 20, atk: 13, def: 1, move: 4, range: [1, 2], speed: 6, kind: 'magic', desc: 'Curse-fire that eats through armour.' },
  warden: { label: 'Warden of Ash', hp: 46, atk: 14, def: 6, move: 4, range: [1, 2], speed: 4, kind: 'axe', desc: 'The banner-thief. Defeat him to end it.' },
};

export const ROSTER = [
  // player — the Ember Banner company (west bank)
  { id: 'p1', side: 'player', cls: 'knight', name: 'Ser Branna', x: 2, y: 4 },
  { id: 'p2', side: 'player', cls: 'lancer', name: 'Tomas Vale', x: 1, y: 6 },
  { id: 'p3', side: 'player', cls: 'archer', name: 'Wren Hallow', x: 1, y: 2 },
  { id: 'p4', side: 'player', cls: 'mage',   name: 'Ilya Ember', x: 0, y: 4 },
  { id: 'p5', side: 'player', cls: 'healer', name: 'Sister Noor', x: 0, y: 6 },
  // enemy — the Ashen Host (east bank)
  { id: 'e1', side: 'enemy', cls: 'brute',   name: 'Ghor the Wall', x: 10, y: 4 },
  { id: 'e2', side: 'enemy', cls: 'stalker', name: 'Vex Thorn', x: 9, y: 1 },
  { id: 'e3', side: 'enemy', cls: 'slinger', name: 'Pell Cinder', x: 11, y: 2 },
  { id: 'e4', side: 'enemy', cls: 'hexer',   name: 'Mother Gloom', x: 11, y: 6 },
  { id: 'e5', side: 'enemy', cls: 'stalker', name: 'Sable Rook', x: 9, y: 7 },
  { id: 'e6', side: 'enemy', cls: 'warden',  name: 'Kaizar, Warden of Ash', x: 12, y: 4 },
];

export const STORY = [
  'The Ashen Host stole the Ember Banner and fled east across the River Sarn.',
  'Lead five companions over the bridges, use forest and high ground,',
  'and defeat Kaizar, Warden of Ash, before your company falls.',
];
