// art.js — all canvas drawing for the bazaar: prop-dense tiles (striped
// awnings, stalls, pots, carpets, fountain, rooftops, sun gate) and big
// readable unit figures with distinct silhouettes per class/kind.

import { tileHash } from './random.js';

export const PAL = {
  cream: '#f7ead2', stone: '#eed9ae', stone2: '#e3c88f', ink: '#3a2415',
  saffron: '#f2a81d', gold: '#f2b134', coral: '#e4572e', red: '#c93b2e',
  turq: '#0e7c86', turqL: '#17a398', indigo: '#2b3a67', purple: '#7b2d8b',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function stripes(ctx, x, y, w, h, c1, c2, n = 6) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? c1 : c2;
    ctx.fillRect(x + (w / n) * i, y, w / n + 1, h);
  }
}
function canopy(ctx, x, y, w, h, c1, c2) {
  // Trapezoid striped awning with scalloped front edge.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h); ctx.lineTo(x + 10, y); ctx.lineTo(x + w - 10, y); ctx.lineTo(x + w - 4, y + h);
  ctx.closePath(); ctx.clip();
  stripes(ctx, x, y, w, h, c1, c2, 7);
  ctx.fillStyle = 'rgba(58,36,21,0.16)';
  ctx.fillRect(x, y + h - 6, w, 6);
  ctx.restore();
  ctx.strokeStyle = 'rgba(58,36,21,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h); ctx.lineTo(x + 10, y); ctx.lineTo(x + w - 10, y); ctx.lineTo(x + w - 4, y + h);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(x + 7 + (w - 14) / 7 * (i + 0.5), y + h, (w - 14) / 14, 0, Math.PI);
    ctx.fillStyle = i % 2 ? c1 : c2; ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,21,0.4)'; ctx.lineWidth = 1; ctx.stroke();
  }
}
function pot(ctx, x, y, s, body = '#b5651d', band = '#7a3b12') {
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.32, y - s);
  ctx.quadraticCurveTo(x - s * 0.62, y - s * 0.55, x - s * 0.42, y - s * 0.12);
  ctx.quadraticCurveTo(x, y + s * 0.06, x + s * 0.42, y - s * 0.12);
  ctx.quadraticCurveTo(x + s * 0.62, y - s * 0.55, x + s * 0.32, y - s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,21,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = band;
  ctx.fillRect(x - s * 0.36, y - s * 1.06, s * 0.72, s * 0.14);
  ctx.strokeStyle = band; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - s * 0.5, y - s * 0.55); ctx.lineTo(x + s * 0.5, y - s * 0.55); ctx.stroke();
}
function crate(ctx, x, y, s) {
  ctx.fillStyle = '#a9743a'; ctx.fillRect(x, y, s, s);
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, s, s);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y); ctx.lineTo(x, y + s); ctx.stroke();
}
function sack(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.4, y);
  ctx.quadraticCurveTo(x - s * 0.55, y - s * 0.8, x - s * 0.15, y - s * 0.95);
  ctx.lineTo(x + s * 0.15, y - s * 0.95);
  ctx.quadraticCurveTo(x + s * 0.55, y - s * 0.8, x + s * 0.4, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,21,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  circle(ctx, x, y - s * 0.95, s * 0.2, '#f2a81d');
}
function palm(ctx, x, y, s) {
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - s * 0.6, x + 6, y - s); ctx.stroke();
  ctx.strokeStyle = '#1e8a5a'; ctx.lineWidth = 2.6;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.08 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(x + 6, y - s);
    ctx.quadraticCurveTo(x + 6 + Math.cos(a) * s * 0.5, y - s - Math.sin(a) * s * 0.42,
      x + 6 + Math.cos(a) * s * 0.78, y - s - Math.sin(a) * s * 0.3 + 6);
    ctx.stroke();
  }
  circle(ctx, x + 3, y - s + 3, 3, '#e4572e');
  circle(ctx, x + 9, y - s + 4, 3, '#f2a81d');
}
function lantern(ctx, x, y, s, color) {
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x, y - s * 0.6); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y - s * 0.6); ctx.lineTo(x + s * 0.3, y - s * 0.6);
  ctx.lineTo(x + s * 0.42, y); ctx.lineTo(x - s * 0.42, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,21,0.6)'; ctx.stroke();
  circle(ctx, x, y - s * 0.3, s * 0.16, '#fff3c4');
}

