// world.js — Saffron Siege rules engine: campaign state, movement, combat
// forecasts, abilities, telegraphed enemy intents and the raider AI.
// Pure logic (no DOM) so sim-test.mjs can play whole campaigns headlessly.

import { COLS, ROWS, TERRAIN, HEROES, ENEMIES, MISSIONS, RELICS } from './data.js';
import { makeRng } from './random.js';

let nextId = 1;
const key = (x, y) => `${x},${y}`;
export const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function newCampaign(seed) {
  return {
    rng: makeRng(seed ?? `saffron-${Date.now()}`),
    missionIdx: 0,
    relics: [],
    mods: {},
    carryHp: {}, // hero key -> hp carried into next mission (0 = fell)
    phase: 'title', // title | battle | draft | victory | defeat
    battle: null,
    draftChoices: [],
    log: [],
    stats: { kills: 0, turns: 0, shots: 0, hits: 0 },
    banner: null,
  };
}

function computeMods(state) {
  const m = { dmg: 0, mov: 0, hp: 0, hit: 0, crit: 0, heal: 0, shield: 0, swift: 0, cd: 0, counter: 0, regen: 0, overwatch: 0 };
  for (const r of state.relics) for (const [k, v] of Object.entries(r.mod)) m[k] = (m[k] ?? 0) + v;
  state.mods = m;
  return m;
}

export function startMission(state, idx) {
  state.missionIdx = idx;
  const mods = computeMods(state);
  const def = MISSIONS[idx];
  const map = def.map.map((r) => r.split(''));
  const pots = new Set();
  map.forEach((row, y) => row.forEach((ch, x) => { if (ch === 'p') pots.add(key(x, y)); }));
  const battle = {
    def, map, pots, units: [], turn: 1, phase: 'player',
    selectedId: null, mode: 'move', hover: null, forecastFor: null,
    abilityHover: null, floaters: [], beams: [], wavesSpawned: new Set(),
  };
  state.battle = battle;

  HEROES.forEach((h, i) => {
    const [x, y] = def.spawns[i];
    const maxhp = h.hp + mods.hp;
    const carried = state.carryHp[h.key];
    let hp = maxhp;
    if (carried != null) hp = carried <= 0 ? Math.ceil(maxhp / 2) : Math.min(maxhp, carried + Math.ceil(maxhp * 0.4));
    battle.units.push({
      id: nextId++, side: 'hero', key: h.key, name: h.name, cls: h.cls, badge: h.badge,
      x, y, dx: x, dy: y, hp, maxhp, mov: h.mov + mods.mov, rng: h.rng,
      dmg: h.dmg + mods.dmg, hit: h.hit + mods.hit, crit: h.crit + mods.crit, spd: h.spd,
      ability: h.ability, heal: h.heal ? h.heal + mods.heal : 0, healRng: h.healRng ?? 0,
      look: h.look, cd: 0, shield: mods.shield, poison: 0, overwatch: false,
      moved: false, acted: false, alive: true, intent: null, armor: 0,
    });
  });

  if (def.cart) {
    battle.units.push({
      id: nextId++, side: 'cart', key: 'cart', name: 'Saffron Cart', cls: 'Escort', badge: '§',
      x: def.cart[0], y: def.cart[1], dx: def.cart[0], dy: def.cart[1],
      hp: 32, maxhp: 32, mov: 4, rng: [0, 0], dmg: 0, hit: 0, crit: 0, spd: 1,
      ability: null, heal: 0, healRng: 0, look: { robe: '#c93b2e', trim: '#f2b134', hat: 'none', weapon: 'none', skin: '#a06a42' },
      cd: 0, shield: 0, poison: 0, overwatch: false, moved: false, acted: true, alive: true, intent: null, armor: 0,
    });
  }

  for (const [kind, x, y] of def.foes) battle.units.push(makeEnemy(state, kind, x, y));
  state.phase = 'battle';
  state.log = [`Mission ${idx + 1}: ${def.name}`, def.brief];
  selectNextHero(state);
  refreshIntents(state);
  return battle;
}

