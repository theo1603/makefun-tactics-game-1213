// Canvas art for Ember Banner: textured terrain and hand-drawn unit figures.
// Everything is drawn with paths — no images.
import { TILE, BOARD_X, BOARD_Y } from './data.js';

export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0; h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

export function tileCenter(x, y) { return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 }; }

export function drawTerrain(c, ch, x, y, t) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const alt = (x + y) % 2 === 0;
  if (ch === 'W') {
    const g = c.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, '#1d5f7a'); g.addColorStop(0.5, '#2a7fa3'); g.addColorStop(1, '#174e66');
    c.fillStyle = g; c.fillRect(px, py, TILE, TILE);
    c.strokeStyle = 'rgba(190,235,255,0.5)'; c.lineWidth = 2; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 12 + i * 20 + Math.sin(t * 1.6 + x * 1.3 + i * 2.1) * 2.5;
      const wx = px + 6 + hash(x, y, i) * 18;
      c.beginPath(); c.moveTo(wx, wy);
      c.quadraticCurveTo(wx + 10, wy - 4, wx + 20, wy);
      c.quadraticCurveTo(wx + 30, wy + 4, wx + 40, wy); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.beginPath(); c.ellipse(px + 18 + hash(x, y, 9) * 28, py + 14 + hash(x, y, 8) * 34, 7, 2.4, 0, 0, 7); c.fill();
    return;
  }
  // grass base with mottle + blades
  const g = c.createLinearGradient(px, py, px + TILE, py + TILE);
  if (ch === '^') { g.addColorStop(0, alt ? '#8a7a4e' : '#7d6e45'); g.addColorStop(1, '#66582f'); }
  else if (ch === 'F') { g.addColorStop(0, alt ? '#3d6b35' : '#35602e'); g.addColorStop(1, '#2a4f26'); }
  else { g.addColorStop(0, alt ? '#5d8f43' : '#54843c'); g.addColorStop(1, alt ? '#4c7836' : '#456f31'); }
  c.fillStyle = g; c.fillRect(px, py, TILE, TILE);
  if (hash(x, y, 31) > 0.55) {
    c.fillStyle = 'rgba(146,116,72,0.20)';
    c.beginPath(); c.ellipse(px + 14 + hash(x, y, 32) * 36, py + 16 + hash(x, y, 33) * 34, 11, 5.5, hash(x, y, 34), 0, 7); c.fill();
  }
  for (let i = 0; i < 13; i++) {
    const gx = px + 4 + hash(x, y, i * 3) * 56, gy = py + 6 + hash(x, y, i * 3 + 1) * 52;
    c.strokeStyle = hash(x, y, i) > 0.5 ? 'rgba(220,255,170,0.28)' : 'rgba(20,50,15,0.35)';
    c.lineWidth = 1.4; c.beginPath();
    c.moveTo(gx, gy); c.quadraticCurveTo(gx + 1.5, gy - 5, gx + 3.5, gy - 7); c.stroke();
  }
  if (hash(x, y, 40) > 0.72 && ch === '.') { // wildflowers
    for (let i = 0; i < 4; i++) {
      const fx = px + 10 + hash(x, y, 50 + i) * 44, fy = py + 12 + hash(x, y, 60 + i) * 40;
      c.fillStyle = ['#ffd166', '#f4a7c3', '#ffffff'][i % 3];
      for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; c.beginPath(); c.arc(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 2, 0, 7); c.fill(); }
      c.fillStyle = '#e8871e'; c.beginPath(); c.arc(fx, fy, 1.8, 0, 7); c.fill();
    }
  }
  if (ch === 'F') drawTree(c, px + 20 + hash(x, y, 3) * 8, py + 50, 1.28, x, y);
  if (ch === 'F') drawTree(c, px + 45, py + 54, 0.92, x + 9, y + 4);
  if (ch === '^') {
    // rocky knoll with a flat top
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath(); c.ellipse(px + 33, py + 54, 27, 7, 0, 0, 7); c.fill();
    const rock = c.createLinearGradient(px, py + 12, px, py + 56);
    rock.addColorStop(0, '#b8a888'); rock.addColorStop(0.55, '#8d7c5c'); rock.addColorStop(1, '#6b5b3e');
    c.fillStyle = rock;
    c.beginPath();
    c.moveTo(px + 6, py + 56); c.lineTo(px + 16, py + 26); c.lineTo(px + 26, py + 15);
    c.lineTo(px + 42, py + 13); c.lineTo(px + 52, py + 28); c.lineTo(px + 59, py + 56); c.closePath(); c.fill();
    c.fillStyle = '#c9bb98';
    c.beginPath(); c.moveTo(px + 26, py + 15); c.lineTo(px + 42, py + 13); c.lineTo(px + 50, py + 26); c.lineTo(px + 20, py + 28); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(60,48,28,0.55)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(px + 24, py + 30); c.lineTo(px + 30, py + 46); c.lineTo(px + 26, py + 56); c.stroke();
    c.beginPath(); c.moveTo(px + 44, py + 28); c.lineTo(px + 40, py + 44); c.stroke();
    // little pennant marking high ground
    c.strokeStyle = '#4a3820'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(px + 52, py + 30); c.lineTo(px + 52, py + 12); c.stroke();
    c.fillStyle = '#e8b13c';
    c.beginPath(); c.moveTo(px + 52, py + 12); c.lineTo(px + 62, py + 15.5); c.lineTo(px + 52, py + 19); c.closePath(); c.fill();
  }
  if (ch === '#') {
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.ellipse(px + 32, py + 56, 28, 6, 0, 0, 7); c.fill();
    const stone = ['#9a938a', '#857e74', '#a8a199', '#776f63'];
    const blocks = [[6, 34, 24, 22], [32, 38, 26, 18], [12, 16, 22, 20], [36, 20, 20, 19], [22, 4, 20, 15]];
    blocks.forEach(([bx, by, bw, bh], i) => {
      c.fillStyle = stone[i % 4]; rr(c, px + bx, py + by, bw, bh, 3); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.20)'; c.fillRect(px + bx + 2, py + by + 2, bw - 4, 3);
      c.strokeStyle = 'rgba(40,36,30,0.5)'; c.lineWidth = 1.2; rr(c, px + bx, py + by, bw, bh, 3); c.stroke();
    });
    c.strokeStyle = 'rgba(70,110,50,0.8)'; c.lineWidth = 2; // ivy
    c.beginPath(); c.moveTo(px + 14, py + 56); c.quadraticCurveTo(px + 8, py + 34, px + 18, py + 18); c.stroke();
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#4d7c38';
      c.beginPath(); c.ellipse(px + 11 + hash(x, y, i) * 10, py + 22 + i * 8, 4, 2.6, i, 0, 7); c.fill();
    }
  }
  if (ch === '=') {
    // stone bridge over water
    const wg = c.createLinearGradient(px, py, px, py + TILE);
    wg.addColorStop(0, '#1d5f7a'); wg.addColorStop(1, '#174e66');
    c.fillStyle = wg; c.fillRect(px, py, TILE, TILE);
    const bg = c.createLinearGradient(px, py + 8, px, py + 56);
    bg.addColorStop(0, '#b3a58c'); bg.addColorStop(0.5, '#97876a'); bg.addColorStop(1, '#7a6a4f');
    c.fillStyle = bg; rr(c, px - 2, py + 9, TILE + 4, 46, 4); c.fill();
    c.strokeStyle = 'rgba(70,58,38,0.65)'; c.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(px + i * 16, py + 10); c.lineTo(px + i * 16, py + 54); c.stroke(); }
    c.beginPath(); c.moveTo(px, py + 32); c.lineTo(px + TILE, py + 32); c.stroke();
    c.fillStyle = '#8a795a'; c.fillRect(px - 2, py + 6, TILE + 4, 6); c.fillRect(px - 2, py + 52, TILE + 4, 6);
    c.fillStyle = '#c4b493';
    for (let i = 0; i < 5; i++) { c.fillRect(px + 2 + i * 14, py + 3, 6, 7); c.fillRect(px + 2 + i * 14, py + 54, 6, 7); }
  }
}

