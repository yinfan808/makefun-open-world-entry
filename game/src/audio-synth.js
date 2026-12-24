// Tiny WebAudio synth: no audio files. A soft plucked scale for pickups, a
// bell for Pinewatch and the beacon, watery blips for sailing, and a gentle
// generative harp loop while you explore. Starts on first input (autoplay
// rules), toggled with the speaker button or the 0 key.

let ctx = null, master = null, muted = false, harpTimer = 0;
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur = 0.35, type = 'sine', gain = 0.16, slideTo = null) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  pickup(n = 0) { tone(SCALE[n % SCALE.length] * 2, 0.4, 'triangle', 0.18); tone(SCALE[n % SCALE.length] * 3, 0.25, 'sine', 0.07); },
  coin() { tone(1318.5, 0.14, 'square', 0.05); setTimeout(() => tone(1760, 0.3, 'square', 0.05), 70); },
  bell() { for (const f of [196, 392, 587.33, 783.99]) tone(f, 2.6, 'sine', f < 300 ? 0.22 : 0.08); },
  swing() { tone(720, 0.16, 'sawtooth', 0.045, 180); },
  hit() { tone(160, 0.2, 'square', 0.12, 70); },
  hurt() { tone(330, 0.3, 'sawtooth', 0.1, 140); },
  splash() { tone(420, 0.35, 'sine', 0.09, 130); },
  quest() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => tone(f, 0.7, 'triangle', 0.16), i * 130)); },
  discover() { [392, 523.25, 659.25].forEach((f, i) => setTimeout(() => tone(f, 0.8, 'sine', 0.13), i * 110)); },
};

export function updateHarp(dt, exploring) {
  if (!ctx || muted || !exploring) return;
  harpTimer -= dt;
  if (harpTimer <= 0) {
    harpTimer = 1.6 + Math.random() * 2.2;
    const note = SCALE[Math.floor(Math.random() * SCALE.length)];
    tone(note, 1.8, 'triangle', 0.045);
    if (Math.random() < 0.4) setTimeout(() => tone(note * 1.5, 1.5, 'sine', 0.03), 320);
  }
}

export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
