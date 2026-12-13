// Ember Banner — a complete original turn-based tactics game.
// Five companions cross the River Sarn to defeat the Ashen Host on a bounded
// 13x9 grid: movement/attack ranges, terrain effects, initiative order,
// enemy AI, counterattacks, healing, win/lose screens and restart.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, MAP, TERRAIN, CLASSES, ROSTER, STORY } from './data.js';
import { drawTerrain, drawUnit, tileCenter, hash, rr } from './art.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const c = canvas.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '7', 10) || 7) >>> 0;
function rng() { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let z = Math.imul(seed ^ (seed >>> 15), 1 | seed); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; }

const key = (x, y) => x + ',' + y;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let screen = 'title';           // title | battle | end
let result = null;              // victory | defeat
let units = [], turn = 1, phase = 'player';
let selected = null, mode = 'move';   // move | action
let moveRange = new Map(), attackTiles = new Set(), pathPreview = [];
let hover = null, cursor = { x: 2, y: 4 };
let busy = false, helpOpen = false, banner = null;
let floaters = [], particles = [], projectiles = [];
let log = [], buttons = [], undoState = null, activeEnemy = null;
let stats = { kills: 0, damageDealt: 0, heals: 0 };
let mouse = { x: 0, y: 0 };

function makeUnits() {
  return ROSTER.map((r, i) => {
    const cls = CLASSES[r.cls];
    const { px, py } = tileCenter(r.x, r.y);
    return { ...r, ...cls, maxHp: cls.hp, hp: cls.hp, acted: false, alive: true,
             px, py, dir: r.side === 'player' ? 1 : -1, swing: 0, lunge: 0, flash: 0, phase: i * 1.37 };
  });
}
function resetGame() {
  units = makeUnits(); turn = 1; phase = 'player'; result = null;
  selected = null; mode = 'move'; moveRange = new Map(); attackTiles = new Set();
  floaters = []; particles = []; projectiles = []; undoState = null; activeEnemy = null;
  stats = { kills: 0, damageDealt: 0, heals: 0 };
  log = ['The company reaches the west bank of the Sarn.', 'Select a blue unit. Cross the bridges, take the high ground.'];
}
const alive = (side) => units.filter((u) => u.alive && u.side === side);
const unitAt = (x, y) => units.find((u) => u.alive && u.x === x && u.y === y);
function say(msg) { log.push(msg); if (log.length > 30) log.shift(); }

// ---------- ranges ----------
function computeMoveRange(u) {
  const range = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null }]]);
  const queue = [range.get(key(u.x, u.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const cost = cur.cost + terrainAt(nx, ny).cost;
      if (cost > u.move) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ !== u) continue;
      const k = key(nx, ny);
      if (!range.has(k) || range.get(k).cost > cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        range.set(k, node); queue.push(node);
      }
    }
  }
  return range;
}
function computeAttackTiles(u, range) {
  const set = new Set();
  for (const node of range.values()) {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - node.x) + Math.abs(y - node.y);
      if (d >= u.range[0] && d <= u.range[1] && !range.has(key(x, y))) set.add(key(x, y));
    }
  }
  return set;
}
function pathTo(node) {
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
}
const inWeaponRange = (u, target) => { const d = dist(u, target); return d >= u.range[0] && d <= u.range[1]; };

function forecast(attacker, defender) {
  const hill = MAP[attacker.y][attacker.x] === '^' ? 2 : 0;
  let def = defender.def + terrainAt(defender.x, defender.y).def;
  if (attacker.kind === 'magic') def = Math.floor(def / 2);
  const dmg = Math.max(1, attacker.atk + hill - def);
  const hit = MAP[defender.y][defender.x] === 'F' ? 80 : 92;
  let counter = null;
  if (defender.alive && defender.kind !== 'heal' && inWeaponRange(defender, attacker)) {
    const hill2 = MAP[defender.y][defender.x] === '^' ? 2 : 0;
    let def2 = attacker.def + terrainAt(attacker.x, attacker.y).def;
    if (defender.kind === 'magic') def2 = Math.floor(def2 / 2);
    counter = Math.max(1, defender.atk + hill2 - def2);
  }
  return { dmg, hit, crit: 10, counter, kills: dmg >= defender.hp };
}

// ---------- selection & player actions ----------
function select(u) {
  selected = u; mode = 'move'; undoState = null;
  moveRange = computeMoveRange(u);
  attackTiles = computeAttackTiles(u, moveRange);
  cursor = { x: u.x, y: u.y };
  sfx.select();
}
function deselect() { selected = null; moveRange = new Map(); attackTiles = new Set(); pathPreview = []; undoState = null; }

async function animateMove(u, path) {
  for (let i = 1; i < path.length; i++) {
    const from = tileCenter(path[i - 1].x, path[i - 1].y);
    const to = tileCenter(path[i].x, path[i].y);
    u.dir = path[i].x > path[i - 1].x ? 1 : path[i].x < path[i - 1].x ? -1 : u.dir;
    sfx.step();
    const t0 = performance.now();
    await new Promise((done) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 150);
        u.px = from.px + (to.px - from.px) * k;
        u.py = from.py + (to.py - from.py) * k - Math.sin(k * Math.PI) * 5;
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    u.x = path[i].x; u.y = path[i].y;
  }
  const end = tileCenter(u.x, u.y); u.px = end.px; u.py = end.py;
}

function burst(px, py, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.35 + rng());
    particles.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.55 + rng() * 0.4, t: 0, color, r: 1.6 + rng() * 2.6 });
  }
}
function floater(u, text, color, big = false) {
  floaters.push({ x: u.px, y: u.py - 44, text, color, t: 0, big });
}