function drawTree(c, cx, baseY, s, x, y) {
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.beginPath(); c.ellipse(cx + 3, baseY + 3, 17 * s, 5 * s, 0, 0, 7); c.fill();
  c.fillStyle = '#5a3d22';
  c.beginPath();
  c.moveTo(cx - 3.4 * s, baseY); c.lineTo(cx - 1.8 * s, baseY - 16 * s);
  c.lineTo(cx + 1.8 * s, baseY - 16 * s); c.lineTo(cx + 3.4 * s, baseY); c.closePath(); c.fill();
  const layers = [[19, 0, '#2c5c2a'], [15.5, 13, '#357035'], [11.5, 25, '#418544'], [7.5, 36, '#4f9a50']];
  for (const [r, up, col] of layers) {
    c.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + hash(x, y, up + i);
      c.beginPath();
      c.arc(cx + Math.cos(a) * r * 0.45 * s, baseY - (14 + up) * s + Math.sin(a) * r * 0.3 * s, r * 0.62 * s, 0, 7);
      c.fill();
    }
    c.beginPath(); c.arc(cx, baseY - (16 + up) * s, r * 0.66 * s, 0, 7); c.fill();
  }
  c.fillStyle = 'rgba(190,255,170,0.35)';
  c.beginPath(); c.arc(cx - 5 * s, baseY - 46 * s, 5 * s, 0, 7); c.fill();
  if (hash(x, y, 77) > 0.45) { // ember-fruit
    c.fillStyle = '#ff9a3c';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.arc(cx + (hash(x, y, 80 + i) - 0.5) * 24 * s, baseY - (24 + hash(x, y, 90 + i) * 24) * s, 2.1, 0, 7);
      c.fill();
    }
  }
}