export function drawTile(ctx, ch, gx, gy, px, py, S) {
  const h1 = tileHash(gx, gy, 1), h2 = tileHash(gx, gy, 2), h3 = tileHash(gx, gy, 3);
  // Stone street base (checker of warm creams + speckle + grout).
  ctx.fillStyle = (gx + gy) % 2 ? '#f0dcb2' : '#e9d09c';
  ctx.fillRect(px, py, S, S);
  ctx.fillStyle = 'rgba(160,110,60,0.20)';
  for (let i = 0; i < 4; i++) {
    const sx = px + tileHash(gx, gy, 10 + i) * (S - 8) + 4;
    const sy = py + tileHash(gx, gy, 20 + i) * (S - 8) + 4;
    ctx.fillRect(sx, sy, 3.4, 2.2);
  }
  ctx.strokeStyle = 'rgba(146,104,58,0.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, S - 1, S - 1);
  ctx.beginPath();
  ctx.moveTo(px + S / 2, py + 3); ctx.lineTo(px + S / 2, py + S - 3);
  ctx.strokeStyle = 'rgba(146,104,58,0.22)'; ctx.stroke();

  if (ch === '.') {
    // Decorative corner props so the street never looks empty.
    if (h1 < 0.16) crate(ctx, px + 4, py + S - 20, 15);
    else if (h1 < 0.30) sack(ctx, px + S - 13, py + S - 5, 17, h2 < 0.5 ? '#c93b2e' : '#0e7c86');
    else if (h1 < 0.42) pot(ctx, px + 12, py + S - 4, 15, '#c47b3a');
    else if (h1 < 0.52) { // rug scrap
      ctx.fillStyle = h2 < 0.5 ? '#8e2f4f' : '#28536b';
      ctx.fillRect(px + 6, py + S - 16, 24, 11);
      ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 1.4; ctx.strokeRect(px + 8.5, py + S - 13.5, 19, 6);
    } else if (h1 < 0.60) palm(ctx, px + 8, py + S - 3, 30);
    if (h3 > 0.82) lantern(ctx, px + S - 9, py + 16, 13, h2 < 0.5 ? '#e4572e' : '#17a398');
    return;
  }
  if (ch === 'a') {
    ctx.fillStyle = 'rgba(43,58,103,0.14)';
    ctx.fillRect(px + 3, py + S * 0.42, S - 6, S * 0.52);
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + S - 4); ctx.lineTo(px + 8, py + 16);
    ctx.moveTo(px + S - 8, py + S - 4); ctx.lineTo(px + S - 8, py + 16);
    ctx.stroke();
    const pairs = [['#e4572e', '#f7ead2'], ['#0e7c86', '#f7ead2'], ['#f2a81d', '#c93b2e']];
    const [c1, c2] = pairs[Math.floor(h1 * 3) % 3];
    canopy(ctx, px + 2, py + 3, S - 4, 21, c1, c2);
    sack(ctx, px + 14, py + S - 4, 15, '#7b2d8b');
    crate(ctx, px + S - 21, py + S - 17, 14);
    return;
  }
  if (ch === 'r') {
    ctx.fillStyle = '#c65f33'; ctx.fillRect(px, py, S, S);
    for (let row = 0; row < 5; row++) {
      ctx.fillStyle = row % 2 ? '#d4703f' : '#bc552c';
      ctx.fillRect(px, py + row * (S / 5), S, S / 5 - 2);
      ctx.fillStyle = 'rgba(90,40,20,0.35)';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + ((i + (row % 2) * 0.5) * S) / 4, py + row * (S / 5), 2, S / 5 - 2);
    }
    ctx.strokeStyle = '#8a3b1c'; ctx.lineWidth = 3; ctx.strokeRect(px + 1.5, py + 1.5, S - 3, S - 3);
    if (h1 < 0.5) { // little dome
      ctx.fillStyle = '#0e7c86';
      ctx.beginPath(); ctx.arc(px + S - 14, py + 15, 9, Math.PI, 0); ctx.fill();
      ctx.fillRect(px + S - 23, py + 15, 18, 4);
      circle(ctx, px + S - 14, py + 4, 2.4, '#f2b134');
    } else { // pigeon + rug
      ctx.fillStyle = '#8e2f4f'; ctx.fillRect(px + 5, py + S - 17, 22, 12);
      ctx.strokeStyle = '#f2b134'; ctx.strokeRect(px + 7.5, py + S - 14.5, 17, 7);
      circle(ctx, px + S - 13, py + 13, 5, '#9aa5b1');
      circle(ctx, px + S - 8, py + 9, 3.2, '#5b7a99');
    }
    return;
  }
  if (ch === 'f') {
    ctx.fillStyle = '#bfe8e2'; ctx.fillRect(px, py, S, S);
    ctx.strokeStyle = '#0e7c86'; ctx.lineWidth = 2; ctx.strokeRect(px + 1, py + 1, S - 2, S - 2);
    circle(ctx, px + S / 2, py + S / 2, S * 0.42, '#e8dcc0');
    ctx.strokeStyle = '#0e7c86'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + S / 2, py + S / 2, S * 0.42, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, px + S / 2, py + S / 2, S * 0.34, '#22b8cf');
    circle(ctx, px + S / 2 - 8, py + S / 2 - 6, 7, 'rgba(255,255,255,0.5)');
    circle(ctx, px + S / 2 + 11, py + S / 2 + 9, 5, 'rgba(255,255,255,0.4)');
    circle(ctx, px + S / 2, py + S / 2, 7, '#e8dcc0');
    ctx.strokeStyle = '#0e7c86'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(px + S / 2 + i * 5, py + S / 2 - 4);
      ctx.quadraticCurveTo(px + S / 2 + i * 11, py + S / 2 - 17, px + S / 2 + i * 15, py + S / 2 - 6);
      ctx.stroke();
    }
    return;
  }
  if (ch === 'p') {
    ctx.fillStyle = 'rgba(122,59,18,0.18)';
    ctx.beginPath(); ctx.ellipse(px + S / 2, py + S - 9, S * 0.4, 8, 0, 0, Math.PI * 2); ctx.fill();
    pot(ctx, px + 17, py + S - 6, 30, '#b5651d');
    pot(ctx, px + S - 16, py + S - 5, 24, '#c47b3a', '#8a4a1c');
    pot(ctx, px + S / 2 + 2, py + S - 16, 20, '#a8541f');
    circle(ctx, px + 17, py + S - 38, 3, '#ffd34d'); // oil glint
    return;
  }
  if (ch === 's') {
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(px + 4, py + S * 0.52, S - 8, S * 0.42);
    ctx.fillStyle = '#a9743a'; ctx.fillRect(px + 4, py + S * 0.52, S - 8, 6);
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.6; ctx.strokeRect(px + 4, py + S * 0.52, S - 8, S * 0.42);
    // Goods: fruit + spice cones on the counter.
    const goods = ['#f28c28', '#c93b2e', '#f2a81d', '#7fb069', '#7b2d8b'];
    for (let i = 0; i < 5; i++) {
      const gx2 = px + 11 + i * 11;
      circle(ctx, gx2, py + S * 0.52 - 3, 5.4, goods[(i + Math.floor(h1 * 5)) % 5]);
      circle(ctx, gx2 - 2, py + S * 0.52 - 8, 4, goods[(i + 2) % 5]);
    }
    const pairs = [['#c93b2e', '#f2b134'], ['#17a398', '#f7ead2'], ['#7b2d8b', '#f2a81d']];
    const [c1, c2] = pairs[Math.floor(h2 * 3) % 3];
    canopy(ctx, px, py + 2, S, 24, c1, c2);
    lantern(ctx, px + S - 8, py + 40, 12, '#f2a81d');
    return;
  }
  if (ch === 'c') {
    const base = h1 < 0.5 ? '#8e2f4f' : '#2b3a67';
    ctx.fillStyle = base; ctx.fillRect(px + 3, py + 5, S - 6, S - 10);
    ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 2.4; ctx.strokeRect(px + 6, py + 8, S - 12, S - 16);
    ctx.strokeStyle = '#f7ead2'; ctx.lineWidth = 1.2; ctx.strokeRect(px + 10, py + 12, S - 20, S - 24);
    ctx.save();
    ctx.translate(px + S / 2, py + S / 2); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f2a81d'; ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = base; ctx.fillRect(-6, -6, 12, 12);
    circle(ctx, 0, 0, 3.4, '#f7ead2');
    ctx.restore();
    ctx.fillStyle = '#f7ead2';
    for (let i = 0; i < 6; i++) { ctx.fillRect(px + 5 + i * 10, py + 2, 2, 4); ctx.fillRect(px + 5 + i * 10, py + S - 6, 2, 4); }
    return;
  }
  if (ch === 'd') {
    ctx.fillStyle = '#eec27a'; ctx.fillRect(px, py, S, S);
    ctx.strokeStyle = 'rgba(180,130,60,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(px + 14 + i * 13, py + 18 + (i % 2) * 22, 11, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    ctx.beginPath(); ctx.ellipse(px + S / 2, py + S - 12, S * 0.42, 10, 0, Math.PI, 0); ctx.fill();
    if (h1 < 0.6) pot(ctx, px + S - 14, py + S - 8, 15, '#c47b3a');
    return;
  }
  if (ch === 'g') {
    ctx.fillStyle = '#f6e3b4'; ctx.fillRect(px, py, S, S);
    ctx.fillStyle = '#e4572e'; ctx.fillRect(px + 8, py + S - 10, S - 16, 6);
    ctx.fillStyle = '#f2b134'; ctx.fillRect(px + 12, py + S - 16, S - 24, 6);
    for (const sideX of [px + 3, px + S - 15]) {
      ctx.fillStyle = '#d9b878'; ctx.fillRect(sideX, py + 12, 12, S - 12);
      ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 1.6; ctx.strokeRect(sideX, py + 12, 12, S - 12);
      ctx.fillStyle = '#0e7c86'; ctx.fillRect(sideX, py + 12, 12, 7);
    }
    ctx.fillStyle = '#c93b2e'; ctx.fillRect(px + 2, py + 2, S - 4, 13);
    ctx.strokeStyle = '#7a1f16'; ctx.lineWidth = 1.6; ctx.strokeRect(px + 2, py + 2, S - 4, 13);
    circle(ctx, px + S / 2, py + 8.5, 5, '#ffd34d');
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(px + S / 2 + Math.cos(a) * 6.4, py + 8.5 + Math.sin(a) * 6.4);
      ctx.lineTo(px + S / 2 + Math.cos(a) * 8.6, py + 8.5 + Math.sin(a) * 8.6);
      ctx.stroke();
    }
    return;
  }
  if (ch === '#') {
    ctx.fillStyle = '#dcb87e'; ctx.fillRect(px, py, S, S);
    ctx.strokeStyle = 'rgba(138,106,53,0.55)'; ctx.lineWidth = 1;
    for (let row = 1; row < 6; row++) {
      ctx.beginPath(); ctx.moveTo(px, py + row * (S / 6)); ctx.lineTo(px + S, py + row * (S / 6)); ctx.stroke();
    }
    // Arched window with turquoise shutters.
    const wx = px + S / 2 - 9, wy = py + 16;
    ctx.fillStyle = '#2b3a67';
    ctx.beginPath();
    ctx.moveTo(wx, wy + 26); ctx.lineTo(wx, wy + 8);
    ctx.arc(wx + 9, wy + 8, 9, Math.PI, 0);
    ctx.lineTo(wx + 18, wy + 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#0e7c86';
    ctx.fillRect(wx - 8, wy + 4, 7, 24); ctx.fillRect(wx + 19, wy + 4, 7, 24);
    ctx.strokeStyle = 'rgba(58,36,21,0.5)'; ctx.lineWidth = 1;
    ctx.strokeRect(wx - 8, wy + 4, 7, 24); ctx.strokeRect(wx + 19, wy + 4, 7, 24);
    circle(ctx, px + S / 2, py + 9, 3.4, '#f2a81d');
    ctx.fillStyle = '#c93b2e'; ctx.fillRect(px, py, S, 5);
    return;
  }
}