async function strike(attacker, defender, isCounter = false) {
  const f = forecast(attacker, defender);
  attacker.dir = defender.x >= attacker.x ? 1 : -1;
  const ranged = attacker.range[1] > 1;
  sfx[attacker.kind === 'sword' ? 'sword' : attacker.kind === 'lance' ? 'lance' :
      attacker.kind === 'bow' ? 'bow' : attacker.kind === 'magic' ? 'magic' : 'sword']();
  attacker.swing = 1; attacker.lunge = ranged ? 2 : 13;
  if (ranged) {
    projectiles.push({ x0: attacker.px + attacker.dir * 14, y0: attacker.py - 26,
      x1: defender.px, y1: defender.py - 18, t: 0, dur: 0.34,
      kind: attacker.kind, arc: attacker.kind === 'bow' ? 46 : 12 });
    await sleep(340);
  } else await sleep(190);
  attacker.swing = 0; attacker.lunge = 0;
  if (rng() * 100 >= f.hit) {
    floater(defender, 'MISS', '#cfd8e3'); sfx.miss();
    say(`${attacker.name}'s attack misses ${defender.name}.`);
    await sleep(330); return;
  }
  const crit = rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.5) : f.dmg;
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 1;
  if (attacker.side === 'player') stats.damageDealt += dmg;
  floater(defender, (crit ? 'CRIT ' : '') + '-' + dmg, crit ? '#ffd166' : '#ff6b57', crit);
  burst(defender.px, defender.py - 16, attacker.kind === 'magic' ? '#ff9a3c' : '#ffd9a0', crit ? 26 : 15);
  if (crit) sfx.crit(); else sfx.hit();
  say(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical!)' : ''}.`);
  await sleep(430);
  if (defender.hp <= 0) {
    defender.alive = false; sfx.death();
    burst(defender.px, defender.py - 14, defender.side === 'player' ? '#7ab8ff' : '#ff8a70', 30, 170);
    floater(defender, 'FALLEN', '#ffffff', true);
    say(`${defender.name} has fallen!`);
    if (attacker.side === 'player') stats.kills++;
    await sleep(420);
  } else if (!isCounter && f.counter !== null && defender.kind !== 'heal') {
    say(`${defender.name} counterattacks!`);
    await strike(defender, attacker, true);
  }
}

async function healAlly(healer, target) {
  healer.dir = target.x >= healer.x ? 1 : -1;
  healer.swing = 1; sfx.heal();
  const amount = Math.min(14, target.maxHp - target.hp);
  target.hp += amount; stats.heals += amount;
  floater(target, '+' + amount + ' HP', '#8affa1', true);
  for (let i = 0; i < 18; i++)
    particles.push({ x: target.px + (rng() - 0.5) * 40, y: target.py + 16, vx: 0, vy: -46 - rng() * 40, life: 0.9, t: 0, color: '#a8ffb8', r: 2 + rng() * 2 });
  say(`${healer.name} restores ${amount} HP to ${target.name}.`);
  await sleep(520); healer.swing = 0;
}

function checkEnd() {
  if (alive('enemy').length === 0) { finish('victory'); return true; }
  if (alive('player').length === 0) { finish('defeat'); return true; }
  return false;
}
function finish(res) {
  result = res; screen = 'end'; deselect(); activeEnemy = null;
  if (res === 'victory') sfx.victory(); else sfx.defeat();
}
function endUnitTurn(u) {
  u.acted = true; deselect();
  if (checkEnd()) return;
  if (phase === 'player' && alive('player').every((p) => p.acted)) endPlayerPhase();
}

async function handleTileClick(x, y) {
  if (busy || screen !== 'battle' || phase !== 'player' || helpOpen) return;
  unlockAudio();
  const clicked = unitAt(x, y);
  if (selected) {
    // attack / heal a unit in weapon range from current position
    if (clicked && clicked !== selected && inWeaponRange(selected, clicked)) {
      if (selected.kind === 'heal' && clicked.side === 'player' && clicked.hp < clicked.maxHp) {
        busy = true; const u = selected; await healAlly(u, clicked); busy = false; endUnitTurn(u); return;
      }
      if (selected.kind !== 'heal' && clicked.side === 'enemy') {
        busy = true; const u = selected; deselect(); await strike(u, clicked); busy = false; endUnitTurn(u); return;
      }
    }
    if (mode === 'move' && moveRange.has(key(x, y)) && !clicked) {
      busy = true;
      undoState = { x: selected.x, y: selected.y };
      const path = pathTo(moveRange.get(key(x, y)));
      if (path.length > 1) await animateMove(selected, path);
      mode = 'action';
      moveRange = new Map([[key(selected.x, selected.y), { x: selected.x, y: selected.y, cost: 0, prev: null }]]);
      attackTiles = computeAttackTiles(selected, moveRange);
      busy = false;
      say(`${selected.name}: attack a red-rimmed foe, heal, Wait, or Undo.`);
      return;
    }
    if (clicked === selected && mode === 'move') { // stay in place -> action mode
      mode = 'action'; undoState = { x: selected.x, y: selected.y };
      moveRange = new Map([[key(x, y), { x, y, cost: 0, prev: null }]]);
      attackTiles = computeAttackTiles(selected, moveRange);
      sfx.select(); return;
    }
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) { select(clicked); return; }
  if (clicked) { cursor = { x, y }; sfx.cancel(); return; }
  deselect();
}

function waitAction() {
  if (!selected || busy) return;
  say(`${selected.name} waits, watching the river.`);
  endUnitTurn(selected);
}
function undoAction() {
  if (!selected || !undoState || busy) return;
  selected.x = undoState.x; selected.y = undoState.y;
  const { px, py } = tileCenter(selected.x, selected.y);
  selected.px = px; selected.py = py;
  const u = selected; select(u); sfx.cancel();
  say(`${u.name} steps back. Choose again.`);
}

