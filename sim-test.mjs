// sim-test.mjs — headless balance proof. A greedy bot (no lookahead beyond
// one activation: best expected-damage attack/ability/heal from any
// reachable tile, cart escorted to the gate, heroes seize/survive) plays
// every mission standalone and full campaigns with random relic drafts.
// Run: node sim-test.mjs [runsPerMission]

import {
  newCampaign, startMission, heroes, enemies, moveRange, forecast,
  doMove, doAttack, doHeal, doAbility, doShove, doOverwatch, doWait,
  endPlayerPhase, applyRelic, inRange, dist, terrainAt, heroDone,
  abilityPreview, shoveTargets,
} from './game/src/world.js';
import { MISSIONS, COLS, ROWS } from './game/src/data.js';

const key = (x, y) => `${x},${y}`;

function bestAttackFrom(state, hero, tiles) {
  let best = null;
  for (const tile of tiles) {
    for (const foe of enemies(state)) {
      if (!inRange(state, hero, tile.x, tile.y, foe.x, foe.y)) continue;
      const fc = forecast(state, hero, foe, tile.x, tile.y);
      let score = (fc.hit / 100) * fc.dmg + (fc.lethal ? 26 : 0);
      if (fc.counter) score -= (fc.counter.hit / 100) * fc.counter.dmg * 0.55;
      if (foe.boss) score += 3;
      if (!best || score > best.score) best = { tile, foe, score, fc };
    }
  }
  return best;
}

function abilityValue(state, hero) {
  if (!hero.ability || hero.cd > 0) return null;
  const kind = hero.ability.kind;
  const adj = enemies(state).filter((e) => dist(e.x, e.y, hero.x, hero.y) === 1);
  if (kind === 'cleave' && adj.length >= 2) return { tx: hero.x, ty: hero.y, score: adj.length * 7 };
  if (kind === 'whirl' && adj.length >= 2) return { tx: hero.x, ty: hero.y, score: adj.length * 5 + 3 };
  if (kind === 'bulwark' && adj.length >= 1) return { tx: hero.x, ty: hero.y, score: 9 };
  if (kind === 'blessing') {
    const hurt = heroes(state).filter((h) => h.alive && dist(h.x, h.y, hero.x, hero.y) <= 2 && h.hp < h.maxhp - 3);
    if (hurt.length >= 2) return { tx: hero.x, ty: hero.y, score: hurt.length * 6 };
  }
  if (kind === 'bomb') {
    let best = null;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (dist(hero.x, hero.y, x, y) > 3 || dist(hero.x, hero.y, x, y) < 1) continue;
      const tiles = abilityPreview(state, hero, x, y);
      const targets = enemies(state).filter((e) => tiles.some((t) => t.x === e.x && t.y === e.y));
      const pots = tiles.filter((t) => state.battle.pots.has(key(t.x, t.y))).length;
      const score = targets.length * 6 + pots * 5;
      if (targets.length >= 2 && (!best || score > best.score)) best = { tx: x, ty: y, score };
    }
    return best;
  }
  if (kind === 'volley') {
    let best = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tiles = abilityPreview(state, hero, hero.x + dx, hero.y + dy);
      const targets = enemies(state).filter((e) => tiles.some((t) => t.x === e.x && t.y === e.y));
      const score = targets.length * 8;
      if (targets.length >= 2 && (!best || score > best.score)) best = { tx: hero.x + dx, ty: hero.y + dy, score };
    }
    return best;
  }
  return null;
}

function playHero(state, hero) {
  if (!hero.alive || heroDone(hero)) return;
  const def = state.battle.def;
  // Seize: walk onto the gate if reachable.
  if (def.objective === 'seize' && !hero.moved) {
    const gate = [...moveRange(state, hero).values()].find((t) => terrainAt(state, t.x, t.y) === 'g');
    if (gate) { doMove(state, hero, gate.x, gate.y); return; }
  }
  // Cleric: mend the most wounded ally reachable this turn.
  if (hero.heal && !hero.acted) {
    const wounded = heroes(state).filter((h) => h.alive && h.hp <= h.maxhp * 0.55)
      .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
    if (wounded) {
      if (dist(hero.x, hero.y, wounded.x, wounded.y) <= hero.healRng) { doHeal(state, hero, wounded); }
      else if (!hero.moved) {
        const tile = [...moveRange(state, hero).values()]
          .filter((t) => dist(t.x, t.y, wounded.x, wounded.y) <= hero.healRng)
          .sort((a, b) => a.cost - b.cost)[0];
        if (tile) { doMove(state, hero, tile.x, tile.y); if (hero.alive) doHeal(state, hero, wounded); }
      }
      if (hero.acted) { if (!hero.moved) retreat(state, hero); return; }
    }
  }
  // Ability from current tile if juicy; else move+attack greedily.
  let plan = null;
  if (!hero.moved) {
    const tiles = [...moveRange(state, hero).values()];
    plan = bestAttackFrom(state, hero, tiles);
    if (plan && (plan.tile.x !== hero.x || plan.tile.y !== hero.y)) doMove(state, hero, plan.tile.x, plan.tile.y);
  }
  if (!hero.alive || state.phase !== 'battle') return;
  const ab = abilityValue(state, hero);
  const atk = bestAttackFrom(state, hero, [{ x: hero.x, y: hero.y }]);
  if (ab && (!atk || ab.score >= atk.score)) {
    doAbility(state, hero, ab.tx, ab.ty);
    if (hero.alive && !hero.moved) retreat(state, hero);
    return;
  }
  if (atk && !hero.acted) { doAttack(state, hero, atk.foe); return; }
  // Shove into pots / slam if adjacent and nothing better.
  const shove = shoveTargets(state, hero)[0];
  if (shove && !hero.acted) { doShove(state, hero, shove); return; }
  if (!hero.moved) advance(state, hero);
  if (!hero.acted && hero.alive && state.phase === 'battle') {
    const atk2 = bestAttackFrom(state, hero, [{ x: hero.x, y: hero.y }]);
    if (atk2) doAttack(state, hero, atk2.foe);
    else if (hero.rng[1] > 1) doOverwatch(state, hero);
    else doWait(state, hero);
  }
}