function makeEnemy(state, kind, x, y) {
  const e = ENEMIES[kind];
  const idx = state.missionIdx;
  const hpBonus = idx >= 4 ? idx - 3 : 0;
  const dmgBonus = idx >= 6 ? 1 : 0;
  return {
    id: nextId++, side: 'enemy', key: kind, name: e.name, cls: e.name, badge: e.badge,
    x, y, dx: x, dy: y, hp: e.hp + hpBonus, maxhp: e.hp + hpBonus, mov: e.mov, rng: e.rng,
    dmg: e.dmg + dmgBonus, hit: e.hit, crit: e.crit, spd: e.spd,
    ability: null, heal: 0, healRng: 0, look: e.look, scale: e.scale ?? 1,
    armor: e.armor ?? 0, healer: e.healer ?? 0, splash: e.splash ?? 0,
    poisonOnHit: e.poison ?? 0, explode: e.explode ?? 0, boss: !!e.boss,
    cd: 0, shield: 0, poison: 0, overwatch: false, moved: false, acted: false, alive: true, intent: null,
  };
}

export const heroes = (s) => s.battle.units.filter((u) => u.side === 'hero');
export const enemies = (s) => s.battle.units.filter((u) => u.side === 'enemy' && u.alive);
export const unitById = (s, id) => s.battle.units.find((u) => u.id === id) ?? null;
export const selected = (s) => unitById(s, s.battle.selectedId);
export const unitAt = (s, x, y) => s.battle.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  const ch = state.battle.map[y][x];
  if (ch === 'p' && !state.battle.pots.has(key(x, y))) return '.';
  return ch;
}

function enterCost(state, unit, x, y) {
  const t = TERRAIN[terrainAt(state, x, y)];
  if (t.cost === Infinity) return Infinity;
  if (unit.side === 'hero' && state.mods.swift && t.cost > 1) return 1;
  return t.cost;
}

/** Dijkstra movement range. Allies can be passed through, nobody can be
 *  stopped on; enemies and the cart block passage entirely. */
export function moveRange(state, unit) {
  const out = new Map();
  if (!unit.alive) return out;
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    const occupant = unitAt(state, cur.x, cur.y);
    if (!occupant || occupant === unit) out.set(key(cur.x, cur.y), { x: cur.x, y: cur.y, cost: cur.cost, path: cur.path });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const step = enterCost(state, unit, nx, ny);
      if (step === Infinity) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ !== unit && occ.side !== unit.side) continue;
      if (occ && occ.side === 'cart') continue;
      const cost = cur.cost + step;
      if (cost > unit.mov) continue;
      if (cost < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), cost);
        queue.push({ x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] });
      }
    }
  }
  return out;
}

export function rangeBand(unit, fx, fy, state) {
  let [lo, hi] = unit.rng;
  if (state && hi > 1 && TERRAIN[terrainAt(state, fx, fy)].high) hi += 1;
  return [lo, hi];
}
export const inRange = (state, unit, fx, fy, tx, ty) => {
  const [lo, hi] = rangeBand(unit, fx, fy, state);
  const d = dist(fx, fy, tx, ty);
  return d >= lo && d <= hi;
};

/** Full combat forecast: hit/dmg/crit with every modifier named, plus the
 *  counterattack if the defender would survive and can reach back. */