const PALETTES = {
  knight: { cloth: '#2e5fa3', trim: '#e8b13c', skin: '#f0c297', hair: '#5a3a1e', metal: '#c9d4e2' },
  lancer: { cloth: '#2e8f7a', trim: '#f2e3b3', skin: '#c98a5a', hair: '#201510', metal: '#c9d4e2' },
  archer: { cloth: '#4d7c38', trim: '#a9743c', skin: '#f4cf9f', hair: '#a44a1e', metal: '#8a8f96' },
  mage:   { cloth: '#7a3d99', trim: '#ff9a3c', skin: '#e8b48a', hair: '#2a2a3a', metal: '#e8b13c' },
  healer: { cloth: '#e8e2d2', trim: '#d9a441', skin: '#8a5a38', hair: '#14100c', metal: '#d9a441' },
  brute:  { cloth: '#6e3a2a', trim: '#3a3a3a', skin: '#9aa578', hair: '#22201a', metal: '#7d838c' },
  stalker:{ cloth: '#33403a', trim: '#7ac74f', skin: '#d8c8a8', hair: '#10151a', metal: '#c9d4e2' },
  slinger:{ cloth: '#8a5a2a', trim: '#c94f2e', skin: '#a87448', hair: '#2a1a0e', metal: '#8a8f96' },
  hexer:  { cloth: '#3a2a52', trim: '#9a6ae0', skin: '#cbb8d8', hair: '#e8e4f2', metal: '#9a6ae0' },
  warden: { cloth: '#4a2028', trim: '#e04a3a', skin: '#b89878', hair: '#0e0c0c', metal: '#5a6068' },
};