// ---- units ----------------------------------------------------------------

function drawWeapon(ctx, kind, x, y, s, trim) {
  ctx.lineCap = 'round';
  if (kind === 'scimitar') {
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.28, x + s * 0.62, y - s * 0.78); ctx.stroke();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 3, y + 4); ctx.lineTo(x + 2, y - 2); ctx.stroke();
  } else if (kind === 'bow') {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 2, y - s * 0.3, s * 0.52, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = '#f7ead2'; ctx.lineWidth = 1.2;
    const bx = x + 2 + Math.cos(Math.PI * 0.62) * s * 0.52;
    ctx.beginPath();
    ctx.moveTo(bx, y - s * 0.3 - Math.sin(Math.PI * 0.62) * s * 0.52);
    ctx.lineTo(bx, y - s * 0.3 + Math.sin(Math.PI * 0.62) * s * 0.52);
    ctx.stroke();
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 4, y - s * 0.3); ctx.lineTo(x + s * 0.55, y - s * 0.3); ctx.stroke();
  } else if (kind === 'flask') {
    circle(ctx, x + 4, y - s * 0.32, s * 0.3, '#ff8c42');
    ctx.strokeStyle = '#7a3b12'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#7a3b12'; ctx.fillRect(x + 1, y - s * 0.72, 6, 6);
    circle(ctx, x + 1, y - s * 0.42, 2.6, 'rgba(255,255,255,0.75)');
  } else if (kind === 'staff') {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.55); ctx.lineTo(x + 3, y - s * 0.95); ctx.stroke();
    circle(ctx, x + 3, y - s * 1.02, s * 0.2, trim);
    ctx.strokeStyle = 'rgba(58,36,21,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
  } else if (kind === 'fans') {
    for (const dir of [-1, 1]) {
      ctx.fillStyle = dir < 0 ? '#17a398' : '#f2b134';
      ctx.beginPath();
      ctx.moveTo(x + dir * s * 0.34, y - s * 0.1);
      ctx.arc(x + dir * s * 0.34, y - s * 0.1, s * 0.44, dir < 0 ? Math.PI * 0.95 : -Math.PI * 0.35, dir < 0 ? Math.PI * 1.75 : Math.PI * 0.45);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(58,36,21,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  } else if (kind === 'shield') {
    ctx.fillStyle = '#9aa5b1';
    rr(ctx, x - 2, y - s * 0.62, s * 0.62, s * 1.05, 5); ctx.fill();
    ctx.strokeStyle = '#4a4e69'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.29, y - s * 0.5); ctx.lineTo(x + s * 0.5, y - s * 0.1); ctx.lineTo(x + s * 0.29, y + s * 0.3); ctx.lineTo(x + s * 0.08, y - s * 0.1);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'dagger') {
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s * 0.42, y - s * 0.42); ctx.stroke();
    ctx.strokeStyle = '#3d3d3d'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x - 3, y + 3); ctx.lineTo(x + 1, y - 1); ctx.stroke();
  } else if (kind === 'club') {
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + s * 0.34, y - s * 0.66); ctx.stroke();
    circle(ctx, x + s * 0.38, y - s * 0.72, s * 0.22, '#8a5a2b');
  } else if (kind === 'sling') {
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.7, x + s * 0.3, y - s * 0.95); ctx.stroke();
    circle(ctx, x + s * 0.3, y - s * 0.98, 3.6, '#6b6b6b');
  }
}