export function forecast(state, att, def, fx = att.x, fy = att.y, withCounter = true) {
  const mods = [];
  let hit = att.hit, dmg = att.dmg, crit = att.crit;
  const attT = TERRAIN[terrainAt(state, fx, fy)];
  const defT = TERRAIN[terrainAt(state, def.x, def.y)];
  if (attT.high && att.rng[1] > 1) { hit += 15; mods.push('Rooftop +15 hit'); }
  if (terrainAt(state, fx, fy) === 'd') { hit -= 10; mods.push('Sand footing -10 hit'); }
  if (attT.crit) { crit += attT.crit; mods.push('Carpet +10 crit'); }
  if (defT.cover) { hit -= defT.cover; mods.push(`${defT.name} cover -${defT.cover} hit`); }
  const besideStall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => terrainAt(state, def.x + dx, def.y + dy) === 's');
  if (besideStall) { hit -= 15; mods.push('Stall cover -15 hit'); }
  const flankers = state.battle.units.filter((u) => u.alive && u.side === att.side && u !== att && dist(u.x, u.y, def.x, def.y) === 1);
  if (flankers.length) { hit += 10; dmg += 2; mods.push('Flank +10 hit, +2 dmg'); }
  if (defT.armor) { dmg -= defT.armor; mods.push(`Sun Gate armor -${defT.armor} dmg`); }
  if (def.armor) { dmg -= def.armor; mods.push(`Armor -${def.armor} dmg`); }
  hit = clamp(hit, 5, 100);
  dmg = Math.max(1, dmg);
  crit = clamp(crit, 0, 100);
  const lethal = dmg >= def.hp + def.shield;
  let counter = null;
  if (withCounter && !lethal && def.dmg > 0 && def.side !== 'cart' && inRange(state, def, def.x, def.y, fx, fy)) {
    const c = forecastCore(state, def, att);
    counter = { hit: c.hit, dmg: c.dmg + (def.side === 'hero' ? state.mods.counter : 0), lethal: c.dmg >= att.hp + att.shield };
  }
  return { hit, dmg, crit, critDmg: Math.ceil(dmg * 1.5), mods, lethal, counter };
}
// Counter forecast without its own counter (no recursion).
function forecastCore(state, att, def) {
  const f = forecast(state, att, def, att.x, att.y, false);
  return { hit: f.hit, dmg: f.dmg };
}

function log(state, msg) {
  state.log.unshift(msg);
  if (state.log.length > 30) state.log.pop();
}
function floater(state, x, y, text, color = '#ffffff') {
  state.battle.floaters.push({ x, y, text, color, t: 0 });
}
function beam(state, x1, y1, x2, y2, color) {
  state.battle.beams.push({ x1, y1, x2, y2, color, t: 0 });
}

export function applyDamage(state, target, amount, sourceName) {
  if (!target.alive || amount <= 0) return 0;
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  const dealt = amount - absorbed;
  target.hp -= dealt;
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    target.overwatch = false;
    if (target.side === 'enemy') {
      state.stats.kills++;
      log(state, `${target.name} is down${sourceName ? ` (${sourceName})` : ''}`);
      if (target.explode) {
        floater(state, target.x, target.y, 'BOOM', '#ffb347');
        for (const u of state.battle.units.filter((v) => v.alive && dist(v.x, v.y, target.x, target.y) === 1)) {
          floater(state, u.x, u.y, `-${target.explode}`, '#ffb347');
          applyDamage(state, u, target.explode, 'pot golem');
        }
      }
    } else {
      log(state, `${target.name} has fallen!`);
    }
  }
  return dealt;
}

export function explodePot(state, x, y) {
  if (!state.battle.pots.has(key(x, y))) return;
  state.battle.pots.delete(key(x, y));
  floater(state, x, y, 'BOOM -6', '#ffb347');
  log(state, 'Clay pots explode for 6!');
  const victims = state.battle.units.filter((u) => u.alive && dist(u.x, u.y, x, y) <= 1);
  for (const u of victims) { floater(state, u.x, u.y, '-6', '#ffb347'); applyDamage(state, u, 6, 'clay pots'); }
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (state.battle.pots.has(key(x + dx, y + dy))) explodePot(state, x + dx, y + dy);
  }
}

