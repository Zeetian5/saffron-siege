// audio.js — tiny WebAudio bleeps (no assets). Created lazily on first
// user gesture; M toggles mute. Every call is safe before init.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.09, type = 'triangle', vol = 0.12, slide = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  select: () => tone(660, 0.06, 'triangle', 0.08),
  move: () => tone(440, 0.07, 'sine', 0.08, 120),
  hit: () => { tone(180, 0.12, 'square', 0.1, -80); tone(720, 0.05, 'triangle', 0.06); },
  crit: () => { tone(980, 0.14, 'square', 0.1, 500); },
  miss: () => tone(300, 0.1, 'sine', 0.07, -140),
  heal: () => { tone(523, 0.1, 'sine', 0.09); setTimeout(() => tone(784, 0.12, 'sine', 0.09), 70); },
  boom: () => tone(90, 0.32, 'sawtooth', 0.16, -50),
  ability: () => tone(880, 0.16, 'triangle', 0.1, 440),
  turn: () => { tone(392, 0.09, 'triangle', 0.09); setTimeout(() => tone(587, 0.11, 'triangle', 0.09), 80); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.11), i * 110)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.1), i * 130)),
};