function drawHat(ctx, kind, x, y, r, robe, trim) {
  if (kind === 'turban') {
    ctx.fillStyle = trim;
    ctx.beginPath(); ctx.arc(x, y - r * 0.35, r * 1.12, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - r * 1.12, y - r * 0.42, r * 2.24, r * 0.5);
    ctx.strokeStyle = 'rgba(58,36,21,0.45)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y - r * 0.35, r * 0.8, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    circle(ctx, x, y - r * 0.72, r * 0.3, '#17a398');
    ctx.strokeStyle = '#f7ead2'; ctx.stroke();
  } else if (kind === 'hood') {
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(x - r * 1.15, y + r * 0.9);
    ctx.quadraticCurveTo(x - r * 1.25, y - r * 1.3, x, y - r * 1.35);
    ctx.quadraticCurveTo(x + r * 1.25, y - r * 1.3, x + r * 1.15, y + r * 0.9);
    ctx.quadraticCurveTo(x, y + r * 0.35, x - r * 1.15, y + r * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,21,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  } else if (kind === 'pointy') {
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(x - r * 1.1, y - r * 0.35);
    ctx.quadraticCurveTo(x - r * 0.2, y - r * 1.9, x + r * 0.75, y - r * 2.05);
    ctx.quadraticCurveTo(x + r * 0.5, y - r * 1.2, x + r * 1.1, y - r * 0.35);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,21,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = trim; ctx.fillRect(x - r * 1.1, y - r * 0.5, r * 2.2, r * 0.34);
    circle(ctx, x + r * 0.75, y - r * 2.05, r * 0.24, '#ffd34d');
  } else if (kind === 'veil') {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(x - r * 1.05, y + r * 1.15);
    ctx.quadraticCurveTo(x - r * 1.2, y - r * 1.25, x, y - r * 1.3);
    ctx.quadraticCurveTo(x + r * 1.2, y - r * 1.25, x + r * 1.05, y + r * 1.15);
    ctx.lineTo(x + r * 0.55, y + r * 1.15);
    ctx.quadraticCurveTo(x + r * 0.8, y - r * 0.7, x, y - r * 0.85);
    ctx.quadraticCurveTo(x - r * 0.8, y - r * 0.7, x - r * 0.55, y + r * 1.15);
    ctx.closePath(); ctx.fill();
    circle(ctx, x, y - r * 1.05, r * 0.26, '#f2b134');
  } else if (kind === 'bun') {
    ctx.fillStyle = '#2e1a12';
    ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 1.02, Math.PI, 0); ctx.fill();
    circle(ctx, x + r * 0.55, y - r * 1.25, r * 0.48, '#2e1a12');
    circle(ctx, x + r * 0.55, y - r * 1.25, r * 0.2, '#f2b134');
    ctx.fillStyle = trim; ctx.fillRect(x - r * 1.02, y - r * 0.42, r * 2.04, r * 0.3);
  } else if (kind === 'helm') {
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 1.08, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - r * 1.08, y - r * 0.32, r * 2.16, r * 0.4);
    ctx.strokeStyle = '#4a4e69'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 1.08, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.18, y - r * 1.3); ctx.lineTo(x + r * 0.18, y - r * 1.3);
    ctx.lineTo(x + r * 0.3, y - r * 0.55); ctx.lineTo(x - r * 0.3, y - r * 0.55);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'cap') {
    ctx.fillStyle = trim;
    ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 1.05, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - r * 1.05, y - r * 0.38, r * 2.1, r * 0.36);
    ctx.fillStyle = robe; ctx.fillRect(x + r * 0.4, y - r * 0.42, r * 1.05, r * 0.3);
  } else if (kind === 'crown') {
    ctx.fillStyle = '#f2b134';
    ctx.beginPath();
    ctx.moveTo(x - r * 1.05, y - r * 0.35);
    ctx.lineTo(x - r * 1.05, y - r * 1.25); ctx.lineTo(x - r * 0.5, y - r * 0.75);
    ctx.lineTo(x, y - r * 1.45); ctx.lineTo(x + r * 0.5, y - r * 0.75);
    ctx.lineTo(x + r * 1.05, y - r * 1.25); ctx.lineTo(x + r * 1.05, y - r * 0.35);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8e6b00'; ctx.lineWidth = 1.6; ctx.stroke();
    circle(ctx, x, y - r * 0.62, r * 0.24, '#c93b2e');
    circle(ctx, x - r * 0.62, y - r * 0.58, r * 0.17, '#0e7c86');
    circle(ctx, x + r * 0.62, y - r * 0.58, r * 0.17, '#0e7c86');
  } else if (kind === 'pot') {
    pot(ctx, x, y + r * 0.5, r * 2.1, '#b5651d');
  }
  // 'bald' / 'none': nothing.
}

