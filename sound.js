// The sound of the place: breeze, birds by day and crickets by night, the pool, the town far off, and the lift's chime.
// All of it is made here from noise and simple tones, so there is nothing to download, and nothing plays until the visitor asks.
let ctx = null, out = null, hush = null, on = false, layers = null, birdAt = 0, cricketAt = 0, rode = false, state = {};

function noise(seconds, brown) {
  const n = ctx.sampleRate * seconds, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), fade = ctx.sampleRate / 2;
  let p = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { p = (p + 0.02 * w) / 1.02; d[i] = p * 3.5; } else d[i] = w; }
  for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = d[i] * k + d[n - fade + i] * (1 - k); }   // the end runs into the start
  return [b, seconds - 0.5];
}
function layer([buffer, end], type, freq, q, sway) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buffer; s.loop = true; s.loopEnd = end; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
  s.connect(f).connect(g).connect(hush); s.start();
  for (const [hz, depth] of sway) { const o = ctx.createOscillator(), a = ctx.createGain(), v = ctx.createGain(); o.frequency.value = hz; a.gain.value = depth * freq; o.connect(a).connect(f.frequency); o.start(); }
  return g.gain;
}
function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  hush = ctx.createBiquadFilter(); hush.type = "lowpass"; hush.frequency.value = 12000; hush.connect(out);   // behind the windows of a home everything is duller
  const white = noise(7), brown = noise(9, true);
  layers = { wind: layer(brown, "bandpass", 420, 0.5, [[0.07, 0.35], [0.19, 0.2]]), leaves: layer(white, "bandpass", 3200, 0.6, [[0.11, 0.3], [0.31, 0.15]]), town: layer(brown, "bandpass", 210, 0.7, [[0.05, 0.2]]), water: layer(white, "bandpass", 760, 1.6, [[0.43, 0.4], [0.71, 0.3], [1.13, 0.2]]) };
}
const to = (p, v, t = 0.8) => p.setTargetAtTime(v, ctx.currentTime, t);
// one whistle: a tone that slides through the given pitches
function whistle(at, notes, len, loud, pan) {
  const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  if (p.pan) p.pan.value = pan;
  notes.forEach((f, i) => (i ? o.frequency.exponentialRampToValueAtTime(f, at + (len * i) / (notes.length - 1)) : o.frequency.setValueAtTime(f, at)));
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + len * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(p).connect(hush); o.start(at); o.stop(at + len + 0.02);
}
const rnd = (a, b) => a + Math.random() * (b - a);
function bird(loud) {
  const t = ctx.currentTime + 0.05, pan = rnd(-0.9, 0.9), base = rnd(2300, 4300), l = loud * rnd(0.3, 1), kind = Math.random();
  if (kind < 0.4) for (let i = 0, n = 2 + ((Math.random() * 4) | 0); i < n; i++) whistle(t + i * 0.16, [base, base * 1.35, base * 1.1], 0.11, l, pan);          // chirps
  else if (kind < 0.75) { whistle(t, [base * 0.8, base], 0.22, l, pan); whistle(t + 0.3, [base * 1.15, base * 0.85], 0.34, l, pan); }                              // two notes
  else for (let i = 0; i < 9; i++) whistle(t + i * 0.062, [base * (1.1 + 0.02 * i), base * 0.95], 0.05, l * 0.7, pan);                                            // a trill
}
function cricket(loud) { const t = ctx.currentTime + 0.05, f = rnd(4100, 4700), pan = rnd(-0.9, 0.9); for (let i = 0; i < 3; i++) whistle(t + i * 0.045, [f, f * 1.01], 0.035, loud, pan); }
function chime() { const t = ctx.currentTime + 0.05; for (const [d, f] of [[0, 880], [0.28, 659]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.12, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.3); o.connect(g).connect(out); o.start(t + d); o.stop(t + d + 1.4); } }

export const sound = {
  get on() { return on; },
  toggle() {
    if (!ctx) start();
    on = !on; if (on) ctx.resume(); to(out.gain, on && !document.hidden ? 0.8 : 0, 0.35);
    return on;
  },
  // something falls into the pool: a short rush of bubbles, deeper the bigger it is. p: 0.1 to 1.6
  splash(p) {
    if (!on || ctx.state !== "running") return; const t = ctx.currentTime, n = ctx.sampleRate * 0.7, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    for (const [f, q, l, len] of [[1500 - 500 * Math.min(1.4, p), 0.8, 0.10, 0.28 + 0.2 * p], [420, 1.4, 0.13, 0.16 + 0.12 * p]]) { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; k.type = "bandpass"; k.Q.value = q; k.frequency.setValueAtTime(f * 1.5, t); k.frequency.exponentialRampToValueAtTime(f * 0.6, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(l * Math.min(1.3, 0.25 + p), t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(k).connect(g).connect(hush); s.start(t); s.stop(t + len + 0.02); }
  },
  // out: in the open air; night 0 to 1; pool: metres to the pool, if it is near; high: over the site rather than in it; lift: whether a ride is on
  update({ out: open, night, pool, high, lift }) {
    if (rode && !lift && on) chime();
    rode = lift;
    if (!on || ctx.state !== "running") return;
    const now = ctx.currentTime, key = [open, night.toFixed(1), pool === undefined ? "" : pool.toFixed(0), high].join();
    if (state.key !== key) {
      state.key = key;
      to(hush.frequency, open ? 12000 : 480); to(layers.wind, high ? 0.7 : open ? 0.4 : 0.1); to(layers.leaves, open ? (high ? 0.012 : 0.05) : 0.002); to(layers.town, (high ? 0.3 : open ? 0.14 : 0.05) * (1 - 0.5 * night));
      to(layers.water, pool === undefined ? 0 : 0.3 / (1 + (pool / 5) ** 2));
    }
    const l = open ? (high ? 0.02 : 0.05) : 0.03;
    if (now > birdAt) { birdAt = now + rnd(1.2, 6) * (1 + 6 * night); if (night < 0.75) bird(l * (1 - night)); }
    if (now > cricketAt) { cricketAt = now + rnd(0.25, 0.8); if (night > 0.45) cricket(l * 0.35 * (night - 0.35)); }
  },
};
document.addEventListener("visibilitychange", () => { if (ctx && on) to(out.gain, document.hidden ? 0 : 0.8, 0.2); });   // silent while the page is not in front