function advance(state, hero) {
  const def = state.battle.def;
  const goals = def.objective === 'seize'
    ? [{ x: 11, y: 5 }]
    : enemies(state).map((e) => ({ x: e.x, y: e.y }));
  if (!goals.length) return;
  const tiles = [...moveRange(state, hero).values()];
  let best = null;
  for (const tile of tiles) {
    const d = Math.min(...goals.map((g) => dist(tile.x, tile.y, g.x, g.y)));
    const cover = terrainAt(state, tile.x, tile.y) === 'a' ? -0.6 : 0;
    const score = d + cover;
    if (!best || score < best.score) best = { tile, score };
  }
  if (best && (best.tile.x !== hero.x || best.tile.y !== hero.y)) doMove(state, hero, best.tile.x, best.tile.y);
}

function retreat(state, hero) {
  // After acting with move left (whirlwind / heal), step toward cover.
  if (hero.moved) return;
  const tiles = [...moveRange(state, hero).values()];
  const tile = tiles.find((t) => terrainAt(state, t.x, t.y) === 'a')
    ?? tiles.sort((a, b) => b.cost - a.cost)[0];
  if (tile && (tile.x !== hero.x || tile.y !== hero.y)) doMove(state, hero, tile.x, tile.y);
}

function playCart(state) {
  const cart = state.battle.units.find((u) => u.side === 'cart');
  if (!cart || !cart.alive || cart.moved) return;
  const tiles = [...moveRange(state, cart).values()];
  let best = null;
  for (const tile of tiles) {
    const isGate = terrainAt(state, tile.x, tile.y) === 'g';
    const d = isGate ? -99 : Math.min(...[0, 1, 2].map((gy) => dist(tile.x, tile.y, 12, gy)));
    if (!best || d < best.d) best = { tile, d };
  }
  if (best) doMove(state, cart, best.tile.x, best.tile.y);
}

function playMission(state, maxTurns = 40) {
  let guard = 0;
  while (state.phase === 'battle' && guard++ < maxTurns * 4) {
    playCart(state);
    for (const hero of heroes(state)) {
      if (state.phase !== 'battle') break;
      playHero(state, hero);
    }
    if (state.phase !== 'battle') break;
    endPlayerPhase(state);
    if (state.battle.turn > maxTurns) break;
  }
  return state.phase;
}

const runs = Number(process.argv[2] ?? 30);
console.log(`Saffron Siege balance sim — greedy bot, ${runs} runs per mission (standalone, no relics)`);
let allOk = true;
for (let m = 0; m < MISSIONS.length; m++) {
  let wins = 0, turns = 0, heroHp = 0;
  for (let r = 0; r < runs; r++) {
    const state = newCampaign(`sim-m${m}-${r}`);
    startMission(state, m);
    const result = playMission(state);
    if (result === 'draft' || result === 'victory') wins++;
    turns += state.battle.turn;
    heroHp += heroes(state).reduce((sum, h) => sum + Math.max(0, h.hp), 0);
  }
  const pct = Math.round((wins / runs) * 100);
  console.log(`  M${m + 1} ${MISSIONS[m].name.padEnd(26)} wins ${wins}/${runs} (${pct}%)  avg turns ${(turns / runs).toFixed(1)}  avg party HP left ${(heroHp / runs).toFixed(0)}`);
  if (wins === 0) allOk = false;
}

let campaignWins = 0;
const campaigns = 20;
for (let r = 0; r < campaigns; r++) {
  const state = newCampaign(`sim-campaign-${r}`);
  startMission(state, 0);
  let guard = 0;
  while (guard++ < 12) {
    const result = playMission(state);
    if (result === 'draft') applyRelic(state, state.draftChoices[state.rng.int(3)]);
    else break;
  }
  if (state.phase === 'victory') campaignWins++;
}
console.log(`  Full campaign (random relics): ${campaignWins}/${campaigns} victories`);
if (!allOk || campaignWins === 0) { console.log('BALANCE PROBLEM: a mission/campaign is unwinnable for the bot'); process.exit(1); }
console.log('OK: every mission and the campaign are winnable by the greedy bot.');
