// render.js — 1280x800 layout: saffron title banner, bazaar board (13x11
// tiles of 64px) and a dense command panel (objective, activation rail,
// roster, selected hero + tactic buttons, telegraphed intents, terrain
// legend, log, End Turn). Also title / draft / victory / defeat / help.

import { COLS, ROWS, TERRAIN, LEGEND, MISSIONS, HEROES } from './data.js';
import { drawTile, drawUnit, drawRelicIcon, PAL } from './art.js';
import {
  heroes, enemies, selected, unitById, unitAt, terrainAt, moveRange,
  forecast, abilityTiles, abilityPreview, shoveTargets, heroDone,
  objectiveText, inRange, dist,
} from './world.js';

export const W = 1280, H = 800;
export const BOARD = { x: 14, y: 72, tile: 64 };
export const PANEL = { x: 858, y: 72, w: 408, h: 704 };
export const tileCenter = (gx, gy) => ({
  x: BOARD.x + gx * BOARD.tile + BOARD.tile / 2,
  y: BOARD.y + gy * BOARD.tile + BOARD.tile / 2,
});

const SERIF = 'Georgia, "DejaVu Serif", serif';
const SANS = 'system-ui, "DejaVu Sans", sans-serif';

function txt(ctx, s, x, y, size, color = PAL.ink, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px ${SANS}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function card(ctx, x, y, w, h, fill = '#fff6e0', stroke = '#d9b878') {
  ctx.fillStyle = 'rgba(58,36,21,0.18)';
  rr(ctx, x + 2, y + 3, w, h, 10); ctx.fill();
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.8; ctx.stroke();
}
function wrap(ctx, s, x, y, maxW, size, color, weight = 600, lineH = 15) {
  ctx.font = `${weight} ${size}px ${SANS}`;
  const words = s.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      txt(ctx, line, x, yy, size, color, weight);
      line = word; yy += lineH;
    } else line = test;
  }
  if (line) txt(ctx, line, x, yy, size, color, weight);
  return yy;
}

