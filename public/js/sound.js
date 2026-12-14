// All effects are synthesised, so there are no audio files to ship.
let ctx;
let muted = localStorage.getItem('muted') === '1';

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('muted', muted ? '1' : '0');
  return muted;
}

// Phones only allow audio after a touch.
addEventListener('pointerdown', () => {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
});

function tone(freq, start, length, type = 'sine', gain = 0.18, endFreq) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + start;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + length);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + length);
}

const effects = {
  bid: () => {
    tone(660, 0, 0.09, 'triangle');
    tone(990, 0.07, 0.14, 'triangle');
  },
  tick: () => tone(1200, 0, 0.05, 'square', 0.05),
  sold: () => {
    // gavel, then a small fanfare
    tone(180, 0, 0.15, 'square', 0.35, 60);
    tone(180, 0.18, 0.2, 'square', 0.35, 60);
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45 + i * 0.09, 0.3, 'triangle'));
  },
  unsold: () => {
    tone(330, 0, 0.25, 'sawtooth', 0.1);
    tone(220, 0.22, 0.45, 'sawtooth', 0.1);
  },
  player: () => {
    tone(392, 0, 0.12);
    tone(587, 0.1, 0.25);
  },
  rtm: () => [880, 660, 880, 660].forEach((f, i) => tone(f, i * 0.12, 0.1, 'square', 0.08)),
};

export function play(name) {
  if (!muted && ctx?.state === 'running') effects[name]?.();
}
