// shots.js — deterministic screenshot staging through the real rules:
// missions start normally, then units are walked into the exact mid-fight
// moment each shot must show (forecast up, intents telegraphed, draft open).

import { startMission, refreshIntents } from './world.js';
import { RELICS } from './data.js';

function place(state, key, x, y, hp, nth = 0) {
  const u = state.battle.units.filter((v) => v.key === key)[nth];
  if (!u) return null;
  u.x = x; u.y = y; u.dx = x; u.dy = y;
  if (hp != null) u.hp = hp;
  return u;
}

function cover(state) {
  state.relics = [RELICS[0]];
  const b = startMission(state, 0);
  b.turn = 3;
  state.stats = { kills: 2, turns: 2, shots: 9, hits: 7 };
  const captain = place(state, 'captain', 5, 4, 24);
  place(state, 'archer', 3, 4, 19);
  place(state, 'alchemist', 4, 6, 16);
  place(state, 'cleric', 2, 5, 22);
  const dancer = place(state, 'dancer', 7, 6, 14);
  const warden = place(state, 'warden', 4, 4, 31);
  warden.shield = 5;
  dancer.moved = true; dancer.acted = true;
  const brute = place(state, 'brute', 6, 4, 19);
  place(state, 'cutpurse', 7, 3, 9, 0);
  place(state, 'cutpurse', 8, 6, 16, 1);
  place(state, 'slinger', 9, 2, 14, 0);
  place(state, 'slinger', 10, 7, 8, 1);
  place(state, 'hexer', 11, 5, 15);
  b.selectedId = captain.id;
  b.mode = 'move';
  b.forecastFor = brute.id;
  b.hover = { x: 6, y: 4 };
  b.beams.push({ x1: 4, y1: 6, x2: 7, y2: 3, color: '#e0aaff', t: 0.1 });
  b.floaters.push({ x: 7, y: 3, text: '-7', color: '#ffffff', t: 0.3 });
  b.floaters.push({ x: 10, y: 7, text: 'MISS — awning cover', color: '#cfe8ff', t: 0.45 });
  state.log = ['Noor firebombs Cutpurse for 7', 'Slinger misses Lila (Awning Shade cover)', 'Mission 1: Dawn at the Spice Gate'];
  refreshIntents(state);
}

function ability(state) {
  state.relics = [RELICS[0], RELICS[4]];
  const b = startMission(state, 4);
  b.turn = 2;
  state.stats = { kills: 9, turns: 11, shots: 31, hits: 25 };
  place(state, 'captain', 3, 3, 26);
  place(state, 'archer', 3, 2, 20);
  const alchemist = place(state, 'alchemist', 4, 2, 18);
  place(state, 'cleric', 3, 5, 21);
  place(state, 'dancer', 6, 2, 17);
  place(state, 'warden', 6, 3, 34);
  place(state, 'potgolem', 6, 1, 22, 0);
  place(state, 'potgolem', 9, 7, 18, 1);
  place(state, 'pyro', 5, 2, 11, 0);
  place(state, 'pyro', 10, 9, 15, 1);
  place(state, 'cutpurse', 4, 1, 13);
  place(state, 'shieldthug', 8, 5, 24);
  place(state, 'slinger', 11, 0, 14);
  place(state, 'hexer', 10, 4, 16);
  b.selectedId = alchemist.id;
  b.mode = 'ability';
  b.abilityHover = { x: 5, y: 1 };
  b.hover = { x: 5, y: 1 };
  state.log = ['Bram shoves Shield Thug back', 'Pyro hits Bram for 5 (splash 2)', 'Mission 5: The Pottery Quarter'];
  refreshIntents(state);
}

function boss(state) {
  state.relics = [RELICS[0], RELICS[2], RELICS[6]];
  const b = startMission(state, 7);
  b.turn = 4;
  state.stats = { kills: 38, turns: 34, shots: 96, hits: 79 };
  const captain = place(state, 'captain', 6, 5, 21);
  place(state, 'archer', 3, 4, 15);
  place(state, 'alchemist', 3, 6, 12);
  place(state, 'cleric', 4, 5, 19);
  const dancer = place(state, 'dancer', 6, 6, 13);
  const warden = place(state, 'warden', 6, 4, 27);
  warden.shield = 6;
  dancer.moved = true; dancer.acted = true;
  const vizier = place(state, 'vizier', 7, 5, 7);
  vizier.cd = 2;
  place(state, 'potgolem', 8, 3, 14, 0);
  place(state, 'potgolem', 8, 7, 22, 1);
  place(state, 'falconer', 12, 0, 15, 0);
  place(state, 'falconer', 12, 10, 10, 1);
  place(state, 'hexer', 10, 5, 12);
  place(state, 'cutpurse', 5, 4, 11, 1);
  b.selectedId = captain.id;
  b.mode = 'move';
  b.forecastFor = vizier.id;
  b.hover = { x: 7, y: 5 };
  b.beams.push({ x1: 3, y1: 4, x2: 5, y2: 4, color: '#ffd34d', t: 0.12 });
  b.floaters.push({ x: 5, y: 4, text: '-8', color: '#ffffff', t: 0.3 });
  state.log = ['Tariq hits Cutpurse for 8', 'Gilded Vizier hits Bram for 7', 'Mission 8: The Gilded Vizier'];
  refreshIntents(state);
}

function upgrade(state) {
  state.relics = [RELICS[0], RELICS[3]];
  const b = startMission(state, 2);
  b.turn = 6;
  state.stats = { kills: 17, turns: 15, shots: 44, hits: 36 };
  place(state, 'captain', 8, 4, 22);
  place(state, 'archer', 7, 3, 18);
  place(state, 'alchemist', 7, 6, 14);
  place(state, 'cleric', 6, 5, 20);
  place(state, 'dancer', 9, 5, 11);
  place(state, 'warden', 8, 6, 29);
  state.draftChoices = [RELICS[1], RELICS[5], RELICS[7]];
  state.phase = 'draft';
  refreshIntents(state);
}

export function stageShot(state, shot) {
  if (shot === 'cover') cover(state);
  else if (shot === 'ability') ability(state);
  else if (shot === 'boss') boss(state);
  else if (shot === 'upgrade') upgrade(state);
  else startMission(state, 0);
  state.frozen = true;
}