export function render(ctx, state, time = 0) {
  state.uiButtons = [];
  // Backdrop: warm sand with subtle diamond pattern.
  ctx.fillStyle = '#e8cf9e';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(180,130,60,0.13)';
  for (let y = 0; y < H / 36; y++) for (let x = 0; x < W / 36; x++) {
    if ((x + y) % 2) continue;
    ctx.save();
    ctx.translate(x * 36 + 18, y * 36 + 18);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  drawBanner(ctx, state);
  if (state.phase === 'title' || !state.battle) { drawTitle(ctx, state, time); return; }
  drawBoard(ctx, state, time);
  drawPanel(ctx, state);
  drawForecast(ctx, state);
  drawFloaters(ctx, state);
  if (state.banner && state.banner.t < 1.1) drawPhaseBanner(ctx, state);
  if (state.phase === 'draft') drawDraft(ctx, state);
  if (state.phase === 'victory') drawEndScreen(ctx, state, true);
  if (state.phase === 'defeat') drawEndScreen(ctx, state, false);
  if (state.showHelp) drawHelp(ctx, state);
}

function drawBanner(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#c93b2e');
  grad.addColorStop(0.45, '#e4572e');
  grad.addColorStop(0.75, '#f2a81d');
  grad.addColorStop(1, '#f2b134');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 62);
  ctx.fillStyle = 'rgba(58,36,21,0.35)';
  ctx.fillRect(0, 62, W, 3);
  // Sun emblem.
  const sx = 38, sy = 31;
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 17, sy + Math.sin(a) * 17);
    ctx.lineTo(sx + Math.cos(a) * 23, sy + Math.sin(a) * 23);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd34d'; ctx.fill();
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#7a1f16';
  ctx.beginPath(); ctx.arc(sx - 4.5, sy - 2, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 4.5, sy - 2, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a1f16'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy + 2.5, 6, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();

  ctx.font = `900 37px ${SERIF}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(90,26,16,0.85)'; ctx.lineWidth = 5;
  ctx.strokeText('SAFFRON SIEGE', 74, 27);
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('SAFFRON SIEGE', 74, 27);
  txt(ctx, 'Caravan Guards of the Sunbaked Bazaar', 76, 51, 13.5, '#fff3c4', 700);

  const b = state.battle;
  if (b) {
    const label = `Mission ${state.missionIdx + 1}/8 · ${b.def.name} · Turn ${b.turn}`;
    ctx.font = `800 16px ${SANS}`;
    const w = ctx.measureText(label).width + 28;
    ctx.fillStyle = 'rgba(90,26,16,0.55)';
    rr(ctx, W - w - 118, 12, w, 38, 19); ctx.fill();
    txt(ctx, label, W - w - 104, 32, 16, '#fff6e0', 800);
    // Relic icons.
    state.relics.forEach((r, i) => {
      const cx = 520 + i * 34, cy = 31;
      ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6e0'; ctx.fill();
      ctx.strokeStyle = '#7a1f16'; ctx.lineWidth = 2; ctx.stroke();
      drawRelicIcon(ctx, r.icon, cx, cy, 9, '#7a1f16');
    });
  }
  // Help + mute buttons.
  for (const [id, label, bx] of [['help', '?', W - 104], ['mute', state.muted ? '✕♪' : '♪', W - 58]]) {
    ctx.fillStyle = 'rgba(90,26,16,0.55)';
    rr(ctx, bx, 12, 40, 38, 10); ctx.fill();
    txt(ctx, label, bx + 20, 32, 18, '#fff6e0', 800, 'center');
    state.uiButtons.push({ id, x: bx, y: 12, w: 40, h: 38, enabled: true });
  }
}

function drawBoard(ctx, state, time) {
  const b = state.battle;
  const { x: bx, y: by, tile: S } = BOARD;
  // Board frame.
  ctx.fillStyle = '#7a4a21';
  rr(ctx, bx - 6, by - 6, COLS * S + 12, ROWS * S + 12, 12); ctx.fill();
  ctx.fillStyle = '#5a3418';
  rr(ctx, bx - 3, by - 3, COLS * S + 6, ROWS * S + 6, 9); ctx.fill();

  for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) {
    drawTile(ctx, terrainAt(state, gx, gy), gx, gy, bx + gx * S, by + gy * S, S);
  }

  const sel = selected(state);
  const playerTurn = b.phase === 'player' && state.phase === 'battle';

  // Objective marker pulse on gate tiles (escort/seize).
  if (b.def.objective === 'escort' || b.def.objective === 'seize') {
    const pulse = 0.55 + Math.sin(time * 4) * 0.3;
    for (let gy = 0; gy < ROWS; gy++) for (let gx = 0; gx < COLS; gx++) {
      if (terrainAt(state, gx, gy) !== 'g') continue;
      ctx.strokeStyle = `rgba(255,211,77,${pulse})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(bx + gx * S + 3, by + gy * S + 3, S - 6, S - 6);
    }
  }

  // Threat lines: enemy -> telegraphed target.
  if (playerTurn) {
    ctx.lineWidth = 2.9;
    ctx.setLineDash([7, 6]);
    for (const e of enemies(state)) {
      if (!e.intent || e.intent.kind !== 'attack') continue;
      const t = unitById(state, e.intent.targetId);
      if (!t || !t.alive) continue;
      const a = tileCenter(e.x, e.y), c = tileCenter(t.x, t.y);
      ctx.strokeStyle = e.intent.lethal ? 'rgba(201,59,46,0.92)' : 'rgba(201,59,46,0.55)';
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 14); ctx.lineTo(c.x, c.y - 14); ctx.stroke();
      ctx.fillStyle = 'rgba(201,59,46,0.8)';
      ctx.beginPath(); ctx.arc(c.x, c.y - 14, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.setLineDash([]);
  }

  // Movement / ability / shove overlays for the selected hero.
  if (playerTurn && sel && sel.alive) {
    if (b.mode === 'move' && !sel.moved) {
      const range = moveRange(state, sel);
      for (const t of range.values()) {
        if (t.x === sel.x && t.y === sel.y) continue;
        ctx.fillStyle = 'rgba(38,120,255,0.27)';
        ctx.fillRect(bx + t.x * S + 2, by + t.y * S + 2, S - 4, S - 4);
        ctx.strokeStyle = 'rgba(20,80,200,0.75)'; ctx.lineWidth = 1.6;
        ctx.strokeRect(bx + t.x * S + 2, by + t.y * S + 2, S - 4, S - 4);
      }
      // Path preview to hovered tile.
      if (b.hover) {
        const t = range.get(`${b.hover.x},${b.hover.y}`);
        if (t && t.path.length) {
          ctx.fillStyle = '#ffffff';
          for (const p of t.path) {
            const c = tileCenter(p.x, p.y);
            ctx.beginPath(); ctx.arc(c.x, c.y, 5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#1450c8'; ctx.lineWidth = 1.6; ctx.stroke();
          }
        }
      }
    }
    if (b.mode === 'move' && !sel.acted && sel.side === 'hero') {
      // Red rings on attackable raiders, green on healable allies.
      for (const e of enemies(state)) {
        if (!inRange(state, sel, sel.x, sel.y, e.x, e.y)) continue;
        ctx.strokeStyle = 'rgba(220,40,30,0.95)'; ctx.lineWidth = 3.4;
        ctx.strokeRect(bx + e.x * S + 3, by + e.y * S + 3, S - 6, S - 6);
        ctx.fillStyle = 'rgba(220,40,30,0.16)';
        ctx.fillRect(bx + e.x * S + 3, by + e.y * S + 3, S - 6, S - 6);
      }
      if (sel.heal) {
        for (const h of heroes(state)) {
          if (!h.alive || h.hp >= h.maxhp || dist(sel.x, sel.y, h.x, h.y) > sel.healRng) continue;
          ctx.strokeStyle = 'rgba(46,180,90,0.95)'; ctx.lineWidth = 3.4;
          ctx.strokeRect(bx + h.x * S + 3, by + h.y * S + 3, S - 6, S - 6);
        }
      }
    }
    if (b.mode === 'ability') {
      for (const t of abilityTiles(state, sel)) {
        ctx.fillStyle = 'rgba(150,60,220,0.22)';
        ctx.fillRect(bx + t.x * S + 2, by + t.y * S + 2, S - 4, S - 4);
        ctx.strokeStyle = 'rgba(110,30,180,0.85)'; ctx.lineWidth = 1.8;
        ctx.strokeRect(bx + t.x * S + 2, by + t.y * S + 2, S - 4, S - 4);
      }
      if (b.abilityHover) {
        for (const t of abilityPreview(state, sel, b.abilityHover.x, b.abilityHover.y)) {
          ctx.fillStyle = 'rgba(220,60,200,0.42)';
          ctx.fillRect(bx + t.x * S + 2, by + t.y * S + 2, S - 4, S - 4);
          ctx.strokeStyle = '#ff4dd2'; ctx.lineWidth = 2.4;
          ctx.strokeRect(bx + t.x * S + 2, by + t.y * S + 2, S - 4, S - 4);
        }
      }
    }
    if (b.mode === 'shove') {
      for (const e of shoveTargets(state, sel)) {
        ctx.fillStyle = 'rgba(242,140,40,0.4)';
        ctx.fillRect(bx + e.x * S + 2, by + e.y * S + 2, S - 4, S - 4);
        ctx.strokeStyle = '#d96c00'; ctx.lineWidth = 3;
        ctx.strokeRect(bx + e.x * S + 3, by + e.y * S + 3, S - 6, S - 6);
        const dx = e.x - sel.x, dy = e.y - sel.y;
        const from = tileCenter(e.x, e.y), to = tileCenter(e.x + dx, e.y + dy);
        ctx.strokeStyle = '#d96c00'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
      }
    }
  }

  // Hover / keyboard cursor.
  const cursor = b.cursor ?? b.hover;
  if (cursor && playerTurn) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.strokeRect(bx + cursor.x * S + 2, by + cursor.y * S + 2, S - 4, S - 4);
    ctx.strokeStyle = 'rgba(58,36,21,0.8)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(bx + cursor.x * S + 5, by + cursor.y * S + 5, S - 10, S - 10);
  }

  // Beams under units.
  for (const beam of b.beams) {
    const a = tileCenter(beam.x1, beam.y1), c = tileCenter(beam.x2, beam.y2);
    ctx.strokeStyle = beam.color;
    ctx.globalAlpha = Math.max(0, 1 - beam.t * 1.6);
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 18); ctx.lineTo(c.x, c.y - 18); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Units sorted by row so lower rows overlap naturally.
  const units = b.units.filter((u) => u.alive).sort((a, c) => a.dy - c.dy);
  for (const u of units) {
    const cx = bx + u.dx * S + S / 2;
    const cy = by + u.dy * S + S / 2;
    drawUnit(ctx, u, cx, cy, S, {
      selected: sel && u.id === sel.id,
      done: u.side !== 'enemy' && heroDone(u) && playerTurn,
      topRow: u.y === 0,
    });
  }
}