function resolveAttack(state, att, def, opts = {}) {
  const fc = forecast(state, att, def);
  if (att.rng[1] > 1) beam(state, att.x, att.y, def.x, def.y, att.side === 'hero' ? '#ffd34d' : '#ff7a59');
  if (att.side === 'hero') state.stats.shots++;
  const roll = state.rng.next() * 100;
  if (roll < fc.hit) {
    if (att.side === 'hero') state.stats.hits++;
    const isCrit = state.rng.next() * 100 < fc.crit;
    const dmg = (isCrit ? fc.critDmg : fc.dmg) + (opts.bonusDmg ?? 0);
    floater(state, def.x, def.y, isCrit ? `CRIT -${dmg}` : `-${dmg}`, isCrit ? '#ffe14d' : '#ffffff');
    log(state, `${att.name} ${isCrit ? 'crits' : 'hits'} ${def.name} for ${dmg}`);
    applyDamage(state, def, dmg, att.name);
    if (def.alive && att.poisonOnHit) { def.poison = 2; floater(state, def.x, def.y, 'POISON', '#a8e063'); }
    if (att.splash) {
      for (const u of state.battle.units.filter((v) => v.alive && v !== def && v !== att && dist(v.x, v.y, def.x, def.y) === 1 && v.side !== att.side)) {
        floater(state, u.x, u.y, `-${att.splash}`, '#ffb347');
        applyDamage(state, u, att.splash, 'splash');
      }
    }
  } else {
    const coverMod = fc.mods.find((m) => m.includes('cover'));
    floater(state, def.x, def.y, coverMod ? `MISS — ${coverMod.split(' cover')[0].toLowerCase()} cover` : 'MISS', '#cfe8ff');
    log(state, `${att.name} misses ${def.name}${coverMod ? ` (${coverMod})` : ''}`);
  }
  // Counterattack.
  if (!opts.noCounter && def.alive && att.alive && def.dmg > 0 && def.side !== 'cart' && inRange(state, def, def.x, def.y, att.x, att.y)) {
    const cfc = forecast(state, def, att);
    const cdmg = cfc.dmg + (def.side === 'hero' ? state.mods.counter : 0);
    if (state.rng.next() * 100 < cfc.hit) {
      floater(state, att.x, att.y, `counter -${cdmg}`, '#ffd0c2');
      log(state, `${def.name} counters ${att.name} for ${cdmg}`);
      applyDamage(state, att, cdmg, 'counter');
    } else {
      floater(state, att.x, att.y, 'counter MISS', '#cfe8ff');
    }
  }
  return fc;
}

// ---- player actions -------------------------------------------------------

export function heroDone(u) { return u.side === 'cart' ? u.moved : u.moved && u.acted; }

export function selectNextHero(state) {
  const b = state.battle;
  const next = b.units.find((u) => u.alive && u.side !== 'enemy' && !heroDone(u));
  b.selectedId = next ? next.id : null;
  b.mode = 'move';
  b.forecastFor = null;
}

function afterPlayerAction(state) {
  refreshIntents(state);
  if (checkEnd(state)) return;
  const sel = selected(state);
  if (!sel || !sel.alive || heroDone(sel)) selectNextHero(state);
}

export function doMove(state, unit, x, y) {
  if (unit.moved || state.battle.phase !== 'player') return false;
  const tile = moveRange(state, unit).get(key(x, y));
  if (!tile) return false;
  unit.x = x; unit.y = y; unit.moved = true;
  state.battle.mode = 'move';
  afterPlayerAction(state);
  return true;
}

export function doAttack(state, att, def) {
  if (att.acted || !def.alive || def.side === att.side) return false;
  if (!inRange(state, att, att.x, att.y, def.x, def.y)) return false;
  att.acted = true;
  resolveAttack(state, att, def);
  afterPlayerAction(state);
  return true;
}

export function doHeal(state, cleric, ally) {
  if (cleric.acted || !cleric.heal || ally.side !== 'hero' || !ally.alive) return false;
  if (dist(cleric.x, cleric.y, ally.x, ally.y) > cleric.healRng || ally.hp >= ally.maxhp) return false;
  cleric.acted = true;
  const amt = Math.min(cleric.heal, ally.maxhp - ally.hp);
  ally.hp += amt;
  floater(state, ally.x, ally.y, `+${amt}`, '#7dff9a');
  beam(state, cleric.x, cleric.y, ally.x, ally.y, '#7dff9a');
  log(state, `${cleric.name} mends ${ally.name} for ${amt}`);
  afterPlayerAction(state);
  return true;
}

export const INSTANT_ABILITIES = new Set(['cleave', 'whirl', 'bulwark', 'blessing']);

/** Tiles the selected hero's ability can target (purple overlay). */
export function abilityTiles(state, unit) {
  const out = [];
  if (!unit.ability || unit.cd > 0 || unit.acted) return out;
  const kind = unit.ability.kind;
  if (kind === 'bomb') {
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (dist(unit.x, unit.y, x, y) <= 3 && dist(unit.x, unit.y, x, y) >= 1) out.push({ x, y });
    }
  } else if (kind === 'volley') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = unit.x + dx, y = unit.y + dy;
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) out.push({ x, y, dx, dy });
    }
  } else if (INSTANT_ABILITIES.has(kind)) {
    out.push({ x: unit.x, y: unit.y });
  }
  return out;
}

