// main.js — boot, canvas fit, frame loop, effect decay, unit glide.

import { newCampaign } from './world.js';
import { render, W, H } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = newCampaign(shot ? `shot-${shot}` : undefined);
if (shot) stageShot(state, shot);

function restart() {
  const fresh = newCampaign();
  Object.assign(state, fresh);
}
attachInput(canvas, state, restart);

function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fit);
fit();

let last = performance.now();
function frame(now) {
  const dt = state.frozen ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  const b = state.battle;
  if (b) {
    for (const u of b.units) {
      u.dx += (u.x - u.dx) * Math.min(1, dt * 9);
      u.dy += (u.y - u.dy) * Math.min(1, dt * 9);
      if (Math.abs(u.x - u.dx) < 0.01) u.dx = u.x;
      if (Math.abs(u.y - u.dy) < 0.01) u.dy = u.y;
    }
    for (const f of b.floaters) f.t += dt;
    for (const beam of b.beams) beam.t += dt;
    b.floaters = b.floaters.filter((f) => f.t < 1.25);
    b.beams = b.beams.filter((beam) => beam.t < 0.7);
  }
  if (state.banner) state.banner.t += dt;
  render(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