function drawFloaters(ctx, state) {
  for (const f of state.battle.floaters) {
    const c = tileCenter(f.x, f.y);
    const y = c.y - 34 - f.t * 42;
    ctx.globalAlpha = Math.max(0, 1 - f.t * 0.85);
    ctx.font = `900 19px ${SANS}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(40,24,12,0.92)'; ctx.lineWidth = 4.4;
    ctx.strokeText(f.text, c.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, c.x, y);
    ctx.globalAlpha = 1;
  }
}

function drawPhaseBanner(ctx, state) {
  const t = state.banner.t;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.8 ? (1.1 - t) / 0.3 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(90,26,16,0.82)';
  rr(ctx, W / 2 - 230, 330, 460, 74, 16); ctx.fill();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = `900 40px ${SERIF}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(state.banner.text, W / 2, 368);
  ctx.globalAlpha = 1;
}

function drawForecast(ctx, state) {
  const b = state.battle;
  const sel = selected(state);
  if (!sel || state.phase !== 'battle') return;
  // Ability preview card.
  if (b.mode === 'ability' && sel.ability) {
    const hover = b.abilityHover;
    const tiles = hover ? abilityPreview(state, sel, hover.x, hover.y) : [];
    const targets = enemies(state).filter((e) => tiles.some((t) => t.x === e.x && t.y === e.y));
    const dmg = { cleave: 7, whirl: 5, bomb: 6, volley: 8 }[sel.ability.kind];
    const lines = [sel.ability.desc];
    if (dmg) lines.push(hover ? `Hits ${targets.length} raiders for ${dmg + state.mods.dmg} · always lands` : 'Pick a purple tile');
    else lines.push('Click the hero / press Q again to use');
    forecastCard(ctx, sel, null, `✦ ${sel.ability.name}`, lines, '#7b2d8b');
    return;
  }
  if (!b.forecastFor) return;
  const def = unitById(state, b.forecastFor);
  if (!def || !def.alive) return;
  if (def.side === 'hero' && sel.heal) {
    forecastCard(ctx, sel, def, `✚ Mend ${def.name}`,
      [`Heal ${sel.heal} HP (now ${def.hp}/${def.maxhp})`, 'Click to mend'], '#2e8a4e');
    return;
  }
  if (def.side !== 'enemy' || sel.acted) return;
  if (!inRange(state, sel, sel.x, sel.y, def.x, def.y)) return;
  const fc = forecast(state, sel, def);
  const lines = [
    `Hit ${fc.hit}%   Damage ${fc.dmg}${fc.lethal ? '  ★ LETHAL' : ''}`,
    `Crit ${fc.crit}% for ${fc.critDmg}`,
    ...fc.mods,
    fc.counter ? `Counter: ${fc.counter.dmg} dmg at ${fc.counter.hit}%${fc.counter.lethal ? ' — kills you!' : ''}` : 'No counterattack',
  ];
  forecastCard(ctx, sel, def, `${sel.name} vs ${def.name} (${def.hp} HP)`, lines, fc.lethal ? '#c93b2e' : '#7a4a21');
}

function forecastCard(ctx, att, def, title, lines, accent) {
  const w = 252;
  const h = 34 + lines.length * 19 + 8;
  const anchor = def ?? att;
  const c = tileCenter(anchor.x, anchor.y);
  let x = c.x + 64, y = c.y - h / 2;
  if (x + w > BOARD.x + COLS * BOARD.tile - 4) x = c.x - w - 64;
  y = Math.max(BOARD.y + 4, Math.min(y, BOARD.y + ROWS * BOARD.tile - h - 4));
  ctx.fillStyle = 'rgba(58,36,21,0.3)';
  rr(ctx, x + 3, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = '#fff6e0';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = accent;
  rr(ctx, x, y, w, 30, 12); ctx.fill();
  ctx.fillRect(x, y + 18, w, 12);
  txt(ctx, title, x + 12, y + 16, 15, '#ffffff', 800);
  lines.forEach((line, i) => {
    const isLethal = line.includes('LETHAL');
    txt(ctx, line, x + 12, y + 46 + i * 19, 13.5, isLethal ? '#c93b2e' : PAL.ink, isLethal ? 900 : 650);
  });
}

const LEGEND_SHORT = {
  a: 'Awning shade · −25 hit vs you',
  r: 'Rooftop · +15 hit, +1 range',
  f: 'Fountain · heals 4, −15 hit',
  p: 'Clay pots · explode for 6',
  s: 'Stall · beside it −15 hit',
  c: 'Carpet · +10 crit',
  d: 'Sand drift · slow, −10 hit',
  g: 'Sun Gate · −2 damage taken',
};

function drawPanel(ctx, state) {
  const b = state.battle;
  const { x: px, y: py, w: pw } = PANEL;
  card(ctx, px, py, pw, PANEL.h, '#fff3da', '#b98a4a');
  const ix = px + 14, iw = pw - 28;
  let y = py + 12;

  // Objective.
  ctx.fillStyle = '#0b4f57';
  rr(ctx, ix, y, iw, 50, 10); ctx.fill();
  txt(ctx, `⚑ ${objectiveText(state)}`, ix + 12, y + 16, 15.5, '#fff6e0', 800);
  txt(ctx, b.def.brief, ix + 12, y + 36, 11.5, '#bfe8e2', 600);
  y += 58;

  // Activation rail.
  txt(ctx, 'ACTIVATION — caravan first, raiders by speed', ix, y + 7, 11, '#8a6a35', 800);
  y += 16;
  const rail = [
    ...b.units.filter((u) => u.alive && u.side !== 'enemy'),
    ...enemies(state).sort((a, c) => c.spd - a.spd),
  ];
  rail.forEach((u, i) => {
    const cx = ix + 13 + i * 26.5, cy = y + 13;
    const done = u.side !== 'enemy' && heroDone(u);
    ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = done ? '#c9b896' : u.side === 'hero' ? '#0e7c86' : u.side === 'cart' ? '#f2a81d' : '#c93b2e';
    ctx.fill();
    ctx.strokeStyle = b.selectedId === u.id ? '#ffd34d' : '#fff6e0';
    ctx.lineWidth = b.selectedId === u.id ? 3.4 : 1.8;
    ctx.stroke();
    txt(ctx, u.badge, cx, cy + 0.5, 12, '#ffffff', 800, 'center');
  });
  y += 34;

  // Roster.
  txt(ctx, 'CARAVAN GUARDS — click to select', ix, y + 7, 11, '#8a6a35', 800);
  y += 16;
  for (const h of heroes(state)) {
    const isSel = b.selectedId === h.id;
    ctx.fillStyle = isSel ? '#ffe9b8' : 'rgba(255,255,255,0.55)';
    rr(ctx, ix, y, iw, 25, 7); ctx.fill();
    if (isSel) { ctx.strokeStyle = '#f2a81d'; ctx.lineWidth = 2.2; ctx.stroke(); }
    ctx.globalAlpha = h.alive ? 1 : 0.45;
    ctx.beginPath(); ctx.arc(ix + 14, y + 13, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#0b4f57'; ctx.fill();
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 1.8; ctx.stroke();
    txt(ctx, h.badge, ix + 14, y + 13.5, 11.5, '#ffffff', 800, 'center');
    txt(ctx, `${h.name} · ${h.cls}`, ix + 30, y + 9, 12.5, PAL.ink, 750);
    // HP bar.
    const bw = 148;
    ctx.fillStyle = 'rgba(58,36,21,0.25)';
    rr(ctx, ix + 30, y + 17, bw, 6, 3); ctx.fill();
    const frac = Math.max(0, h.hp / h.maxhp);
    ctx.fillStyle = frac > 0.55 ? '#57c84b' : frac > 0.28 ? '#f2b134' : '#e4572e';
    if (frac > 0) { rr(ctx, ix + 30, y + 17, bw * frac, 6, 3); ctx.fill(); }
    txt(ctx, h.alive ? `${h.hp}/${h.maxhp}` : 'FALLEN', ix + 184, y + 20, 11, '#6e4525', 700);
    const rng = h.rng[0] === h.rng[1] ? `${h.rng[0]}` : `${h.rng[0]}-${h.rng[1]}`;
    txt(ctx, `MOV ${h.mov}  RNG ${rng}  DMG ${h.dmg}`, ix + iw - 6, y + 9, 11.5, '#6e4525', 700, 'right');
    const cdText = !h.alive ? '' : heroDone(h) ? '✓ done' : h.cd > 0 ? `✦ cd ${h.cd}` : '✦ ready';
    txt(ctx, cdText, ix + iw - 6, y + 20, 11, heroDone(h) ? '#8a9a5b' : '#7b2d8b', 800, 'right');
    ctx.globalAlpha = 1;
    state.uiButtons.push({ id: `hero:${h.id}`, x: ix, y, w: iw, h: 25, enabled: h.alive });
    y += 27.5;
  }
  y += 2;

  // Selected hero + tactic buttons.
  const sel = selected(state);
  card(ctx, ix, y, iw, 94, '#ffffff', '#d9b878');
  if (sel) {
    const rng = sel.rng[0] === sel.rng[1] ? `${sel.rng[0]}` : `${sel.rng[0]}-${sel.rng[1]}`;
    txt(ctx, sel.side === 'cart' ? '§ Saffron Cart — escort it east!' : `${sel.name} — ${sel.cls}`,
      ix + 12, y + 15, 15, PAL.ink, 800);
    txt(ctx, sel.side === 'cart'
      ? `HP ${sel.hp}/${sel.maxhp} · MOV ${sel.mov} · click a blue tile to roll`
      : `HP ${sel.hp}/${sel.maxhp}${sel.shield ? ` +${sel.shield}sh` : ''} · MOV ${sel.mov} · RNG ${rng} · DMG ${sel.dmg} · HIT ${sel.hit} · CRIT ${sel.crit}`,
      ix + 12, y + 34, 12, '#6e4525', 650);
    if (sel.ability) {
      txt(ctx, `✦ ${sel.ability.name}${sel.cd > 0 ? ` (cd ${sel.cd})` : ''}: ${sel.ability.desc}`,
        ix + 12, y + 52, 12, '#7b2d8b', 700);
    } else if (sel.side === 'cart') {
      txt(ctx, 'Raiders will target the cart — screen it with heroes.', ix + 12, y + 52, 12, '#7a1f16', 700);
    }
    const buttons = sel.side === 'cart'
      ? [{ id: 'wait', label: 'Wait', enabled: !sel.moved }]
      : [
        { id: 'ability', label: `✦ Ability [Q]`, enabled: !sel.acted && sel.cd <= 0, active: b.mode === 'ability' },
        { id: 'shove', label: '⇥ Shove [E]', enabled: !sel.acted && shoveTargets(state, sel).length > 0, active: b.mode === 'shove' },
        { id: 'overwatch', label: '◎ Watch [R]', enabled: !sel.acted },
        { id: 'wait', label: 'Wait', enabled: !heroDone(sel) },
      ];
    const bw2 = (iw - 24 - (buttons.length - 1) * 8) / buttons.length;
    buttons.forEach((btn, i) => {
      const bx2 = ix + 12 + i * (bw2 + 8), by2 = y + 62;
      ctx.fillStyle = btn.active ? '#7b2d8b' : btn.enabled ? '#0e7c86' : '#d8c9a8';
      rr(ctx, bx2, by2, bw2, 28, 8); ctx.fill();
      txt(ctx, btn.label, bx2 + bw2 / 2, by2 + 15, 12, btn.enabled || btn.active ? '#ffffff' : '#8a7a5a', 800, 'center');
      state.uiButtons.push({ id: btn.id, x: bx2, y: by2, w: bw2, h: 28, enabled: btn.enabled });
    });
  } else {
    txt(ctx, b.phase === 'player' ? 'All guards have acted — end the turn.' : 'Raiders are moving…',
      ix + 12, y + 24, 14, PAL.ink, 750);
    txt(ctx, 'Every raider intent below is exact and updates as you act.', ix + 12, y + 46, 12, '#6e4525', 600);
  }
  y += 102;

  // Telegraphed intents.
  txt(ctx, 'RAIDER INTENTS — exact, live-updating', ix, y + 7, 11, '#8a6a35', 800);
  y += 17;
  const foes = enemies(state).sort((a, c) => c.spd - a.spd);
  const shown = foes.slice(0, 4);
  for (const e of shown) {
    const it = e.intent;
    ctx.beginPath(); ctx.arc(ix + 8, y + 7, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = e.look.robe; ctx.fill();
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 1.4; ctx.stroke();
    txt(ctx, e.badge, ix + 8, y + 7.5, 9.5, '#ffffff', 800, 'center');
    const color = !it ? '#6e4525' : it.kind === 'attack' ? (it.lethal ? '#c93b2e' : '#7a1f16')
      : it.kind === 'heal' ? '#2e5e4e' : it.kind === 'sandstorm' ? '#8e6b00' : '#6e6255';
    txt(ctx, `${e.name} ${it ? it.label : ''}`, ix + 22, y + 8, 12.5, color, it?.lethal ? 900 : 700);
    txt(ctx, `${e.hp} HP`, ix + iw - 4, y + 8, 11, '#8a6a35', 650, 'right');
    y += 17;
  }
  if (foes.length > shown.length) {
    txt(ctx, `+ ${foes.length - shown.length} more raiders on the board (badges show damage)`, ix + 22, y + 7, 11.5, '#6e6255', 650);
    y += 17;
  }
  if (!foes.length) { txt(ctx, 'No raiders left standing.', ix + 22, y + 7, 12, '#2e5e4e', 700); y += 17; }
  y += 4;

  // Terrain legend (2 columns, mini tiles).
  txt(ctx, 'BAZAAR TERRAIN', ix, y + 7, 11, '#8a6a35', 800);
  y += 16;
  LEGEND.forEach((ch, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const lx = ix + col * (iw / 2), ly = y + row * 20;
    ctx.save();
    ctx.beginPath(); ctx.rect(lx, ly, 19, 19); ctx.clip();
    drawTile(ctx, ch, i * 3 + 1, i + 2, lx - 8, ly - 8, 36);
    ctx.restore();
    ctx.strokeStyle = 'rgba(138,106,53,0.7)'; ctx.lineWidth = 1;
    ctx.strokeRect(lx + 0.5, ly + 0.5, 18, 18);
    txt(ctx, LEGEND_SHORT[ch], lx + 24, ly + 10, 10.8, PAL.ink, 650);
  });
  y += 4 * 20 + 6;

  // Log (latest 2).
  for (const line of state.log.slice(0, 2)) {
    txt(ctx, `• ${line}`, ix, y + 7, 11.5, '#6e4525', 600);
    y += 16;
  }
  y += 2;

  // End turn.
  const canEnd = b.phase === 'player' && state.phase === 'battle';
  const allDone = heroes(state).every((h) => !h.alive || heroDone(h));
  ctx.fillStyle = canEnd ? (allDone ? '#c93b2e' : '#e4572e') : '#d8c9a8';
  rr(ctx, ix, py + PANEL.h - 52, iw, 40, 11); ctx.fill();
  ctx.strokeStyle = '#7a1f16'; ctx.lineWidth = 2; ctx.stroke();
  txt(ctx, canEnd ? `END TURN ${b.turn}  [Space]` : 'RAIDER PHASE…',
    px + pw / 2, py + PANEL.h - 31, 17, '#ffffff', 900, 'center');
  state.uiButtons.push({ id: 'end', x: ix, y: py + PANEL.h - 52, w: iw, h: 40, enabled: canEnd });
}

function drawTitle(ctx, state, time) {
  // Mini bazaar strip behind the title card.
  const demo = ['s', 'a', 'f', 'c', 'p', 'r', 'g', 'd', 'a', 's', 'c', 'f', 'a'];
  demo.forEach((ch, i) => drawTile(ctx, ch, i, 3, 14 + i * 96, 640, 96));
  card(ctx, 240, 110, 800, 500, '#fff6e0', '#b98a4a');
  ctx.font = `900 64px ${SERIF}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(122,31,22,0.9)'; ctx.lineWidth = 7;
  ctx.strokeText('SAFFRON SIEGE', W / 2, 185);
  ctx.fillStyle = '#e4572e';
  ctx.fillText('SAFFRON SIEGE', W / 2, 185);
  txt(ctx, 'Caravan Guards of the Sunbaked Bazaar', W / 2, 232, 21, '#0b4f57', 800, 'center');
  const features = [
    '8 bazaar battles — rout, hold the fountain, escort the cart, seize the gate',
    '6 caravan classes, 8 tactics (6 abilities + Shove + Overwatch), 10 raider kinds',
    'Every raider intent telegraphed exactly — plan the whole turn, then commit',
    '8 terrains that fight back: awnings, rooftops, exploding clay pots, fountains',
  ];
  features.forEach((f, i) => txt(ctx, `✦ ${f}`, W / 2, 282 + i * 30, 16.5, PAL.ink, 650, 'center'));
  // Hero parade.
  HEROES.forEach((h, i) => {
    const fake = { side: 'hero', badge: h.badge, look: h.look, hp: h.hp, maxhp: h.hp, shield: 0, overwatch: false, poison: 0, intent: null };
    drawUnit(ctx, fake, 400 + i * 96, 478, 92, {});
    txt(ctx, h.name, 400 + i * 96, 540, 14, PAL.ink, 800, 'center');
    txt(ctx, h.cls.replace('Caravan ', '').replace('Fountain ', ''), 400 + i * 96, 558, 11, '#6e4525', 650, 'center');
  });
  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  txt(ctx, 'Click or press Enter to defend the bazaar', W / 2, 592, 18, '#c93b2e', 900, 'center');
  ctx.globalAlpha = 1;
  state.uiButtons.push({ id: 'start', x: 240, y: 110, w: 800, h: 500, enabled: true });
}

function drawDraft(ctx, state) {
  ctx.fillStyle = 'rgba(43,26,14,0.62)';
  ctx.fillRect(0, 62, W, H - 62);
  card(ctx, 190, 130, 900, 520, '#fff6e0', '#b98a4a');
  ctx.font = `900 40px ${SERIF}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c93b2e';
  ctx.fillText(`Mission ${state.missionIdx + 1} won!`, W / 2, 185);
  txt(ctx, `The bazaar thanks you. Choose a relic before Mission ${state.missionIdx + 2}: ${MISSIONS[state.missionIdx + 1].name}`,
    W / 2, 228, 16, PAL.ink, 700, 'center');
  state.draftChoices.forEach((relic, i) => {
    const x = 250 + i * 280, y = 262, w = 250, h = 250;
    const hover = state.hoverButton === `relic:${i}`;
    card(ctx, x, y, w, h, hover ? '#ffe9b8' : '#ffffff', hover ? '#f2a81d' : '#d9b878');
    ctx.beginPath(); ctx.arc(x + w / 2, y + 72, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#f2a81d'; ctx.fill();
    ctx.strokeStyle = '#7a1f16'; ctx.lineWidth = 3; ctx.stroke();
    drawRelicIcon(ctx, relic.icon, x + w / 2, y + 72, 26, '#7a1f16');
    txt(ctx, relic.name, x + w / 2, y + 148, 19, PAL.ink, 850, 'center');
    wrap(ctx, relic.desc, x + w / 2 - 100, y + 182, 200, 15, '#6e4525', 650, 20);
    // wrap() left-aligns; recentre by measuring is overkill — acceptable.
    txt(ctx, `Press ${i + 1}`, x + w / 2, y + h - 22, 13, '#8a6a35', 800, 'center');
    state.uiButtons.push({ id: `relic:${i}`, x, y, w, h, enabled: true });
  });
  const hpLine = heroes(state).map((h) => `${h.name} ${h.alive ? `${h.hp}/${h.maxhp}` : 'fallen'}`).join('  ·  ');
  txt(ctx, `Caravan: ${hpLine}  (+40% heal next mission)`, W / 2, 562, 14, '#6e4525', 700, 'center');
  if (state.relics.length) {
    txt(ctx, `Relics held: ${state.relics.map((r) => r.name).join(', ')}`, W / 2, 590, 13.5, '#7b2d8b', 700, 'center');
  }
}

function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(11,79,87,0.55)' : 'rgba(90,26,16,0.6)';
  ctx.fillRect(0, 62, W, H - 62);
  card(ctx, 290, 170, 700, 440, '#fff6e0', '#b98a4a');
  ctx.font = `900 52px ${SERIF}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = won ? '#0b4f57' : '#c93b2e';
  ctx.fillText(won ? 'THE BAZAAR IS FREE!' : 'THE CARAVAN FALLS', W / 2, 245);
  txt(ctx, won
    ? 'The Gilded Vizier is beaten and the saffron road is open again.'
    : (state.defeatReason ?? 'The raiders take the bazaar.'),
    W / 2, 300, 17, PAL.ink, 700, 'center');
  const s = state.stats;
  const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 100;
  txt(ctx, `Missions cleared: ${won ? 8 : state.missionIdx}/8   ·   Raiders down: ${s.kills}   ·   Turns: ${s.turns}   ·   Accuracy: ${acc}%`,
    W / 2, 352, 16, '#6e4525', 750, 'center');
  if (state.relics.length) {
    txt(ctx, `Relics: ${state.relics.map((r) => r.name).join(' · ')}`, W / 2, 390, 14, '#7b2d8b', 700, 'center');
  }
  heroes(state).forEach((h, i) => {
    drawUnit(ctx, h, 400 + i * 96, 478, 84, { showIntent: false });
    txt(ctx, h.name, 400 + i * 96, 532, 13, PAL.ink, 800, 'center');
  });
  txt(ctx, won ? 'Click or press Enter to play again' : 'Click or press Enter to retry the mission',
    W / 2, 575, 17, '#c93b2e', 900, 'center');
  state.uiButtons.push({ id: won ? 'restart' : 'retry', x: 290, y: 170, w: 700, h: 440, enabled: true });
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(43,26,14,0.66)';
  ctx.fillRect(0, 62, W, H - 62);
  card(ctx, 240, 105, 800, 560, '#fff6e0', '#b98a4a');
  txt(ctx, 'HOW TO DEFEND THE BAZAAR', W / 2, 148, 26, '#c93b2e', 900, 'center');
  const lines = [
    ['Select a guard', 'Click them (or Tab). Blue tiles = move, red rings = attack, green = mend.'],
    ['Forecasts', 'Hover a raider: hit %, damage, crit, every modifier, counter, LETHAL. Click to strike.'],
    ['Intents', 'Badges + dashed lines + panel list show exactly what each raider will do. They update live.'],
    ['Tactics', 'Q ability · E shove (into pots!) · R overwatch · Wait. Move and act in any order.'],
    ['Flank & cover', 'Ally beside your target: +10 hit, +2 dmg. Awnings/stalls/fountains blunt enemy fire.'],
    ['Terrain', 'Rooftops extend range, carpets crit, sand slows, gates armor, pots explode for 6.'],
    ['Campaign', '8 missions, relic draft after each win, wounds carry (40% heal). Fallen return at half.'],
    ['Keys', 'Arrows/WASD cursor · Enter confirm · Space end turn · M mute · H help · Esc cancel.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 198 + i * 52;
    txt(ctx, head, 300, y, 16, '#0b4f57', 850);
    wrap(ctx, body, 470, y, 520, 14.5, PAL.ink, 600, 19);
  });
  txt(ctx, 'Click anywhere or press H to close', W / 2, 632, 15, '#c93b2e', 850, 'center');
  state.uiButtons.push({ id: 'help-close', x: 240, y: 105, w: 800, h: 560, enabled: true });
}