export function abilityPreview(state, unit, tx, ty) {
  // Returns affected tiles for bomb/volley previews.
  const kind = unit.ability?.kind;
  if (kind === 'bomb') {
    const tiles = [];
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) {
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) tiles.push({ x, y });
    }
    return tiles;
  }
  if (kind === 'volley') {
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    const tiles = [];
    for (let i = 1; i <= 4; i++) {
      const x = unit.x + dx * i, y = unit.y + dy * i;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) break;
      tiles.push({ x, y });
      if (terrainAt(state, x, y) === '#' || terrainAt(state, x, y) === 's') break;
    }
    return tiles;
  }
  return [{ x: tx, y: ty }];
}

export function doAbility(state, unit, tx, ty) {
  if (!unit.ability || unit.cd > 0 || unit.acted) return false;
  const kind = unit.ability.kind;
  const adjEnemies = enemies(state).filter((e) => dist(e.x, e.y, unit.x, unit.y) === 1);
  const hitAll = (targets, dmg, label) => {
    for (const t of targets) { floater(state, t.x, t.y, `-${dmg}`, '#e0aaff'); applyDamage(state, t, dmg, label); }
  };
  if (kind === 'cleave') {
    if (!adjEnemies.length) return false;
    hitAll(adjEnemies, 7 + state.mods.dmg, 'Sunburst Cleave');
    log(state, `${unit.name} cleaves ${adjEnemies.length} raider(s)`);
  } else if (kind === 'whirl') {
    hitAll(adjEnemies, 5 + state.mods.dmg, 'Whirlwind');
    unit.moved = false;
    log(state, `${unit.name} whirlwinds and dances on`);
  } else if (kind === 'bulwark') {
    for (const u of heroes(state).filter((h) => h.alive && dist(h.x, h.y, unit.x, unit.y) <= 1)) {
      u.shield += 8; floater(state, u.x, u.y, 'shield +8', '#9adcff');
    }
    log(state, `${unit.name} raises the Bulwark`);
  } else if (kind === 'blessing') {
    for (const u of heroes(state).filter((h) => h.alive && dist(h.x, h.y, unit.x, unit.y) <= 2)) {
      const amt = Math.min(6 + state.mods.heal, u.maxhp - u.hp);
      u.hp += amt; u.shield += 4;
      floater(state, u.x, u.y, `+${amt} shield`, '#7dff9a');
    }
    log(state, `${unit.name} blesses the caravan`);
  } else if (kind === 'bomb') {
    if (dist(unit.x, unit.y, tx, ty) > 3 || dist(unit.x, unit.y, tx, ty) < 1) return false;
    const tiles = abilityPreview(state, unit, tx, ty);
    beam(state, unit.x, unit.y, tx, ty, '#e0aaff');
    for (const t of tiles) if (state.battle.pots.has(key(t.x, t.y))) explodePot(state, t.x, t.y);
    const targets = enemies(state).filter((e) => tiles.some((t) => t.x === e.x && t.y === e.y));
    hitAll(targets, 6 + state.mods.dmg, 'Firebomb');
    log(state, `${unit.name} firebombs ${targets.length} raider(s)`);
  } else if (kind === 'volley') {
    const tiles = abilityPreview(state, unit, tx, ty);
    if (!tiles.length) return false;
    const last = tiles[tiles.length - 1];
    beam(state, unit.x, unit.y, last.x, last.y, '#e0aaff');
    const targets = enemies(state).filter((e) => tiles.some((t) => t.x === e.x && t.y === e.y));
    hitAll(targets, 8 + state.mods.dmg, 'Piercing Volley');
    log(state, `${unit.name} volleys through ${targets.length} raider(s)`);
  } else return false;
  unit.acted = true;
  unit.cd = Math.max(1, unit.ability.cd - state.mods.cd);
  state.battle.mode = 'move';
  afterPlayerAction(state);
  return true;
}

export function shoveTargets(state, unit) {
  if (unit.acted || unit.side !== 'hero') return [];
  return enemies(state).filter((e) => dist(e.x, e.y, unit.x, unit.y) === 1);
}