// Draw one unit figure centred at (cx, cy) with feet near cy+22. dir: 1 faces right, -1 left.
export function drawUnit(c, u, cx, cy, t, opts = {}) {
  const p = PALETTES[u.cls] || PALETTES.knight;
  const dir = opts.dir ?? (u.side === 'player' ? 1 : -1);
  const bob = opts.still ? 0 : Math.sin(t * 2.4 + (u.phase || 0)) * 1.4;
  const big = u.cls === 'brute' || u.cls === 'warden' ? 1.16 : 1;
  const lunge = opts.lunge || 0;
  c.save();
  c.translate(cx + dir * lunge, cy + bob);
  c.scale(dir * big, big);
  // shadow
  c.fillStyle = 'rgba(0,0,0,0.32)';
  c.beginPath(); c.ellipse(0, 23 - bob, 17, 5, 0, 0, 7); c.fill();
  // team base ring
  c.strokeStyle = u.side === 'player' ? 'rgba(90,180,255,0.9)' : 'rgba(255,92,72,0.9)';
  c.lineWidth = 2.4;
  c.beginPath(); c.ellipse(0, 22 - bob, 16, 5, 0, 0, 7); c.stroke();

  const robe = ['mage', 'healer', 'hexer'].includes(u.cls);
  // legs / robe
  if (robe) {
    const g = c.createLinearGradient(0, -6, 0, 22);
    g.addColorStop(0, p.cloth); g.addColorStop(1, shade(p.cloth, -34));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-6, -8); c.lineTo(6, -8); c.lineTo(12, 21); c.quadraticCurveTo(0, 25, -12, 21); c.closePath(); c.fill();
    c.strokeStyle = p.trim; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-11, 19); c.quadraticCurveTo(0, 23, 11, 19); c.stroke();
  } else {
    c.fillStyle = shade(p.cloth, -26);
    rr(c, -8, 6, 6.5, 14, 2.5); c.fill();
    rr(c, 2, 6, 6.5, 14, 2.5); c.fill();
    c.fillStyle = '#3a2a1a'; // boots
    rr(c, -9.5, 18, 9, 4.5, 2); c.fill();
    rr(c, 1.5, 18, 9, 4.5, 2); c.fill();
    // tunic / armour torso
    const g = c.createLinearGradient(-9, -12, 9, 10);
    g.addColorStop(0, lighten(p.cloth, 22)); g.addColorStop(1, shade(p.cloth, -22));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-9, -11); c.quadraticCurveTo(0, -15, 9, -11);
    c.lineTo(8, 8); c.quadraticCurveTo(0, 11, -8, 8); c.closePath(); c.fill();
    c.fillStyle = '#4a3320'; c.fillRect(-8, 4.5, 16, 3.4); // belt
    c.fillStyle = p.trim; c.fillRect(-2, 4.8, 4, 2.8);
  }
  if (robe) { // torso over robe
    const g = c.createLinearGradient(-9, -12, 9, 2);
    g.addColorStop(0, lighten(p.cloth, 20)); g.addColorStop(1, p.cloth);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-8.5, -11); c.quadraticCurveTo(0, -15, 8.5, -11); c.lineTo(6.5, 0); c.lineTo(-6.5, 0); c.closePath(); c.fill();
  }
  // cape for knight / warden
  if (u.cls === 'knight' || u.cls === 'warden') {
    c.fillStyle = u.cls === 'knight' ? '#274b7d' : '#5c1620';
    c.beginPath();
    c.moveTo(-8, -11); c.quadraticCurveTo(-17, 2, -14, 20);
    c.quadraticCurveTo(-9, 15, -7, 4); c.closePath(); c.fill();
  }
  // head
  c.fillStyle = p.skin;
  c.beginPath(); c.arc(0, -19, 7.6, 0, 7); c.fill();
  // eyes
  c.fillStyle = '#221812';
  c.beginPath(); c.arc(2.8, -19.4, 1.05, 0, 7); c.fill();
  c.beginPath(); c.arc(6.2, -19.4, 1.05, 0, 7); c.fill();
  drawHeadgear(c, u.cls, p);
  drawWeapon(c, u.cls, p, t, opts);
  c.restore();
}