// ---------- enemy AI ----------
function aiPlan(u) {
  const range = computeMoveRange(u);
  let best = null;
  for (const node of range.values()) {
    const ghost = { ...u, x: node.x, y: node.y };
    for (const target of alive('player')) {
      if (!inWeaponRange(ghost, target)) continue;
      const f = forecast(ghost, target);
      let score = f.dmg * 3 + (f.kills ? 90 : 0) + (target.maxHp - target.hp) * 0.5;
      score += terrainAt(node.x, node.y).def * 4 - (f.counter || 0) * 1.6;
      if (target.kind === 'healer' || target.kind === 'mage') score += 9;
      if (!best || score > best.score) best = { score, node, target };
    }
  }
  if (best) return best;
  // no attack available: advance toward the nearest player, preferring cover
  let bestNode = range.get(key(u.x, u.y)), bestScore = -1e9;
  for (const node of range.values()) {
    const nearest = Math.min(...alive('player').map((p) => Math.abs(p.x - node.x) + Math.abs(p.y - node.y)));
    const score = -nearest * 10 + terrainAt(node.x, node.y).def * 3 - node.cost * 0.2;
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { node: bestNode, target: null };
}

async function endPlayerPhase() {
  if (busy || phase !== 'player' || screen !== 'battle') return;
  deselect(); phase = 'enemy'; busy = true;
  banner = { text: 'ENEMY PHASE', sub: 'The Ashen Host moves…', t: 0, color: '#ff7a5c' };
  sfx.enemyTurn();
  await sleep(950);
  const order = alive('enemy').sort((a, b) => b.speed - a.speed);
  for (const u of order) {
    if (!u.alive || screen !== 'battle') break;
    activeEnemy = u; cursor = { x: u.x, y: u.y };
    await sleep(260);
    const plan = aiPlan(u);
    const path = pathTo(plan.node);
    if (path.length > 1) await animateMove(u, path);
    if (plan.target && plan.target.alive && inWeaponRange(u, plan.target)) await strike(u, plan.target);
    else say(`${u.name} advances.`);
    u.acted = true; activeEnemy = null;
    if (checkEnd()) { busy = false; return; }
    await sleep(180);
  }
  turn++; phase = 'player'; busy = false;
  units.forEach((u) => { u.acted = false; });
  banner = { text: 'TURN ' + turn, sub: 'Your phase — the banner waits.', t: 0, color: '#ffd166' };
  sfx.turn();
  say(`— Turn ${turn}: your phase.`);
}

// ---------- rendering ----------
function text(str, x, y, { size = 16, color = '#f2e8d5', align = 'left', weight = 600, font = 'Georgia, serif', alpha = 1 } = {}) {
  c.save(); c.globalAlpha = alpha; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.font = `${weight} ${size}px ${font}`; c.fillText(str, x, y); c.restore();
}
function panel(x, y, w, h, fill = 'rgba(26,20,16,0.92)') {
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 14; c.shadowOffsetY = 4;
  const g = c.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, fill); g.addColorStop(1, 'rgba(16,12,10,0.95)');
  c.fillStyle = g; rr(c, x, y, w, h, 12); c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = 'rgba(217,164,65,0.55)'; c.lineWidth = 1.6; rr(c, x, y, w, h, 12); c.stroke();
  c.strokeStyle = 'rgba(255,240,200,0.12)'; c.lineWidth = 1; rr(c, x + 4, y + 4, w - 8, h - 8, 9); c.stroke();
  c.restore();
}
function hpBar(x, y, w, u, h = 9) {
  const frac = Math.max(0, u.hp / u.maxHp);
  c.fillStyle = 'rgba(0,0,0,0.65)'; rr(c, x - 1, y - 1, w + 2, h + 2, 4); c.fill();
  c.fillStyle = frac > 0.5 ? '#57c84f' : frac > 0.25 ? '#e8b13c' : '#e04a3a';
  if (frac > 0) { rr(c, x, y, Math.max(4, w * frac), h, 3); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 2, y + 1.5, Math.max(0, w * frac - 4), 2.4);
}

function drawBackground(t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a2018'); g.addColorStop(0.55, '#1d1712'); g.addColorStop(1, '#120e0b');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // distant ember motes
  for (let i = 0; i < 42; i++) {
    const mx = (hash(i, 3) * W + t * (6 + hash(i, 4) * 14)) % W;
    const my = (hash(i, 5) * H - t * (4 + hash(i, 6) * 10) % H + H) % H;
    c.fillStyle = `rgba(255,${140 + (hash(i, 7) * 70) | 0},60,${0.10 + hash(i, 8) * 0.22})`;
    c.beginPath(); c.arc(mx, my, 1 + hash(i, 9) * 1.8, 0, 7); c.fill();
  }
}