export function doShove(state, unit, target) {
  if (unit.acted || dist(unit.x, unit.y, target.x, target.y) !== 1) return false;
  unit.acted = true;
  const dx = target.x - unit.x, dy = target.y - unit.y;
  const nx = target.x + dx, ny = target.y + dy;
  const destTerrain = terrainAt(state, nx, ny);
  if (state.battle.pots.has(key(nx, ny))) {
    log(state, `${unit.name} shoves ${target.name} into the clay pots!`);
    explodePot(state, nx, ny);
    if (target.alive && !unitAt(state, nx, ny)) { target.x = nx; target.y = ny; }
  } else if (TERRAIN[destTerrain].cost !== Infinity && !unitAt(state, nx, ny) && nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) {
    target.x = nx; target.y = ny;
    floater(state, nx, ny, 'shoved -2', '#ffd0c2');
    applyDamage(state, target, 2, 'shove');
    log(state, `${unit.name} shoves ${target.name} back`);
  } else {
    floater(state, target.x, target.y, 'slam -4', '#ffd0c2');
    applyDamage(state, target, 4, 'shove slam');
    log(state, `${unit.name} slams ${target.name} into the bazaar`);
  }
  state.battle.mode = 'move';
  afterPlayerAction(state);
  return true;
}

export function doOverwatch(state, unit) {
  if (unit.acted || unit.side !== 'hero') return false;
  unit.acted = true;
  unit.overwatch = true;
  floater(state, unit.x, unit.y, 'OVERWATCH', '#9adcff');
  log(state, `${unit.name} watches the alley`);
  afterPlayerAction(state);
  return true;
}

export function doWait(state, unit) {
  unit.moved = true;
  if (unit.side === 'hero') unit.acted = true;
  afterPlayerAction(state);
  return true;
}

// ---- enemy AI + intents ---------------------------------------------------

function coverScore(state, x, y) {
  const t = TERRAIN[terrainAt(state, x, y)];
  let s = (t.cover ?? 0) / 10;
  if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => terrainAt(state, x + dx, y + dy) === 's')) s += 1.5;
  if (t.high) s += 1;
  if (t.armor) s += 1;
  return s;
}

/** Decide one raider's whole activation. Used both to telegraph the intent
 *  during the player phase and to execute it in the enemy phase, so what
 *  the badge says is what the raider tries to do. */
export function planEnemy(state, e) {
  const targets = state.battle.units.filter((u) => u.alive && u.side !== 'enemy');
  if (!targets.length) return { kind: 'hold', tx: e.x, ty: e.y, label: 'holds' };
  const range = moveRange(state, e);

  if (e.boss && e.cd <= 0) {
    const near = heroes(state).filter((h) => h.alive && dist(h.x, h.y, e.x, e.y) <= 2);
    if (near.length >= 2) return { kind: 'sandstorm', tx: e.x, ty: e.y, dmg: 4, label: `SANDSTORM ${near.length} heroes -4` };
  }
  if (e.healer) {
    const wounded = enemies(state).filter((a) => a !== e && a.hp <= a.maxhp * 0.6)
      .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
    if (wounded) {
      for (const tile of range.values()) {
        if (dist(tile.x, tile.y, wounded.x, wounded.y) <= 3) {
          return { kind: 'heal', tx: tile.x, ty: tile.y, targetId: wounded.id, dmg: -e.healer, label: `heals ${wounded.name} +${e.healer}` };
        }
      }
    }
  }
  let best = null;
  for (const tile of range.values()) {
    for (const t of targets) {
      if (!inRange(state, e, tile.x, tile.y, t.x, t.y)) continue;
      const fc = forecast(state, e, t, tile.x, tile.y);
      const expected = (fc.hit / 100) * fc.dmg;
      const danger = heroes(state).filter((h) => h.alive && dist(h.x, h.y, tile.x, tile.y) === 1).length;
      let score = expected + (fc.lethal ? 30 : 0) + (t.side === 'cart' ? 5 : 0)
        + (1 - t.hp / t.maxhp) * 6 - danger * 1.2 + coverScore(state, tile.x, tile.y);
      if (!best || score > best.score) {
        best = { kind: 'attack', tx: tile.x, ty: tile.y, targetId: t.id, dmg: fc.dmg, hit: fc.hit, lethal: fc.lethal, score,
          label: `→ ${t.name} ${fc.dmg} dmg ${fc.hit}%${fc.lethal ? ' LETHAL' : ''}` };
      }
    }
  }
  if (best) return best;
  // No shot: advance on the nearest target.
  let bestTile = { x: e.x, y: e.y }, bestScore = Infinity;
  for (const tile of range.values()) {
    const d = Math.min(...targets.map((t) => dist(tile.x, tile.y, t.x, t.y)));
    const score = d * 10 - coverScore(state, tile.x, tile.y);
    if (score < bestScore) { bestScore = score; bestTile = tile; }
  }
  if (bestTile.x === e.x && bestTile.y === e.y) return { kind: 'hold', tx: e.x, ty: e.y, label: 'holds position' };
  return { kind: 'move', tx: bestTile.x, ty: bestTile.y, label: 'advances' };
}