function drawHeadgear(c, cls, p) {
  if (cls === 'knight' || cls === 'warden') {
    const g = c.createLinearGradient(-8, -28, 8, -14);
    g.addColorStop(0, lighten(p.metal, 30)); g.addColorStop(1, shade(p.metal, -30));
    c.fillStyle = g;
    c.beginPath(); c.arc(0, -20, 8.4, Math.PI, 0); c.lineTo(8.4, -15); c.lineTo(-8.4, -15); c.closePath(); c.fill();
    c.fillStyle = shade(p.metal, -18); c.fillRect(-8.4, -16.4, 16.8, 2.2);
    c.fillStyle = cls === 'knight' ? '#e04a3a' : '#ff5c48'; // plume / crest
    c.beginPath();
    c.moveTo(-2, -28); c.quadraticCurveTo(-12, -33, -15, -24);
    c.quadraticCurveTo(-8, -26, -3, -24); c.closePath(); c.fill();
    if (cls === 'warden') { // horned helm
      c.strokeStyle = '#d8cfb8'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-7, -24); c.quadraticCurveTo(-15, -28, -15, -35); c.stroke();
      c.beginPath(); c.moveTo(7, -24); c.quadraticCurveTo(15, -28, 15, -35); c.stroke();
    }
  } else if (cls === 'mage' || cls === 'hexer') {
    c.fillStyle = p.cloth;
    c.beginPath(); // pointed hat
    c.moveTo(-9.5, -23); c.quadraticCurveTo(0, -27, 9.5, -23);
    c.quadraticCurveTo(0, -20.5, -9.5, -23); c.fill();
    c.beginPath();
    c.moveTo(-5.5, -24); c.quadraticCurveTo(-2, -40, 6, -43);
    c.quadraticCurveTo(3, -33, 5.5, -24); c.closePath(); c.fill();
    c.fillStyle = p.trim; c.fillRect(-5.5, -26, 11, 2.6);
    c.beginPath(); c.arc(6, -43, 2.4, 0, 7); c.fill();
    c.fillStyle = p.hair; // hair spilling out
    c.beginPath(); c.ellipse(-7, -15, 2.6, 6, 0.15, 0, 7); c.fill();
  } else if (cls === 'archer' || cls === 'stalker') {
    c.fillStyle = p.cloth; // hood
    c.beginPath();
    c.arc(0, -19.5, 8.8, Math.PI * 0.95, Math.PI * 2.05);
    c.quadraticCurveTo(9, -12, 5.5, -12.5);
    c.quadraticCurveTo(7, -19, 0, -20);
    c.quadraticCurveTo(-7, -19, -5.5, -12.5);
    c.quadraticCurveTo(-9, -12, -8.8, -19.5); c.fill();
    c.fillStyle = p.hair;
    c.beginPath(); c.arc(1, -24.5, 5.4, Math.PI, 0); c.fill();
  } else if (cls === 'healer') {
    c.fillStyle = p.hair;
    c.beginPath(); c.arc(0, -20.5, 8.2, Math.PI * 0.9, Math.PI * 2.1); c.fill();
    c.beginPath(); c.ellipse(-7.4, -13, 2.8, 7, 0.1, 0, 7); c.fill();
    c.beginPath(); c.ellipse(7.4, -13, 2.8, 7, -0.1, 0, 7); c.fill();
    c.strokeStyle = p.trim; c.lineWidth = 2.2; // circlet
    c.beginPath(); c.arc(0, -21, 8, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(4.5, -26.5, 2, 0, 7); c.fill();
  } else if (cls === 'brute') {
    c.fillStyle = p.hair; // mohawk + jaw
    c.beginPath();
    c.moveTo(-2, -26); c.lineTo(0, -35); c.lineTo(3, -27); c.lineTo(5, -33); c.lineTo(6, -25);
    c.quadraticCurveTo(0, -23, -2, -26); c.fill();
    c.fillStyle = shade(p.skin, -18);
    c.beginPath(); c.ellipse(2, -13.6, 5, 3, 0, 0, 7); c.fill();
    c.fillStyle = '#f2ead8'; // tusks
    c.beginPath(); c.moveTo(-1, -13); c.lineTo(0.4, -9.5); c.lineTo(1.8, -13); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(4.6, -13); c.lineTo(6, -9.5); c.lineTo(7.4, -13); c.closePath(); c.fill();
  } else { // lancer / slinger hair
    c.fillStyle = p.hair;
    c.beginPath(); c.arc(0.5, -21, 8, Math.PI * 0.92, Math.PI * 2.08); c.fill();
    c.beginPath(); c.ellipse(-6.8, -16, 2.4, 5, 0.2, 0, 7); c.fill();
    if (cls === 'lancer') {
      c.strokeStyle = p.trim; c.lineWidth = 2.4;
      c.beginPath(); c.arc(0, -20.6, 8.2, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    }
  }
}

function drawWeapon(c, cls, p, t, opts) {
  const swing = opts.swing || 0; // 0..1 attack animation
  c.lineCap = 'round';
  const arm = (x1, y1, x2, y2) => {
    c.strokeStyle = p.cloth; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.fillStyle = p.skin; c.beginPath(); c.arc(x2, y2, 2.7, 0, 7); c.fill();
  };
  if (cls === 'knight') {
    // shield on the front arm
    arm(-6, -8, -11, 1);
    const g = c.createLinearGradient(-18, -10, -6, 12);
    g.addColorStop(0, '#3f74bd'); g.addColorStop(1, '#24497a');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-17, -9); c.lineTo(-6, -9); c.lineTo(-6.5, 4);
    c.quadraticCurveTo(-11.5, 13, -16.5, 4); c.closePath(); c.fill();
    c.strokeStyle = p.trim; c.lineWidth = 1.8; c.stroke();
    c.fillStyle = '#ffd166'; // ember sigil
    c.beginPath();
    c.moveTo(-11.5, -5); c.quadraticCurveTo(-8, 0, -11.5, 5);
    c.quadraticCurveTo(-15, 0, -11.5, -5); c.fill();
    // sword, raised when swinging
    const a = -0.7 - swing * 1.9;
    const hx = 10, hy = -2 - swing * 6;
    arm(7, -8, hx, hy);
    c.save(); c.translate(hx, hy); c.rotate(a);
    c.fillStyle = '#e8eef6'; c.beginPath();
    c.moveTo(-1.6, 0); c.lineTo(0, -21); c.lineTo(1.6, 0); c.closePath(); c.fill();
    c.strokeStyle = '#9fb2c8'; c.lineWidth = 0.8; c.stroke();
    c.fillStyle = p.trim; c.fillRect(-4.4, 0, 8.8, 2.2);
    c.fillStyle = '#4a3320'; c.fillRect(-1.2, 2.2, 2.4, 4.4);
    c.restore();
  } else if (cls === 'lancer') {
    const thrust = swing * 10;
    arm(7, -8, 11 + thrust * 0.4, -4);
    arm(-7, -8, -10, 2);
    c.save(); c.translate(11 + thrust, -4); c.rotate(-0.32);
    c.strokeStyle = '#7a5230'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-16, 0); c.lineTo(20, 0); c.stroke();
    c.fillStyle = '#e8eef6';
    c.beginPath(); c.moveTo(20, -3); c.lineTo(30, 0); c.lineTo(20, 3); c.closePath(); c.fill();
    c.fillStyle = '#2e8f7a'; // pennon
    c.beginPath(); c.moveTo(16, 0); c.lineTo(6, 6 + Math.sin(t * 6) * 1.6); c.lineTo(16, 7); c.closePath(); c.fill();
    c.restore();
  } else if (cls === 'archer' || cls === 'slinger') {
    arm(6, -8, 13, -9);
    arm(-6, -8, -2, -3);
    c.strokeStyle = '#7a5230'; c.lineWidth = 2.8;
    c.beginPath(); c.arc(11, -9, 13, -1.25, 1.25); c.stroke();
    const pull = swing * 7;
    c.strokeStyle = 'rgba(240,240,230,0.9)'; c.lineWidth = 1.1;
    const top = { x: 11 + Math.cos(-1.25) * 13, y: -9 + Math.sin(-1.25) * 13 };
    const bot = { x: 11 + Math.cos(1.25) * 13, y: -9 + Math.sin(1.25) * 13 };
    c.beginPath(); c.moveTo(top.x, top.y); c.lineTo(13 - pull, -9); c.lineTo(bot.x, bot.y); c.stroke();
    if (swing > 0.05) { // nocked arrow
      c.strokeStyle = '#a9743c'; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(13 - pull, -9); c.lineTo(27, -9); c.stroke();
      c.fillStyle = '#e8eef6';
      c.beginPath(); c.moveTo(27, -11); c.lineTo(31, -9); c.lineTo(27, -7); c.closePath(); c.fill();
    }
    // quiver
    c.fillStyle = '#6e4a2a'; rr(c, -13, -12, 5, 13, 2); c.fill();
    c.strokeStyle = '#c9b896'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-11.5, -12); c.lineTo(-13, -17); c.stroke();
    c.beginPath(); c.moveTo(-9.5, -12); c.lineTo(-9, -17.5); c.stroke();
  } else if (cls === 'mage' || cls === 'hexer' || cls === 'healer') {
    const raise = swing * 7;
    arm(7, -8, 12, -5 - raise);
    arm(-7, -8, -10, 1);
    c.strokeStyle = '#5a3d22'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(12, 14 - raise); c.lineTo(13.5, -22 - raise); c.stroke();
    const orbCol = cls === 'mage' ? '#ff9a3c' : cls === 'hexer' ? '#b78af0' : '#ffd166';
    const glow = c.createRadialGradient(13.5, -25 - raise, 1, 13.5, -25 - raise, 13 + swing * 8);
    glow.addColorStop(0, orbCol); glow.addColorStop(0.35, orbCol + 'aa'); glow.addColorStop(1, orbCol + '00');
    c.fillStyle = glow;
    c.beginPath(); c.arc(13.5, -25 - raise, 13 + swing * 8, 0, 7); c.fill();
    c.fillStyle = '#fff3d6';
    c.beginPath(); c.arc(13.5, -25 - raise, 3.4 + Math.sin(t * 5) * 0.5 + swing * 2, 0, 7); c.fill();
    if (cls === 'healer') { // lantern hanging from staff
      c.strokeStyle = '#8a6a2a'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(13, -18 - raise); c.lineTo(18, -13 - raise); c.stroke();
      c.fillStyle = '#6e5320'; rr(c, 15, -13 - raise, 6.5, 8.5, 1.6); c.fill();
      c.fillStyle = '#ffe9a8'; rr(c, 16.2, -11.6 - raise, 4.1, 5.6, 1.2); c.fill();
    }
  } else if (cls === 'brute' || cls === 'warden') {
    const a = -0.5 - swing * 2.1;
    const hx = 11, hy = -3 - swing * 7;
    arm(8, -8, hx, hy);
    arm(-8, -8, -12, 2);
    // spiked pauldron
    c.fillStyle = p.metal;
    c.beginPath(); c.arc(-8, -10, 6, Math.PI, 0); c.fill();
    c.beginPath(); c.arc(8, -10, 6, Math.PI, 0); c.fill();
    c.save(); c.translate(hx, hy); c.rotate(a);
    c.strokeStyle = '#4a3320'; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(0, 5); c.lineTo(0, -19); c.stroke();
    const g = c.createLinearGradient(-4, -26, 12, -10);
    g.addColorStop(0, '#d5dde8'); g.addColorStop(1, '#7d8896');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -24); c.quadraticCurveTo(13, -22, 12, -10);
    c.quadraticCurveTo(6, -14, 0, -13); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(50,58,70,0.7)'; c.lineWidth = 1.1; c.stroke();
    c.restore();
  } else if (cls === 'stalker') {
    const stab = swing * 9;
    arm(7, -8, 11 + stab * 0.5, -4);
    arm(-7, -8, -11, -1);
    for (const [hx, hy, flip] of [[11 + stab, -4, 1], [-11, -1, -1]]) {
      c.save(); c.translate(hx, hy); c.scale(flip, 1); c.rotate(-0.5);
      c.fillStyle = '#e8eef6';
      c.beginPath(); c.moveTo(-1.3, 0); c.lineTo(0, -12); c.lineTo(1.3, 0); c.closePath(); c.fill();
      c.fillStyle = '#33403a'; c.fillRect(-1.1, 0, 2.2, 4);
      c.restore();
    }
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
export function lighten(hex, amt) { return shade(hex, amt); }
export { rr };
