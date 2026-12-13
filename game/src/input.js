// input.js — mouse + keyboard. Click a guard, click blue to move, hover a
// raider for the forecast and click to strike. Q ability, E shove,
// R overwatch, Tab next guard, Space end turn, arrows/WASD cursor.

import { COLS, ROWS } from './data.js';
import { BOARD, W, H } from './render.js';
import {
  selected, unitAt, unitById, heroes, heroDone, doMove, doAttack, doHeal,
  doAbility, doShove, doOverwatch, doWait, endPlayerPhase, applyRelic,
  retryMission, startMission, INSTANT_ABILITIES, inRange, dist,
} from './world.js';
import { sfx, setMuted } from './audio.js';

export function attachInput(canvas, state, restart) {
  const toGame = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * W,
      y: ((ev.clientY - rect.top) / rect.height) * H,
    };
  };
  const tileAt = (p) => {
    const gx = Math.floor((p.x - BOARD.x) / BOARD.tile);
    const gy = Math.floor((p.y - BOARD.y) / BOARD.tile);
    return gx >= 0 && gy >= 0 && gx < COLS && gy < ROWS ? { x: gx, y: gy } : null;
  };
  const buttonAt = (p) => (state.uiButtons ?? []).slice().reverse()
    .find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);

  function pressButton(id) {
    const b = state.battle;
    if (id === 'mute') { state.muted = !state.muted; setMuted(state.muted); return true; }
    if (id === 'help' || id === 'help-close') { state.showHelp = !state.showHelp; return true; }
    if (state.showHelp) { state.showHelp = false; return true; }
    if (id === 'start') { startMission(state, 0); sfx.turn(); return true; }
    if (id === 'restart') { restart(); startMission(state, 0); sfx.turn(); return true; }
    if (id === 'retry') { retryMission(state); sfx.turn(); return true; }
    if (id.startsWith('relic:')) {
      const relic = state.draftChoices[Number(id.slice(6))];
      if (relic) { applyRelic(state, relic); sfx.win(); }
      return true;
    }
    if (!b || state.phase !== 'battle' || b.phase !== 'player') return true;
    if (id.startsWith('hero:')) {
      const u = unitById(state, Number(id.slice(5)));
      if (u && u.alive) { b.selectedId = u.id; b.mode = 'move'; b.forecastFor = null; sfx.select(); }
      return true;
    }
    const sel = selected(state);
    if (id === 'end') { endPlayerPhase(state); sfx.turn(); return true; }
    if (!sel) return true;
    if (id === 'ability') return useAbilityButton();
    if (id === 'shove') { b.mode = b.mode === 'shove' ? 'move' : 'shove'; sfx.select(); return true; }
    if (id === 'overwatch') { if (doOverwatch(state, sel)) sfx.select(); return true; }
    if (id === 'wait') { doWait(state, sel); sfx.select(); return true; }
    return true;
  }

  function useAbilityButton() {
    const b = state.battle;
    const sel = selected(state);
    if (!sel || !sel.ability || sel.acted || sel.cd > 0) return true;
    if (INSTANT_ABILITIES.has(sel.ability.kind)) {
      if (doAbility(state, sel, sel.x, sel.y)) sfx.ability();
    } else {
      b.mode = b.mode === 'ability' ? 'move' : 'ability';
      b.abilityHover = null;
      sfx.select();
    }
    return true;
  }

  function clickTile(tile) {
    const b = state.battle;
    if (!b || state.phase !== 'battle' || b.phase !== 'player') return;
    const sel = selected(state);
    const clicked = unitAt(state, tile.x, tile.y);
    if (b.mode === 'ability' && sel) {
      if (doAbility(state, sel, tile.x, tile.y)) { sfx.ability(); return; }
      b.mode = 'move';
      return;
    }
    if (b.mode === 'shove' && sel && clicked && clicked.side === 'enemy') {
      if (doShove(state, sel, clicked)) { sfx.hit(); return; }
    }
    if (clicked && clicked.side !== 'enemy') {
      // Cleric mending an ally takes priority over selecting them.
      if (sel && sel.heal && clicked.side === 'hero' && clicked.hp < clicked.maxhp
        && dist(sel.x, sel.y, clicked.x, clicked.y) <= sel.healRng && !sel.acted && clicked !== sel) {
        if (doHeal(state, sel, clicked)) { sfx.heal(); return; }
      }
      b.selectedId = clicked.id;
      b.mode = 'move';
      b.forecastFor = null;
      sfx.select();
      return;
    }
    if (!sel) return;
    if (clicked && clicked.side === 'enemy' && !sel.acted && sel.side === 'hero'
      && inRange(state, sel, sel.x, sel.y, clicked.x, clicked.y)) {
      const before = clicked.hp;
      doAttack(state, sel, clicked);
      if (!clicked.alive || clicked.hp < before) sfx.hit(); else sfx.miss();
      return;
    }
    if (!sel.moved && doMove(state, sel, tile.x, tile.y)) { sfx.move(); return; }
  }

  canvas.addEventListener('pointermove', (ev) => {
    const p = toGame(ev);
    const btn = buttonAt(p);
    state.hoverButton = btn ? btn.id : null;
    const b = state.battle;
    if (!b) return;
    const tile = tileAt(p);
    b.hover = tile;
    b.cursor = null;
    if (!tile) { b.forecastFor = null; b.abilityHover = null; return; }
    if (b.mode === 'ability') b.abilityHover = tile;
    const sel = selected(state);
    const hovered = unitAt(state, tile.x, tile.y);
    if (sel && hovered && hovered.side === 'enemy' && !sel.acted
      && inRange(state, sel, sel.x, sel.y, hovered.x, hovered.y)) {
      b.forecastFor = hovered.id;
    } else if (sel && sel.heal && hovered && hovered.side === 'hero' && hovered.hp < hovered.maxhp
      && dist(sel.x, sel.y, hovered.x, hovered.y) <= sel.healRng) {
      b.forecastFor = hovered.id;
    } else {
      b.forecastFor = null;
    }
  });

  canvas.addEventListener('pointerdown', (ev) => {
    const p = toGame(ev);
    const btn = buttonAt(p);
    if (btn && btn.enabled) { pressButton(btn.id); return; }
    if (state.showHelp) { state.showHelp = false; return; }
    if (state.phase === 'title') { startMission(state, 0); sfx.turn(); return; }
    const tile = tileAt(p);
    if (tile) clickTile(tile);
  });

  addEventListener('keydown', (ev) => {
    const b = state.battle;
    const k = ev.key.toLowerCase();
    if (k === 'm') { pressButton('mute'); return; }
    if (k === 'h') { state.showHelp = !state.showHelp; return; }
    if (state.phase === 'title' && (k === 'enter' || k === ' ')) { startMission(state, 0); sfx.turn(); return; }
    if (state.phase === 'draft' && ['1', '2', '3'].includes(k)) { pressButton(`relic:${Number(k) - 1}`); return; }
    if (state.phase === 'victory' && k === 'enter') { pressButton('restart'); return; }
    if (state.phase === 'defeat' && k === 'enter') { pressButton('retry'); return; }
    if (!b || state.phase !== 'battle') return;
    if (k === 'escape') { b.mode = 'move'; b.forecastFor = null; return; }
    if (b.phase !== 'player') return;
    if (k === ' ' || k === 'enter' && !b.cursor) {
      if (k === ' ') { ev.preventDefault(); endPlayerPhase(state); sfx.turn(); return; }
    }
    if (k === 'tab') {
      ev.preventDefault();
      const ready = b.units.filter((u) => u.alive && u.side !== 'enemy' && !heroDone(u));
      if (ready.length) {
        const idx = ready.findIndex((u) => u.id === b.selectedId);
        const next = ready[(idx + 1) % ready.length];
        b.selectedId = next.id; b.mode = 'move'; b.forecastFor = null;
        sfx.select();
      }
      return;
    }
    if (k === 'q') { useAbilityButton(); return; }
    if (k === 'e') { pressButton('shove'); return; }
    if (k === 'r') { pressButton('overwatch'); return; }
    const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    if (dirs[k]) {
      ev.preventDefault();
      const sel = selected(state);
      const cur = b.cursor ?? (sel ? { x: sel.x, y: sel.y } : { x: 0, y: 0 });
      b.cursor = {
        x: Math.max(0, Math.min(COLS - 1, cur.x + dirs[k][0])),
        y: Math.max(0, Math.min(ROWS - 1, cur.y + dirs[k][1])),
      };
      b.hover = b.cursor;
      if (b.mode === 'ability') b.abilityHover = b.cursor;
      const hovered = unitAt(state, b.cursor.x, b.cursor.y);
      b.forecastFor = sel && hovered && hovered.side === 'enemy' && !sel.acted
        && inRange(state, sel, sel.x, sel.y, hovered.x, hovered.y) ? hovered.id : null;
      return;
    }
    if (k === 'enter' && b.cursor) clickTile(b.cursor);
  });
}