export function refreshIntents(state) {
  for (const e of enemies(state)) e.intent = planEnemy(state, e);
}

function overwatchReactions(state, mover) {
  for (const h of heroes(state).filter((u) => u.alive && u.overwatch)) {
    if (!mover.alive) break;
    if (inRange(state, h, h.x, h.y, mover.x, mover.y)) {
      h.overwatch = false;
      floater(state, h.x, h.y, 'OVERWATCH!', '#9adcff');
      const fc = forecast(state, h, mover);
      if (state.rng.next() * 100 < fc.hit - 10) {
        const dmg = fc.dmg + state.mods.overwatch;
        beam(state, h.x, h.y, mover.x, mover.y, '#9adcff');
        floater(state, mover.x, mover.y, `-${dmg}`, '#9adcff');
        log(state, `${h.name} overwatch hits ${mover.name} for ${dmg}`);
        applyDamage(state, mover, dmg, 'overwatch');
      } else {
        floater(state, mover.x, mover.y, 'overwatch MISS', '#cfe8ff');
      }
    }
  }
}

export function endPlayerPhase(state) {
  const b = state.battle;
  if (b.phase !== 'player' || state.phase !== 'battle') return;
  b.phase = 'enemy';
  b.selectedId = null;
  b.forecastFor = null;
  state.banner = { text: 'RAIDER PHASE', t: 0 };
  const order = enemies(state).sort((a, b2) => b2.spd - a.spd);
  for (const e of order) {
    if (!e.alive || state.phase !== 'battle') continue;
    const plan = planEnemy(state, e);
    e.x = plan.tx; e.y = plan.ty;
    overwatchReactions(state, e);
    if (!e.alive) continue;
    if (plan.kind === 'attack') {
      const t = unitById(state, plan.targetId);
      if (t && t.alive && inRange(state, e, e.x, e.y, t.x, t.y)) resolveAttack(state, e, t);
    } else if (plan.kind === 'heal') {
      const t = unitById(state, plan.targetId);
      if (t && t.alive) {
        const amt = Math.min(e.healer, t.maxhp - t.hp);
        t.hp += amt;
        floater(state, t.x, t.y, `+${amt}`, '#a8e063');
        log(state, `${e.name} heals ${t.name} for ${amt}`);
      }
    } else if (plan.kind === 'sandstorm') {
      e.cd = 3;
      floater(state, e.x, e.y, 'SANDSTORM', '#ffe14d');
      log(state, 'The Gilded Vizier calls a sandstorm!');
      for (const h of heroes(state).filter((u) => u.alive && dist(u.x, u.y, e.x, e.y) <= 2)) {
        floater(state, h.x, h.y, '-4', '#ffe14d');
        applyDamage(state, h, 4, 'sandstorm');
      }
    }
    if (checkEnd(state)) return;
  }
  startPlayerTurn(state);
}