export function drawUnit(ctx, unit, cx, cy, S, opts = {}) {
  const scale = (unit.scale ?? 1) * (S / 64);
  const done = opts.done;
  // Shadow + team ring.
  ctx.fillStyle = 'rgba(58,36,21,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + S * 0.4, S * 0.34, S * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  const ring = unit.side === 'hero' ? '#0e7c86' : unit.side === 'cart' ? '#f2a81d' : '#c93b2e';
  ctx.strokeStyle = ring; ctx.lineWidth = opts.selected ? 4.4 : 3.2;
  ctx.beginPath(); ctx.ellipse(cx, cy + S * 0.4, S * 0.37, S * 0.13, 0, 0, Math.PI * 2); ctx.stroke();
  if (opts.selected) {
    ctx.strokeStyle = 'rgba(255,209,77,0.95)'; ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.ellipse(cx, cy + S * 0.4, S * 0.45, S * 0.17, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  if (unit.side === 'cart') { drawCart(ctx, cx, cy, S); }
  else {
    const look = unit.look;
    const bodyH = 34 * scale, bodyW = 31 * scale;
    const baseY = cy + S * 0.4;
    const topY = baseY - bodyH;
    // Cape for boss.
    if (unit.boss) {
      ctx.fillStyle = '#7a1f16';
      ctx.beginPath();
      ctx.moveTo(cx - bodyW * 0.62, baseY);
      ctx.lineTo(cx - bodyW * 0.4, topY - 4);
      ctx.lineTo(cx + bodyW * 0.4, topY - 4);
      ctx.lineTo(cx + bodyW * 0.62, baseY);
      ctx.closePath(); ctx.fill();
    }
    // Robe body (big trapezoid filling most of the tile).
    ctx.fillStyle = look.robe;
    ctx.beginPath();
    ctx.moveTo(cx - bodyW * 0.58, baseY);
    ctx.quadraticCurveTo(cx - bodyW * 0.52, topY + bodyH * 0.3, cx - bodyW * 0.34, topY);
    ctx.lineTo(cx + bodyW * 0.34, topY);
    ctx.quadraticCurveTo(cx + bodyW * 0.52, topY + bodyH * 0.3, cx + bodyW * 0.58, baseY);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,21,0.55)'; ctx.lineWidth = 1.8; ctx.stroke();
    // Sunlit centre panel + collar so the robe colour reads at a glance.
    ctx.fillStyle = 'rgba(255,246,224,0.22)';
    ctx.beginPath();
    ctx.moveTo(cx - bodyW * 0.2, baseY);
    ctx.lineTo(cx - bodyW * 0.13, topY + 3 * scale);
    ctx.lineTo(cx + bodyW * 0.13, topY + 3 * scale);
    ctx.lineTo(cx + bodyW * 0.2, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = look.trim;
    ctx.beginPath();
    ctx.moveTo(cx - bodyW * 0.3, topY);
    ctx.lineTo(cx + bodyW * 0.3, topY);
    ctx.lineTo(cx, topY + 10 * scale);
    ctx.closePath(); ctx.fill();
    // Sash + belt + hem trim.
    ctx.strokeStyle = look.trim; ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - bodyW * 0.36, topY + 5 * scale);
    ctx.lineTo(cx + bodyW * 0.4, baseY - 9 * scale);
    ctx.stroke();
    ctx.fillStyle = look.trim;
    ctx.fillRect(cx - bodyW * 0.55, baseY - 5 * scale, bodyW * 1.1, 4.4 * scale);
    circle(ctx, cx, baseY - bodyH * 0.42, 3.4 * scale, '#ffd34d');
    // Arms.
    ctx.strokeStyle = look.robe; ctx.lineWidth = 7.4 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - bodyW * 0.34, topY + 6 * scale); ctx.lineTo(cx - bodyW * 0.62, topY + bodyH * 0.52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + bodyW * 0.34, topY + 6 * scale); ctx.lineTo(cx + bodyW * 0.6, topY + bodyH * 0.46); ctx.stroke();
    circle(ctx, cx - bodyW * 0.62, topY + bodyH * 0.54, 3.6 * scale, look.skin);
    circle(ctx, cx + bodyW * 0.6, topY + bodyH * 0.48, 3.6 * scale, look.skin);
    // Weapon in right hand (fans draw both sides).
    drawWeapon(ctx, look.weapon, cx + bodyW * 0.6, topY + bodyH * 0.48, 17 * scale, look.trim);
    if (look.weapon === 'fans') drawWeapon(ctx, 'fans', cx, topY + bodyH * 0.4, 17 * scale, look.trim);
    // Head.
    const headR = 11.5 * scale;
    const headY = topY - headR * 0.72;
    if (look.hat === 'hood' || look.hat === 'veil') drawHat(ctx, look.hat, cx, headY, headR, look.robe, look.trim);
    circle(ctx, cx, headY, headR, look.skin);
    ctx.strokeStyle = 'rgba(58,36,21,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
    if (look.hat !== 'hood' && look.hat !== 'veil') drawHat(ctx, look.hat, cx, headY, headR, look.robe, look.trim);
    // Eyes + smile / scowl.
    ctx.fillStyle = '#2e1a12';
    circle(ctx, cx - headR * 0.36, headY + headR * 0.08, 1.7 * scale, '#2e1a12');
    circle(ctx, cx + headR * 0.36, headY + headR * 0.08, 1.7 * scale, '#2e1a12');
    ctx.strokeStyle = '#2e1a12'; ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    if (unit.side === 'hero') ctx.arc(cx, headY + headR * 0.34, headR * 0.34, Math.PI * 0.15, Math.PI * 0.85);
    else { ctx.moveTo(cx - headR * 0.3, headY + headR * 0.58); ctx.lineTo(cx + headR * 0.3, headY + headR * 0.44); }
    ctx.stroke();
    if (look.bird) { // falcon on shoulder
      circle(ctx, cx - bodyW * 0.52, topY - 3 * scale, 5.4 * scale, '#8a6a35');
      circle(ctx, cx - bodyW * 0.52 + 4 * scale, topY - 8 * scale, 3.4 * scale, '#f7ead2');
      ctx.fillStyle = '#f2a81d';
      ctx.beginPath();
      ctx.moveTo(cx - bodyW * 0.52 + 7 * scale, topY - 8 * scale);
      ctx.lineTo(cx - bodyW * 0.52 + 11 * scale, topY - 6 * scale);
      ctx.lineTo(cx - bodyW * 0.52 + 7 * scale, topY - 4.6 * scale);
      ctx.closePath(); ctx.fill();
    }
  }

  if (done) {
    ctx.fillStyle = 'rgba(90,90,90,0.38)';
    rr(ctx, cx - S * 0.42, cy - S * 0.46, S * 0.84, S * 0.92, 10); ctx.fill();
  }

  // HP bar.
  const bw = S * 0.78, bx = cx - bw / 2, by = cy - S * 0.5 + (opts.topRow ? 13 : 0);
  ctx.fillStyle = 'rgba(40,24,12,0.85)';
  rr(ctx, bx - 1.5, by - 1.5, bw + 3, 9, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxhp);
  ctx.fillStyle = frac > 0.55 ? '#57c84b' : frac > 0.28 ? '#f2b134' : '#e4572e';
  if (frac > 0) { rr(ctx, bx, by, bw * frac, 6, 3); ctx.fill(); }
  if (unit.shield > 0) {
    ctx.fillStyle = '#57b8e8';
    const sw = Math.min(bw * (1 - frac), bw * unit.shield / unit.maxhp);
    if (sw > 1) { rr(ctx, bx + bw * frac, by, sw, 6, 3); ctx.fill(); }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(S * 0.17)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(40,24,12,0.9)'; ctx.lineWidth = 3;
  const hpText = `${unit.hp}`;
  ctx.strokeText(hpText, cx, by + 3.4);
  ctx.fillText(hpText, cx, by + 3.4);

  // Class badge chip.
  const badgeX = cx - S * 0.4, badgeY = cy + S * 0.34;
  circle(ctx, badgeX, badgeY, S * 0.145, unit.side === 'enemy' ? '#7a1f16' : '#0b4f57');
  ctx.strokeStyle = '#f7ead2'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(S * 0.19)}px system-ui, sans-serif`;
  ctx.fillText(unit.badge, badgeX, badgeY + 0.5);

  // Status pips.
  let pipX = cx + S * 0.28;
  const pipY = cy + S * 0.38;
  if (unit.overwatch) { circle(ctx, pipX, pipY, 6, '#0e7c86'); ctx.fillStyle = '#fff'; ctx.font = '800 8px system-ui'; ctx.fillText('◎', pipX, pipY + 0.5); pipX -= 14; }
  if (unit.poison > 0) { circle(ctx, pipX, pipY, 6, '#4a7c1e'); ctx.fillStyle = '#fff'; ctx.font = '800 8px system-ui'; ctx.fillText('☠', pipX, pipY + 0.5); pipX -= 14; }
  if (unit.shield > 0) { circle(ctx, pipX, pipY, 6, '#2b6ea8'); ctx.fillStyle = '#fff'; ctx.font = '800 8px system-ui'; ctx.fillText('⛨', pipX, pipY + 0.5); }

  // Enemy intent badge: sword + damage (or heal / move / storm).
  if (unit.side === 'enemy' && unit.intent && opts.showIntent !== false) {
    const it = unit.intent;
    let label = null, bg = '#7a1f16';
    if (it.kind === 'attack') label = `${it.dmg}${it.lethal ? '!' : ''}`;
    else if (it.kind === 'heal') { label = `✚${-it.dmg}`; bg = '#2e5e4e'; }
    else if (it.kind === 'sandstorm') { label = 'STORM'; bg = '#8e6b00'; }
    else if (it.kind === 'move') { label = '»'; bg = '#5b4a68'; }
    if (label) {
      ctx.font = `800 ${Math.round(S * 0.2)}px system-ui, sans-serif`;
      const w = ctx.measureText(label).width + (it.kind === 'attack' ? 24 : 10);
      const ix = cx + S * 0.46 - w, iy = cy - S * 0.5 - 15 + (opts.topRow ? 13 : 0);
      ctx.fillStyle = bg;
      rr(ctx, ix, iy, w, 16, 8); ctx.fill();
      ctx.strokeStyle = '#f7ead2'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      if (it.kind === 'attack') {
        // Drawn crossed swords (the ⚔ glyph is missing in some fonts).
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ix + 5, iy + 11.5); ctx.lineTo(ix + 11, iy + 4.5);
        ctx.moveTo(ix + 11, iy + 11.5); ctx.lineTo(ix + 5, iy + 4.5);
        ctx.stroke();
        ctx.fillText(label, ix + w / 2 + 7, iy + 8.5);
      } else {
        ctx.fillText(label, ix + w / 2, iy + 8.5);
      }
    }
  }
}

function drawCart(ctx, cx, cy, S) {
  const baseY = cy + S * 0.4;
  // Mule head at front.
  ctx.fillStyle = '#9a8c7a';
  ctx.beginPath(); ctx.ellipse(cx + S * 0.36, baseY - 16, 10, 7.5, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,21,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#7a6a55';
  ctx.beginPath(); ctx.ellipse(cx + S * 0.3, baseY - 27, 3.4, 7, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + S * 0.4, baseY - 27, 3.4, 7, 0.3, 0, Math.PI * 2); ctx.fill();
  circle(ctx, cx + S * 0.4, baseY - 18, 1.8, '#2e1a12');
  // Bed + saffron sacks + canopy.
  ctx.fillStyle = '#8a5a2b';
  rr(ctx, cx - S * 0.42, baseY - 22, S * 0.72, 15, 3); ctx.fill();
  ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.8; ctx.stroke();
  sack(ctx, cx - S * 0.26, baseY - 20, 21, '#f2a81d');
  sack(ctx, cx - S * 0.02, baseY - 20, 24, '#e4572e');
  sack(ctx, cx + S * 0.2, baseY - 20, 19, '#f2b134');
  canopy(ctx, cx - S * 0.44, baseY - 52, S * 0.78, 17, '#c93b2e', '#f7ead2');
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - S * 0.38, baseY - 20); ctx.lineTo(cx - S * 0.38, baseY - 38);
  ctx.moveTo(cx + S * 0.26, baseY - 20); ctx.lineTo(cx + S * 0.26, baseY - 38);
  ctx.stroke();
  for (const wx of [cx - S * 0.28, cx + S * 0.16]) {
    circle(ctx, wx, baseY - 4, 9, '#6e4525');
    ctx.strokeStyle = '#3a2415'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(wx - Math.cos(a) * 8, baseY - 4 - Math.sin(a) * 8);
      ctx.lineTo(wx + Math.cos(a) * 8, baseY - 4 + Math.sin(a) * 8);
      ctx.stroke();
    }
    circle(ctx, wx, baseY - 4, 2.6, '#f2b134');
  }
}

export function drawRelicIcon(ctx, icon, cx, cy, r, color = '#7a1f16') {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  if (icon === 'sword') {
    ctx.beginPath(); ctx.moveTo(cx - r * 0.6, cy + r * 0.6); ctx.lineTo(cx + r * 0.55, cy - r * 0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.15, cy + r * 0.65); ctx.lineTo(cx - r * 0.65, cy + r * 0.15); ctx.stroke();
    circle(ctx, cx - r * 0.68, cy + r * 0.68, r * 0.16, color);
  } else if (icon === 'sun') {
    circle(ctx, cx, cy, r * 0.42, color);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58);
      ctx.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
      ctx.stroke();
    }
  } else if (icon === 'eye') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.85, cy);
    ctx.quadraticCurveTo(cx, cy - r * 0.85, cx + r * 0.85, cy);
    ctx.quadraticCurveTo(cx, cy + r * 0.85, cx - r * 0.85, cy);
    ctx.stroke();
    circle(ctx, cx, cy, r * 0.3, color);
  } else if (icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.9);
    ctx.quadraticCurveTo(cx + r * 0.75, cy - r * 0.1, cx + r * 0.5, cy + r * 0.55);
    ctx.quadraticCurveTo(cx + r * 0.3, cy + r * 0.9, cx, cy + r * 0.9);
    ctx.quadraticCurveTo(cx - r * 0.3, cy + r * 0.9, cx - r * 0.5, cy + r * 0.55);
    ctx.quadraticCurveTo(cx - r * 0.75, cy - r * 0.1, cx, cy - r * 0.9);
    ctx.fill();
  } else if (icon === 'drop') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.9);
    ctx.quadraticCurveTo(cx + r * 0.7, cy + r * 0.1, cx + r * 0.55, cy + r * 0.5);
    ctx.quadraticCurveTo(cx + r * 0.35, cy + r * 0.9, cx, cy + r * 0.9);
    ctx.quadraticCurveTo(cx - r * 0.35, cy + r * 0.9, cx - r * 0.55, cy + r * 0.5);
    ctx.quadraticCurveTo(cx - r * 0.7, cy + r * 0.1, cx, cy - r * 0.9);
    ctx.fill();
  } else if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.7, cy - r * 0.55);
    ctx.quadraticCurveTo(cx + r * 0.7, cy + r * 0.45, cx, cy + r * 0.9);
    ctx.quadraticCurveTo(cx - r * 0.7, cy + r * 0.45, cx - r * 0.7, cy - r * 0.55);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'boot') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.3, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.3, cy + r * 0.25);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.55);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.85);
    ctx.lineTo(cx - r * 0.35, cy + r * 0.85);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'feather') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.6, cy + r * 0.85);
    ctx.quadraticCurveTo(cx - r * 0.7, cy - r * 0.6, cx + r * 0.75, cy - r * 0.85);
    ctx.quadraticCurveTo(cx + r * 0.7, cy + r * 0.5, cx - r * 0.6, cy + r * 0.85);
    ctx.fill();
    ctx.strokeStyle = '#f7ead2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.6, cy + r * 0.85); ctx.lineTo(cx + r * 0.6, cy - r * 0.7); ctx.stroke();
  } else if (icon === 'book') {
    rr(ctx, cx - r * 0.65, cy - r * 0.8, r * 1.3, r * 1.6, 3); ctx.fill();
    ctx.strokeStyle = '#f7ead2'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.8); ctx.lineTo(cx, cy + r * 0.8); ctx.stroke();
  } else if (icon === 'swirl') {
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.68, Math.PI * 0.2, Math.PI * 1.75); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.68, cy - r * 0.25); ctx.lineTo(cx + r * 0.95, cy + r * 0.15); ctx.lineTo(cx + r * 0.4, cy + r * 0.2);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'bread') {
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.1, r * 0.85, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f7ead2'; ctx.lineWidth = 2.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(cx + i * r * 0.4 - 4, cy - r * 0.25); ctx.lineTo(cx + i * r * 0.4 + 4, cy + r * 0.05); ctx.stroke();
    }
  } else if (icon === 'bell') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.65, cy + r * 0.55);
    ctx.quadraticCurveTo(cx - r * 0.6, cy - r * 0.7, cx, cy - r * 0.8);
    ctx.quadraticCurveTo(cx + r * 0.6, cy - r * 0.7, cx + r * 0.65, cy + r * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - r * 0.8, cy + r * 0.55, r * 1.6, r * 0.22);
    circle(ctx, cx, cy + r * 0.92, r * 0.18, color);
  }
  ctx.restore();
}