function drawBoard(t) {
  // stone frame
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 22; c.shadowOffsetY = 8;
  c.fillStyle = '#3d332a';
  rr(c, BOARD_X - 12, BOARD_Y - 12, COLS * TILE + 24, ROWS * TILE + 24, 14); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(217,164,65,0.6)'; c.lineWidth = 2;
  rr(c, BOARD_X - 12, BOARD_Y - 12, COLS * TILE + 24, ROWS * TILE + 24, 14); c.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(c, MAP[y][x], x, y, t);
  // warm light from the west, cool shade east
  const lg = c.createLinearGradient(BOARD_X, 0, BOARD_X + COLS * TILE, 0);
  lg.addColorStop(0, 'rgba(255,190,90,0.13)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)');
  lg.addColorStop(1, 'rgba(30,40,90,0.16)');
  c.fillStyle = lg; c.fillRect(BOARD_X, BOARD_Y, COLS * TILE, ROWS * TILE);

  if (screen === 'battle' && selected && phase === 'player') {
    // strike reach (red) under move range (blue)
    for (const k of attackTiles) {
      const [x, y] = k.split(',').map(Number);
      c.fillStyle = 'rgba(224,64,48,0.44)';
      c.fillRect(BOARD_X + x * TILE + 1, BOARD_Y + y * TILE + 1, TILE - 2, TILE - 2);
      c.strokeStyle = 'rgba(255,110,90,0.55)'; c.lineWidth = 1.4;
      c.strokeRect(BOARD_X + x * TILE + 2.5, BOARD_Y + y * TILE + 2.5, TILE - 5, TILE - 5);
    }
    for (const node of moveRange.values()) {
      if (node.x === selected.x && node.y === selected.y) continue;
      const pulse = 0.40 + Math.sin(t * 4 + node.x + node.y) * 0.08;
      c.fillStyle = `rgba(64,150,255,${pulse})`;
      c.fillRect(BOARD_X + node.x * TILE + 1, BOARD_Y + node.y * TILE + 1, TILE - 2, TILE - 2);
      c.strokeStyle = 'rgba(150,205,255,0.8)'; c.lineWidth = 1.6;
      c.strokeRect(BOARD_X + node.x * TILE + 2.5, BOARD_Y + node.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
    // path preview dots
    if (pathPreview.length > 1) {
      c.fillStyle = '#fff3d6';
      for (const p of pathPreview.slice(1)) {
        const { px, py } = tileCenter(p.x, p.y);
        c.beginPath(); c.arc(px, py + 24, 4.4, 0, 7); c.fill();
        c.strokeStyle = 'rgba(120,80,20,0.8)'; c.lineWidth = 1.4; c.stroke();
      }
    }
    // attackable / healable target markers
    for (const u of units) {
      if (!u.alive || u === selected || !inWeaponRange(selected, u)) continue;
      const isTarget = selected.kind === 'heal' ? (u.side === 'player' && u.hp < u.maxHp) : u.side === 'enemy';
      if (!isTarget) continue;
      const col = selected.kind === 'heal' ? '#8affa1' : '#ff5040';
      const r = 25 + Math.sin(t * 6) * 2.4;
      c.strokeStyle = col; c.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        c.beginPath();
        c.moveTo(u.px + Math.cos(a) * r, u.py - 8 + Math.sin(a) * r * 0.82);
        c.lineTo(u.px + Math.cos(a) * (r - 9), u.py - 8 + Math.sin(a) * (r - 9) * 0.82);
        c.stroke();
      }
    }
  }
  // grid lines
  c.strokeStyle = 'rgba(20,30,16,0.35)'; c.lineWidth = 1;
  c.beginPath();
  for (let x = 0; x <= COLS; x++) { c.moveTo(BOARD_X + x * TILE, BOARD_Y); c.lineTo(BOARD_X + x * TILE, BOARD_Y + ROWS * TILE); }
  for (let y = 0; y <= ROWS; y++) { c.moveTo(BOARD_X, BOARD_Y + y * TILE); c.lineTo(BOARD_X + COLS * TILE, BOARD_Y + y * TILE); }
  c.stroke();
  // hover / cursor
  const focus = hover || cursor;
  if (screen === 'battle' && focus && inBounds(focus.x, focus.y)) {
    c.strokeStyle = '#ffe9a8'; c.lineWidth = 2.6;
    rr(c, BOARD_X + focus.x * TILE + 2, BOARD_Y + focus.y * TILE + 2, TILE - 4, TILE - 4, 6); c.stroke();
  }
  // selection ring
  const ringed = selected || activeEnemy;
  if (ringed && ringed.alive) {
    const col = ringed.side === 'player' ? '#ffd166' : '#ff5040';
    c.strokeStyle = col; c.lineWidth = 3.4;
    c.beginPath(); c.ellipse(ringed.px, ringed.py + 23, 24 + Math.sin(t * 5) * 2, 8, 0, 0, 7); c.stroke();
    c.fillStyle = col;
    const bobY = ringed.py - 58 + Math.sin(t * 5) * 3;
    c.beginPath(); c.moveTo(ringed.px - 7, bobY); c.lineTo(ringed.px + 7, bobY); c.lineTo(ringed.px, bobY + 10); c.closePath(); c.fill();
  }
  // units sorted by row for overlap
  const sorted = [...units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const dim = u.side === 'player' && u.acted && phase === 'player';
    c.save();
    if (dim) c.globalAlpha = 0.55;
    c.translate(u.px, u.py + 20); c.scale(1.16, 1.16); c.translate(-u.px, -(u.py + 20));
    drawUnit(c, u, u.px, u.py - 4, t, { dir: u.dir, swing: u.swing, lunge: u.lunge });
    if (u.flash > 0) {
      c.globalAlpha = u.flash * 0.55; c.fillStyle = '#ffffff';
      c.beginPath(); c.ellipse(u.px, u.py - 14, 17, 26, 0, 0, 7); c.fill();
    }
    c.restore();
    hpBar(u.px - 21, u.py + 27, 42, u, 6.5);
    if (dim) text('✓', u.px + 24, u.py - 34, { size: 15, color: '#bfe3ff', weight: 800, font: 'sans-serif' });
    if (u.cls === 'warden') text('★ BOSS', u.px, u.py - 52, { size: 11, color: '#ffb3a0', align: 'center', weight: 800, font: 'sans-serif' });
  }
  drawFx();
}

function drawFx() {
  for (const p of projectiles) {
    const k = Math.min(1, p.t / p.dur);
    const x = p.x0 + (p.x1 - p.x0) * k;
    const y = p.y0 + (p.y1 - p.y0) * k - Math.sin(k * Math.PI) * p.arc;
    if (p.kind === 'bow') {
      const ang = Math.atan2((p.y1 - p.y0) - Math.cos(k * Math.PI) * p.arc * Math.PI, p.x1 - p.x0);
      c.save(); c.translate(x, y); c.rotate(ang);
      c.strokeStyle = '#e8d9b0'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(9, 0); c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(9, -3); c.lineTo(16, 0); c.lineTo(9, 3); c.closePath(); c.fill();
      c.fillStyle = '#e04a3a';
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(-18, -4); c.lineTo(-16, 0); c.lineTo(-18, 4); c.closePath(); c.fill();
      c.restore();
    } else {
      const g = c.createRadialGradient(x, y, 1, x, y, 17);
      g.addColorStop(0, '#fff3d6'); g.addColorStop(0.4, 'rgba(255,154,60,0.9)'); g.addColorStop(1, 'rgba(255,80,30,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill();
    }
  }
  for (const p of particles) {
    c.globalAlpha = Math.max(0, 1 - p.t / p.life);
    c.fillStyle = p.color;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  for (const f of floaters) {
    const a = Math.max(0, 1 - f.t / 1.25);
    c.save(); c.globalAlpha = a;
    c.font = `800 ${f.big ? 30 : 23}px Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 5; c.strokeStyle = 'rgba(20,10,5,0.85)';
    c.strokeText(f.text, f.x, f.y - f.t * 42);
    c.fillStyle = f.color; c.fillText(f.text, f.x, f.y - f.t * 42);
    c.restore();
  }
}

function drawHeader(t) {
  panel(16, 10, 292, 82);
  text('EMBER BANNER', 32, 32, { size: 25, color: '#ffd166', weight: 800 });
  const phaseLabel = screen === 'end' ? (result === 'victory' ? 'Victory!' : 'Defeat')
    : phase === 'player' ? `Turn ${turn} — Your phase` : `Turn ${turn} — Enemy phase`;
  text(phaseLabel, 32, 58, { size: 16, color: phase === 'player' ? '#a8d8ff' : '#ff9a80' });
  text(`Foes left: ${alive('enemy').length}   Company: ${alive('player').length}/5`, 32, 79, { size: 13.5, color: '#cbb894', font: 'sans-serif' });
  // initiative / turn order strip
  panel(318, 10, 946, 82);
  text('TURN ORDER  ·  fastest acts first in the enemy phase', 334, 24, { size: 11.5, color: '#a89878', weight: 700, font: 'sans-serif' });
  const order = [...units].sort((a, b) => b.speed - a.speed);
  order.forEach((u, i) => {
    const x = 334 + i * 84, y = 36, w = 78, h = 48;
    const isSel = u === selected || u === activeEnemy;
    c.save();
    if (!u.alive || u.acted) c.globalAlpha = 0.42;
    c.fillStyle = u.side === 'player' ? 'rgba(46,95,163,0.5)' : 'rgba(140,44,34,0.5)';
    rr(c, x, y, w, h, 8); c.fill();
    c.strokeStyle = isSel ? '#ffd166' : u.side === 'player' ? 'rgba(122,184,255,0.7)' : 'rgba(255,122,92,0.7)';
    c.lineWidth = isSel ? 2.6 : 1.3; rr(c, x, y, w, h, 8); c.stroke();
    c.restore();
    c.save(); c.beginPath(); rr(c, x, y, w, h, 8); c.clip();
    if (!u.alive || u.acted) c.globalAlpha = 0.45;
    const ghost = { ...u, px: 0, py: 0 };
    drawUnit(c, ghost, x + 17, y + 26, t, { still: true, dir: 1 });
    c.restore();
    text(u.name.split(' ')[0].replace(',', ''), x + 32, y + 15, { size: 12.5, weight: 700, font: 'sans-serif' });
    text('SPD ' + u.speed + (u.alive ? '' : '  ✕'), x + 32, y + 31, { size: 11, color: '#d8c8a8', font: 'sans-serif' });
    if (u.alive) hpBar(x + 32, y + 39, 40, u, 4.5);
  });
}

function addButton(x, y, w, h, label, action, { disabled = false, accent = false, size = 16 } = {}) {
  buttons.push({ x, y, w, h, action, disabled });
  const hov = !disabled && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  const g = c.createLinearGradient(x, y, x, y + h);
  if (disabled) { g.addColorStop(0, '#3a342e'); g.addColorStop(1, '#2a2521'); }
  else if (accent) { g.addColorStop(0, hov ? '#e8a83c' : '#c98424'); g.addColorStop(1, hov ? '#b87418' : '#9a5f10'); }
  else { g.addColorStop(0, hov ? '#5a4a38' : '#463a2c'); g.addColorStop(1, hov ? '#463a2c' : '#352b20'); }
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
  c.fillStyle = g; rr(c, x, y, w, h, 9); c.fill();
  c.restore();
  c.strokeStyle = disabled ? 'rgba(160,150,130,0.3)' : 'rgba(255,217,150,0.75)';
  c.lineWidth = 1.5; rr(c, x, y, w, h, 9); c.stroke();
  text(label, x + w / 2, y + h / 2 + 1, { size, align: 'center', weight: 700,
    color: disabled ? '#8a8074' : accent ? '#fff7e0' : '#f2e8d5', font: 'sans-serif' });
}

function unitCard(u, x, y, w, title) {
  text(title, x, y, { size: 12, color: '#a89878', weight: 700, font: 'sans-serif' });
  c.save();
  c.fillStyle = u.side === 'player' ? 'rgba(46,95,163,0.28)' : 'rgba(140,44,34,0.28)';
  rr(c, x, y + 12, 76, 84, 10); c.fill();
  c.strokeStyle = u.side === 'player' ? 'rgba(122,184,255,0.6)' : 'rgba(255,122,92,0.6)';
  c.lineWidth = 1.4; rr(c, x, y + 12, 76, 84, 10); c.stroke();
  c.beginPath(); rr(c, x, y + 12, 76, 84, 10); c.clip();
  c.translate(x + 38, y + 66); c.scale(1.55, 1.55); c.translate(-(x + 38), -(y + 66));
  drawUnit(c, u, x + 38, y + 62, 0, { still: true, dir: 1 });
  c.restore();
  const tx = x + 90;
  text(u.name, tx, y + 24, { size: 19, weight: 800 });
  text(`${u.label} · ${u.side === 'player' ? 'Ember Banner' : 'Ashen Host'}`, tx, y + 45, { size: 13.5, color: '#d8c8a8', font: 'sans-serif' });
  hpBar(tx, y + 56, w - 90, u, 11);
  text(`HP ${u.hp}/${u.maxHp}`, tx, y + 80, { size: 13, weight: 700, font: 'sans-serif' });
  text(`ATK ${u.atk}   DEF ${u.def}   MOV ${u.move}   RNG ${u.range[0]}–${u.range[1]}   SPD ${u.speed}`,
    x, y + 112, { size: 14.5, color: '#ffe9a8', weight: 700, font: 'sans-serif' });
  text(u.desc, x, y + 132, { size: 13, color: '#c4b498', font: 'sans-serif' });
}

function drawSidePanel(t) {
  const x = 884, w = 380;
  panel(x, BOARD_Y - 12, w, ROWS * TILE + 24);
  const ix = x + 20, iw = w - 40;
  const hoverUnit = hover ? unitAt(hover.x, hover.y) : null;
  let y = BOARD_Y + 12;
  if (selected) unitCard(selected, ix, y, iw, mode === 'move' ? 'SELECTED — blue = move, red = strike reach' : 'SELECTED — choose an action');
  else if (hoverUnit) unitCard(hoverUnit, ix, y, iw, hoverUnit.side === 'player' ? (hoverUnit.acted ? 'COMPANION (already acted)' : 'COMPANION — click to select') : 'ENEMY');
  else {
    text('OBJECTIVE', ix, y, { size: 12, color: '#a89878', weight: 700, font: 'sans-serif' });
    text('Defeat the Ashen Host', ix, y + 26, { size: 20, weight: 800 });
    text('Cross the bridges, hold forest & high', ix, y + 52, { size: 14, color: '#d8c8a8', font: 'sans-serif' });
    text('ground, and bring down Kaizar ★.', ix, y + 72, { size: 14, color: '#d8c8a8', font: 'sans-serif' });
    text('Click a blue companion to move them.', ix, y + 100, { size: 14, color: '#a8d8ff', font: 'sans-serif' });
    text('Tab cycles units · E ends the phase.', ix, y + 120, { size: 14, color: '#a8d8ff', font: 'sans-serif' });
  }
  y += 152;
  // forecast / terrain
  c.strokeStyle = 'rgba(217,164,65,0.35)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(ix, y); c.lineTo(ix + iw, y); c.stroke();
  y += 18;
  const target = selected && hoverUnit && hoverUnit.side === 'enemy' && selected.kind !== 'heal' && inWeaponRange(selected, hoverUnit) ? hoverUnit : null;
  const healTarget = selected && hoverUnit && selected.kind === 'heal' && hoverUnit.side === 'player' && inWeaponRange(selected, hoverUnit) ? hoverUnit : null;
  if (target) {
    const f = forecast(selected, target);
    text('⚔  COMBAT FORECAST — click to attack', ix, y, { size: 13, color: '#ffb3a0', weight: 800, font: 'sans-serif' });
    text(`${selected.name}  →  ${target.name}`, ix, y + 26, { size: 15.5, weight: 700 });
    text(`Damage ${f.dmg}${f.kills ? '  (LETHAL!)' : ''}    Hit ${f.hit}%    Crit ${f.crit}%`, ix, y + 50, { size: 15, color: '#ffd166', weight: 700, font: 'sans-serif' });
    text(f.counter !== null ? `Enemy counter: ${f.counter} damage` : 'No counterattack — safe strike!',
      ix, y + 72, { size: 14, color: f.counter !== null ? '#ff9a80' : '#8affa1', font: 'sans-serif' });
  } else if (healTarget) {
    text('✦  HEAL — click to restore', ix, y, { size: 13, color: '#8affa1', weight: 800, font: 'sans-serif' });
    text(`${healTarget.name}: +${Math.min(14, healTarget.maxHp - healTarget.hp)} HP`, ix, y + 28, { size: 16, weight: 700 });
    text('The lantern-light mends wounds.', ix, y + 52, { size: 14, color: '#d8c8a8', font: 'sans-serif' });
  } else if (hover && inBounds(hover.x, hover.y)) {
    const terr = terrainAt(hover.x, hover.y);
    text('TERRAIN', ix, y, { size: 12, color: '#a89878', weight: 700, font: 'sans-serif' });
    text(terr.name, ix, y + 26, { size: 17, weight: 800 });
    text(terr.note, ix, y + 48, { size: 14, color: '#d8c8a8', font: 'sans-serif' });
    if (selected && mode === 'move')
      text('Blue tiles: click to move · red: strike reach', ix, y + 72, { size: 13, color: '#a8d8ff', font: 'sans-serif' });
  } else {
    text('TERRAIN', ix, y, { size: 12, color: '#a89878', weight: 700, font: 'sans-serif' });
    text('Forest +2 DEF · Hill +2 ATK/+1 DEF', ix, y + 26, { size: 14.5, font: 'sans-serif' });
    text('River & ruins block movement.', ix, y + 48, { size: 14.5, font: 'sans-serif' });
  }
  y += 98;
  // action buttons
  const canAct = phase === 'player' && !busy && screen === 'battle';
  addButton(ix, y, 164, 44, '⏳ Wait', waitAction, { disabled: !(canAct && selected) });
  addButton(ix + 176, y, 164, 44, '↩ Undo move', undoAction, { disabled: !(canAct && selected && undoState) });
  addButton(ix, y + 54, 340, 48, phase === 'player' ? '⚑  END PHASE  (E)' : 'Enemy phase…', () => endPlayerPhase(),
    { disabled: !canAct, accent: true, size: 17 });
  y += 118;
  // battle log
  c.strokeStyle = 'rgba(217,164,65,0.35)';
  c.beginPath(); c.moveTo(ix, y); c.lineTo(ix + iw, y); c.stroke();
  text('BATTLE LOG', ix, y + 16, { size: 12, color: '#a89878', weight: 700, font: 'sans-serif' });
  log.slice(-4).forEach((line, i) => {
    text(line.length > 52 ? line.slice(0, 52) + '…' : line, ix, y + 38 + i * 20,
      { size: 13, color: i === 3 ? '#f2e8d5' : '#a89878', font: 'sans-serif' });
  });
}

function drawFooter() {
  text('Mouse: select / move / attack      Arrows+Enter: cursor      Tab: next unit      U: undo      E: end phase      H: help      M: ' + (isMuted() ? 'unmute' : 'mute') + '      R: restart',
    W / 2, H - 18, { size: 13.5, color: '#a89878', align: 'center', font: 'sans-serif' });
}

function drawBanner() {
  if (!banner) return;
  const a = Math.min(1, banner.t * 3, Math.max(0, (1.6 - banner.t) * 2.4));
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(12,8,6,0.72)';
  c.fillRect(0, 316, BOARD_X + COLS * TILE + 28, 84);
  c.fillStyle = banner.color; c.fillRect(0, 316, BOARD_X + COLS * TILE + 28, 3);
  c.fillRect(0, 397, BOARD_X + COLS * TILE + 28, 3);
  text(banner.text, (BOARD_X + COLS * TILE) / 2 + 14, 350, { size: 40, color: banner.color, align: 'center', weight: 800 });
  text(banner.sub, (BOARD_X + COLS * TILE) / 2 + 14, 382, { size: 16, color: '#f2e8d5', align: 'center' });
  c.restore();
}

function drawHelp() {
  c.fillStyle = 'rgba(8,6,5,0.78)'; c.fillRect(0, 0, W, H);
  panel(290, 84, 700, 552);
  text('How to play Ember Banner', W / 2, 126, { size: 30, color: '#ffd166', align: 'center', weight: 800 });
  const lines = [
    ['Goal', 'Defeat all six of the Ashen Host, including Kaizar ★, before your five companions fall.'],
    ['Your phase', 'Click a companion (or Tab to cycle). Blue tiles are where they can move; red tiles are their strike reach.'],
    ['Move, then act', 'Click a blue tile to move, then click a red-rimmed enemy to attack — or Wait. Undo takes the move back.'],
    ['Forecast', 'Hover an enemy in range to see damage, hit chance, crit and the counterattack before you commit.'],
    ['Classes', 'Knight holds the line · Lancer races the flanks · Archer shoots 2–3 tiles · Pyromancer melts armour · Lanternbearer heals 14 HP.'],
    ['Terrain', 'Forest +2 DEF (harder to hit) · High ground +2 ATK, +1 DEF · River and ruins block; cross at the stone bridges.'],
    ['Enemy phase', 'Foes act fastest-first (see the turn order strip), hunt your weakest, and counterattack when in range.'],
    ['Keys', 'Arrows/WASD + Enter move the cursor · Tab next unit · U undo · E end phase · H help · M mute · R restart.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 172 + i * 52;
    text(head, 330, y, { size: 16, color: '#ffd166', weight: 800 });
    // wrap body at ~64 chars
    const words = body.split(' '); let line = '', ly = y;
    for (const word of words) {
      if ((line + ' ' + word).length > 62) { text(line, 478, ly, { size: 14.5, font: 'sans-serif' }); line = word; ly += 20; }
      else line = line ? line + ' ' + word : word;
    }
    text(line, 478, ly, { size: 14.5, font: 'sans-serif' });
  });
  addButton(W / 2 - 110, 566, 220, 48, 'Back to battle', () => { helpOpen = false; }, { accent: true });
}

function drawTitle(t) {
  drawBoard(t);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(16,10,8,0.82)'); g.addColorStop(0.5, 'rgba(16,10,8,0.66)'); g.addColorStop(1, 'rgba(16,10,8,0.88)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // banner pole + ember banner
  c.strokeStyle = '#8a6a3a'; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(W / 2 - 392, 78); c.lineTo(W / 2 - 392, 292); c.stroke();
  const wave = Math.sin(t * 3) * 5;
  const bg = c.createLinearGradient(W / 2 - 392, 84, W / 2 - 280, 196);
  bg.addColorStop(0, '#c94f2e'); bg.addColorStop(1, '#8a2a1a');
  c.fillStyle = bg;
  c.beginPath();
  c.moveTo(W / 2 - 390, 86);
  c.quadraticCurveTo(W / 2 - 336, 80 + wave, W / 2 - 286, 92 + wave);
  c.lineTo(W / 2 - 298, 152 + wave);
  c.quadraticCurveTo(W / 2 - 340, 140, W / 2 - 390, 148);
  c.closePath(); c.fill();
  c.fillStyle = '#ffd166';
  c.beginPath();
  c.moveTo(W / 2 - 338, 96 + wave * 0.5);
  c.quadraticCurveTo(W / 2 - 322, 116 + wave * 0.5, W / 2 - 338, 136 + wave * 0.5);
  c.quadraticCurveTo(W / 2 - 354, 116 + wave * 0.5, W / 2 - 338, 96 + wave * 0.5);
  c.fill();
  text('EMBER BANNER', W / 2 + 70, 142, { size: 68, color: '#ffd166', align: 'center', weight: 800 });
  text('A turn-based tactics tale of the River Sarn', W / 2 + 70, 194, { size: 21, color: '#f2e8d5', align: 'center' });
  STORY.forEach((line, i) => text(line, W / 2, 252 + i * 27, { size: 17.5, color: '#d8c8a8', align: 'center' }));
  // company showcase
  const heroes = units.filter((u) => u.side === 'player');
  heroes.forEach((u, i) => {
    const x = W / 2 - 320 + i * 160, y = 420;
    c.fillStyle = 'rgba(26,20,16,0.85)'; rr(c, x - 68, y - 66, 136, 132, 12); c.fill();
    c.strokeStyle = 'rgba(217,164,65,0.55)'; c.lineWidth = 1.5; rr(c, x - 68, y - 66, 136, 132, 12); c.stroke();
    c.save(); c.translate(x, y + 18); c.scale(1.5, 1.5); c.translate(-x, -(y + 18));
    drawUnit(c, u, x, y + 2, t, { dir: 1 });
    c.restore();
    text(u.name, x, y + 54, { size: 14.5, align: 'center', weight: 700 });
  });
  addButton(W / 2 - 150, 528, 300, 58, '⚔  BEGIN THE BATTLE', startBattle, { accent: true, size: 20 });
  text('Mouse + keyboard · H for help in battle · sound on for lute & steel', W / 2, 622,
    { size: 15, color: '#a89878', align: 'center', font: 'sans-serif' });
  text('Blue = move range · Red = strike reach · Forest & hills protect · Archers shoot 2–3 tiles',
    W / 2, 650, { size: 15, color: '#a89878', align: 'center', font: 'sans-serif' });
}

function drawEnd(t) {
  drawBoard(t);
  c.fillStyle = result === 'victory' ? 'rgba(24,16,6,0.74)' : 'rgba(10,8,14,0.8)';
  c.fillRect(0, 0, W, H);
  const win = result === 'victory';
  text(win ? '⚑  VICTORY' : '✕  DEFEAT', W / 2, 168, { size: 76, color: win ? '#ffd166' : '#ff7a5c', align: 'center', weight: 800 });
  text(win ? 'The Ember Banner flies over the Sarn once more.' : 'The banner falls in the mud of the east bank…',
    W / 2, 228, { size: 21, align: 'center' });
  const survivors = alive('player');
  if (win) survivors.forEach((u, i) => {
    const x = W / 2 - (survivors.length - 1) * 80 + i * 160;
    c.save(); c.translate(x, 356); c.scale(1.7, 1.7); c.translate(-x, -356);
    drawUnit(c, u, x, 348, t, { dir: 1 });
    c.restore();
    text(u.name, x, 404, { size: 15, align: 'center', weight: 700 });
    hpBar(x - 34, 418, 68, u, 8);
  });
  panel(W / 2 - 250, 448, 500, 104);
  text(`Battle lasted ${turn} turn${turn === 1 ? '' : 's'}`, W / 2, 478, { size: 18, align: 'center', weight: 700 });
  text(`Foes felled: ${stats.kills}    Damage dealt: ${stats.damageDealt}    Healing done: ${stats.heals}`,
    W / 2, 508, { size: 16, color: '#d8c8a8', align: 'center', font: 'sans-serif' });
  text(`Companions standing: ${survivors.length} of 5`, W / 2, 534, { size: 16, color: '#d8c8a8', align: 'center', font: 'sans-serif' });
  addButton(W / 2 - 140, 578, 280, 54, '↻  PLAY AGAIN  (R)', startBattle, { accent: true, size: 19 });
}

function startBattle() {
  unlockAudio(); resetGame(); screen = 'battle'; helpOpen = false;
  banner = { text: 'TURN 1', sub: 'Cross the Sarn. Take back the banner!', t: 0, color: '#ffd166' };
  sfx.turn();
}

let lastNow = performance.now();
function frame(now) {
  const dt = SHOT ? 0 : Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  const t = now / 1000;
  buttons = [];
  drawBackground(t);
  if (screen === 'title') drawTitle(t);
  else if (screen === 'end') { drawHeader(t); drawEnd(t); }
  else { drawHeader(t); drawBoard(t); drawSidePanel(t); drawFooter(); drawBanner(); }
  if (helpOpen && screen === 'battle') drawHelp();
  // vignette
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.98);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.42)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  // update fx
  for (const f of floaters) f.t += dt;
  floaters = floaters.filter((f) => f.t < 1.25);
  for (const p of particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; }
  particles = particles.filter((p) => p.t < p.life);
  for (const p of projectiles) p.t += dt;
  projectiles = projectiles.filter((p) => p.t < p.dur + 0.05);
  for (const u of units) u.flash = Math.max(0, u.flash - dt * 2.6);
  if (banner) { banner.t += dt; if (banner.t > 1.6) banner = null; }
  requestAnimationFrame(frame);
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
function tileAtPos(p) {
  const x = Math.floor((p.x - BOARD_X) / TILE), y = Math.floor((p.y - BOARD_Y) / TILE);
  return inBounds(x, y) ? { x, y } : null;
}
canvas.addEventListener('mousemove', (e) => {
  mouse = canvasPos(e);
  hover = tileAtPos(mouse);
  if (hover) cursor = { ...hover };
  pathPreview = [];
  if (selected && mode === 'move' && hover && moveRange.has(key(hover.x, hover.y)) && !unitAt(hover.x, hover.y))
    pathPreview = pathTo(moveRange.get(key(hover.x, hover.y)));
});
canvas.addEventListener('click', (e) => {
  const p = canvasPos(e); mouse = p;
  unlockAudio();
  for (const b of [...buttons].reverse()) {
    if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.action(); return; }
  }
  const tile = tileAtPos(p);
  if (tile) handleTileClick(tile.x, tile.y);
});
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  unlockAudio();
  if (screen === 'title' && (k === 'enter' || k === ' ')) { startBattle(); return; }
  if (screen === 'end' && (k === 'r' || k === 'enter')) { startBattle(); return; }
  if (k === 'm') { setMuted(!isMuted()); return; }
  if (screen !== 'battle') return;
  if (k === 'h') { helpOpen = !helpOpen; return; }
  if (helpOpen) { if (k === 'escape') helpOpen = false; return; }
  if (k === 'r') { startBattle(); return; }
  if (busy || phase !== 'player') return;
  const moveCursor = (dx, dy) => {
    cursor = { x: Math.max(0, Math.min(COLS - 1, cursor.x + dx)), y: Math.max(0, Math.min(ROWS - 1, cursor.y + dy)) };
    hover = { ...cursor };
    pathPreview = [];
    if (selected && mode === 'move' && moveRange.has(key(cursor.x, cursor.y)) && !unitAt(cursor.x, cursor.y))
      pathPreview = pathTo(moveRange.get(key(cursor.x, cursor.y)));
  };
  if (k === 'arrowleft' || k === 'a') moveCursor(-1, 0);
  else if (k === 'arrowright' || k === 'd') moveCursor(1, 0);
  else if (k === 'arrowup' || k === 'w') moveCursor(0, -1);
  else if (k === 'arrowdown' || k === 's') moveCursor(0, 1);
  else if (k === 'enter' || k === ' ') handleTileClick(cursor.x, cursor.y);
  else if (k === 'tab') {
    e.preventDefault();
    const ready = alive('player').filter((u) => !u.acted);
    if (ready.length) {
      const idx = selected ? ready.indexOf(selected) : -1;
      select(ready[(idx + 1) % ready.length]);
    }
  }
  else if (k === 'e') endPlayerPhase();
  else if (k === 'u') undoAction();
  else if (k === 'escape') { if (selected && undoState) undoAction(); else deselect(); }
});

// ---------- deterministic screenshot scenes ----------
function place(id, x, y, hp) {
  const u = units.find((v) => v.id === id);
  u.x = x; u.y = y; if (hp !== undefined) u.hp = hp;
  const { px, py } = tileCenter(x, y); u.px = px; u.py = py;
  return u;
}
function setupShot(name) {
  resetGame();
  if (name === 'title') { screen = 'title'; return; }
  screen = 'battle';
  if (name === 'battle') {
    turn = 3;
    place('p1', 6, 5, 27);            // knight on the south bridge
    place('p2', 4, 6, 28); place('p3', 5, 2, 18); place('p4', 3, 4, 20); place('p5', 2, 6, 21);
    place('e1', 7, 5, 24);            // brute blocking the bridgehead
    place('e2', 9, 3, 24); place('e3', 10, 2, 21); place('e4', 10, 6, 16);
    place('e5', 8, 7, 19); place('e6', 11, 4, 46);
    units.find((u) => u.id === 'p3').acted = true;
    log = ['Wren wounds Mother Gloom from the west bank.',
           'Ser Branna holds the south bridge!',
           'Hover shows the forecast — click the brute to strike.'];
    select(units.find((u) => u.id === 'p1'));
    mode = 'move'; undoState = null;
    moveRange = new Map([[key(6, 5), { x: 6, y: 5, cost: 0, prev: null }]]);
    // show full move+strike reach around the bridgehead for the cover shot
    const full = computeMoveRange(selected);
    moveRange = full; attackTiles = computeAttackTiles(selected, full);
    hover = { x: 7, y: 5 }; cursor = { x: 7, y: 5 };
  } else if (name === 'combat') {
    turn = 4; phase = 'enemy';
    place('p1', 7, 4, 19); place('p2', 6, 5, 22); place('p3', 5, 2, 14);
    place('p4', 6, 2, 12); place('p5', 4, 6, 21);
    place('e1', 8, 4, 17); place('e2', 8, 6, 24); place('e3', 10, 2, 21);
    const hexer = place('e4', 8, 2, 16);
    place('e5', 9, 7, 19); place('e6', 11, 4, 38);
    activeEnemy = hexer; hexer.swing = 1; hexer.dir = -1;
    const mage = units.find((u) => u.id === 'p4'); mage.flash = 0.8;
    projectiles = [{ x0: hexer.px - 14, y0: hexer.py - 30, x1: mage.px, y1: mage.py - 18, t: 0.24, dur: 0.34, kind: 'magic', arc: 12 }];
    floaters = [{ x: mage.px, y: mage.py - 46, text: 'CRIT -13', color: '#ffd166', t: 0.18, big: true }];
    for (let i = 0; i < 22; i++)
      particles.push({ x: mage.px + (hash(i, 1) - 0.5) * 52, y: mage.py - 18 + (hash(i, 2) - 0.5) * 44,
        vx: 0, vy: 0, life: 2, t: 0.2, color: i % 3 ? '#ff9a3c' : '#ffd166', r: 2 + hash(i, 3) * 3 });
    banner = { text: 'ENEMY PHASE', sub: 'Mother Gloom curses Ilya Ember!', t: 0.45, color: '#ff7a5c' };
    hover = { x: 8, y: 2 }; cursor = { x: 8, y: 2 };
    log = ['Ghor the Wall batters Ser Branna for 8.',
           'Mother Gloom raises her curse-fire…',
           'The Ashen Host presses the bridges.'];
  } else if (name === 'victory') {
    turn = 7; stats = { kills: 6, damageDealt: 148, heals: 28 };
    place('p1', 9, 4, 16); place('p2', 10, 6, 12); place('p3', 8, 2, 18);
    place('p4', 8, 5, 9); place('p5', 7, 6, 21);
    for (const e of alive('enemy')) e.alive = false;
    result = 'victory'; screen = 'end';
  }
}

resetGame();
if (SHOT) setupShot(SHOT);
requestAnimationFrame(frame);
if (SHOT) requestAnimationFrame(() => requestAnimationFrame(() => { window.__shotReady = true; }));