function startPlayerTurn(state) {
  const b = state.battle;
  b.turn++;
  state.stats.turns++;
  b.phase = 'player';
  state.banner = { text: `TURN ${b.turn}`, t: 0 };
  // Waves.
  for (const wave of b.def.waves ?? []) {
    if (wave.turn === b.turn && !b.wavesSpawned.has(wave.turn)) {
      b.wavesSpawned.add(wave.turn);
      for (const [kind, x, y] of wave.foes) {
        let sx = x, sy = y;
        if (unitAt(state, sx, sy)) { // nudge to a free neighbour
          const free = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy])
            .find(([fx, fy]) => fx >= 0 && fy >= 0 && fx < COLS && fy < ROWS && !unitAt(state, fx, fy) && TERRAIN[terrainAt(state, fx, fy)].cost !== Infinity);
          if (!free) continue;
          [sx, sy] = free;
        }
        const u = makeEnemy(state, kind, sx, sy);
        b.units.push(u);
        floater(state, sx, sy, 'RAIDER!', '#ff7a59');
      }
      log(state, 'More raiders rush in!');
    }
  }
  for (const u of b.units) {
    if (!u.alive) continue;
    u.moved = false;
    u.acted = u.side === 'cart';
    u.overwatch = false;
    if (u.cd > 0) u.cd--;
    if (u.poison > 0) {
      u.poison--;
      floater(state, u.x, u.y, 'poison -3', '#a8e063');
      applyDamage(state, u, 3, 'poison');
    }
    if (u.alive && terrainAt(state, u.x, u.y) === 'f') {
      const amt = Math.min(4 * (state.mods.heal ? 2 : 1), u.maxhp - u.hp);
      if (amt > 0) { u.hp += amt; floater(state, u.x, u.y, `fountain +${amt}`, '#7dff9a'); }
    }
    if (u.alive && u.side === 'hero' && state.mods.regen && u.hp < u.maxhp) {
      const amt = Math.min(state.mods.regen, u.maxhp - u.hp);
      u.hp += amt;
      floater(state, u.x, u.y, `+${amt}`, '#7dff9a');
    }
  }
  if (checkEnd(state)) return;
  if (b.def.objective === 'survive' && b.turn > b.def.turns) { winMission(state); return; }
  selectNextHero(state);
  refreshIntents(state);
}

// ---- mission end ----------------------------------------------------------

export function objectiveText(state) {
  const b = state.battle;
  const def = b.def;
  switch (def.objective) {
    case 'rout': return `Rout all raiders (${enemies(state).length} left)`;
    case 'survive': return `Survive to turn ${def.turns + 1} (now turn ${b.turn}/${def.turns})`;
    case 'escort': return 'Escort the cart to the Sun Gate (east)';
    case 'seize': return 'Seize the Sun Gate with any hero';
    case 'boss': return 'Defeat the Gilded Vizier';
    default: return def.brief;
  }
}

export function checkEnd(state) {
  if (state.phase !== 'battle') return true;
  const b = state.battle;
  const cart = b.units.find((u) => u.side === 'cart');
  if (cart && !cart.alive) return loseMission(state, 'The saffron cart burned.');
  if (!heroes(state).some((h) => h.alive)) return loseMission(state, 'The caravan guards have fallen.');
  const def = b.def;
  if (def.objective === 'rout' && enemies(state).length === 0) return winMission(state);
  if (def.objective === 'boss' && !enemies(state).some((e) => e.boss)) return winMission(state);
  if (def.objective === 'seize' && heroes(state).some((h) => h.alive && terrainAt(state, h.x, h.y) === 'g')) return winMission(state);
  if (def.objective === 'escort' && cart && cart.alive && terrainAt(state, cart.x, cart.y) === 'g') return winMission(state);
  if (def.objective === 'survive' && enemies(state).length === 0 && !(def.waves ?? []).some((w) => !b.wavesSpawned.has(w.turn))) return winMission(state);
  return false;
}

function winMission(state) {
  for (const h of heroes(state)) state.carryHp[h.key] = h.alive ? h.hp : 0;
  log(state, `Victory: ${state.battle.def.name}!`);
  if (state.missionIdx >= MISSIONS.length - 1) {
    state.phase = 'victory';
  } else {
    const pool = RELICS.filter((r) => !state.relics.includes(r));
    state.draftChoices = state.rng.shuffle(pool).slice(0, 3);
    state.phase = 'draft';
  }
  return true;
}

function loseMission(state, reason) {
  state.defeatReason = reason;
  state.phase = 'defeat';
  log(state, `Defeat: ${reason}`);
  return true;
}

export function applyRelic(state, relic) {
  state.relics.push(relic);
  startMission(state, state.missionIdx + 1);
}

export function retryMission(state) {
  // Fallen heroes return at half; survivors keep carried wounds.
  startMission(state, state.missionIdx);
}
