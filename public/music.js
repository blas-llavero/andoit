// Música de fondo compuesta por código mientras suena (CC0): no hay archivos ni derechos de terceros.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const TRACKS = {
  // Cada compás: acorde (notas MIDI de grave a agudo). pattern: índice del acorde en cada corchea; null = silencio.
  breeze: { bpm: 66, pad: .05, pluck: .30, bell: .04, chords: [[50, 57, 62, 66, 69, 74], [47, 54, 62, 66, 69, 71], [43, 55, 59, 62, 66, 71], [45, 52, 57, 61, 64, 69], [50, 57, 62, 66, 69, 76], [42, 54, 57, 61, 64, 69], [43, 50, 59, 62, 67, 71], [45, 57, 61, 64, 67, 71]],
    pattern: [0, 2, 3, 4, 5, 4, 3, 2], scale: [62, 64, 66, 69, 71, 74, 76, 78] },
  sunset: { bpm: 54, pad: .085, pluck: .16, bell: .10, chords: [[45, 52, 57, 60, 64, 67], [41, 53, 57, 60, 64, 69], [48, 55, 60, 64, 67, 71], [43, 50, 59, 62, 67, 69], [50, 57, 60, 65, 69, 72], [40, 52, 56, 59, 64, 68]],
    pattern: [0, null, 2, null, 4, null, 3, null], scale: [64, 67, 69, 72, 74, 76, 79] },
  marina: { bpm: 84, beats: 6, pad: .035, pluck: .32, bell: .03, chords: [[45, 52, 57, 60, 64, 69], [43, 50, 55, 59, 62, 67], [41, 48, 53, 57, 60, 65], [40, 52, 56, 59, 64, 68], [45, 52, 57, 60, 64, 72], [50, 57, 62, 65, 69, 74], [40, 47, 56, 59, 62, 68], [45, 52, 57, 60, 64, 69]],
    pattern: [0, 3, 4, 5, 4, 3], scale: [64, 65, 68, 69, 71, 72, 76] }
};
export const TRACK_IDS = Object.keys(TRACKS);

export class Score {
  constructor(ctx, out) {
    this.ctx = ctx; this.cache = new Map();
    this.dry = ctx.createGain(); this.wet = ctx.createGain(); this.dry.gain.value = .8; this.wet.gain.value = .55;
    const n = Math.floor(ctx.sampleRate * 2.8), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += (Math.random() * 2 - 1 - y) * (.55 - .45 * t); d[i] = y * (1 - t) ** 2.6; } }
    const rev = ctx.createConvolver(); rev.buffer = ir; this.dry.connect(out); this.wet.connect(rev); rev.connect(out);
  }
  guitar(m) { // cuerda pulsada: Karplus-Strong
    if (this.cache.has(m)) return this.cache.get(m);
    const sr = this.ctx.sampleRate, n = Math.floor(sr * 2.6), b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0), P = sr / hz(m) - .5, N = Math.floor(P), fr = P - N, ex = new Float32Array(N + 2);
    let y = 0; for (let i = 0; i < N; i++) { y += (Math.random() * 2 - 1 - y) * .42; ex[i] = y; } // púa blanda
    const pick = Math.floor(N * .22); for (let i = 0; i < n; i++) { let v = i < N ? ex[i] - (i >= pick ? ex[i - pick] * .8 : 0) : 0; if (i > N + 1) { const a = d[i - N], c = d[i - N - 1], e = d[i - N - 2]; v += .9965 * (.5 * (a * (1 - fr) + c * fr) + .5 * (c * (1 - fr) + e * fr)); } d[i] = v; }
    let mx = 0; for (const v of d) mx = Math.max(mx, Math.abs(v)); for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (sr * .4)) / mx;
    this.cache.set(m, b); return b;
  }
  send(node, pan, wet) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(this.dry); const g = this.ctx.createGain(); g.gain.value = wet; p.connect(g); g.connect(this.wet); }
  pluck(m, t, v, pan) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.guitar(m); g.gain.value = v; s.connect(g); this.send(g, pan, .5); s.start(t); }
  tone(m, t, len, v, type, attack, wet, pan) {
    const g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(6000, hz(m) * 3.2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.setTargetAtTime(0, t + Math.max(attack, len * .6), len * .28);
    for (const det of [-5, 5]) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + len * 2.2); }
    f.connect(g); this.send(g, pan, wet);
  }
  // Programa un compás y devuelve su duración. Pequeñas variaciones evitan que se note la repetición.
  bar(id, k, t) {
    const T = TRACKS[id], e = 30 / T.bpm, n = T.pattern.length, ch = T.chords[k % T.chords.length], R = Math.random, soft = .75 + .25 * Math.sin(k * .7);
    T.pattern.forEach((p, i) => { if (p === null || (i && R() < .10)) return; const q = R() < .14 ? Math.min(5, p + 1) : p; this.pluck(ch[q], t + i * e + R() * .018, T.pluck * soft * (i ? .55 + R() * .25 : .95), (i % 2 ? .28 : -.22)); });
    for (const m of ch.slice(1, 5)) this.tone(m, t, n * e * 1.15, T.pad * .5, 'triangle', n * e * .35, .9, (m % 5 - 2) * .2);
    if (k % 4 !== 3) for (let i = 0; i < 3; i++) if (R() < .5) { const s = T.scale[Math.floor(R() * T.scale.length)]; if (!ch.some((c) => (((s - c) % 12) + 12) % 12 === 1)) this.tone(s + 12, t + Math.floor(R() * n) * e, 1.8, T.bell, 'sine', .012, 1.1, R() - .5); }
    return n * e;
  }
}
export class Music {
  constructor() { this.cur = null; this.vol = .35; this.sea = 0; }
  boot() {
    if (this.ctx) return; const c = this.ctx = new AudioContext(), lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6;
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(lim); lim.connect(c.destination);
    // Rumor del mar: ruido filtrado que sube y baja despacio.
    const n = c.sampleRate * 6, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * .09; d[i] = y * 2.4; } for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[n - 4000 + i] * (1 - i / 4000); }
    const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / c.sampleRate; this.seaGain = c.createGain(); this.seaGain.gain.value = 0;
    const sw = c.createGain(); sw.gain.value = .5; for (const [f, a] of [[.095, .28], [.151, .17]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g); g.connect(sw.gain); o.start(); }
    s.connect(sw); sw.connect(this.seaGain); this.seaGain.connect(lim); s.start();
  }
  // id: pista propia, o la dirección de un archivo de audio del usuario.
  set({ on, id, vol, sea }) {
    this.want = { on, id, vol, sea }; if (!this.ctx) return;
    const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(on ? vol * 3 : 0, t, .3); this.seaGain.gain.setTargetAtTime(sea, t, .8);
    if (this.file) this.file.volume = on ? vol : 0;
    const next = on ? id : null; if (next === this.cur) return; this.cur = next; clearInterval(this.timer); this.bus?.gain.setTargetAtTime(0, t, .5); if (this.file) { this.file.pause(); this.file = null; }
    if (!next) return;
    if (!TRACKS[next]) { this.file = Object.assign(new Audio(next), { loop: true, volume: vol }); this.file.play().catch(() => {}); return; }
    this.bus = this.ctx.createGain(); this.bus.connect(this.master); const sc = new Score(this.ctx, this.bus); let k = 0, at = t + .15;
    const fill = () => { if (at < this.ctx.currentTime) at = this.ctx.currentTime + .1; while (at < this.ctx.currentTime + 4) at += sc.bar(next, k++, at); }; fill(); this.timer = setInterval(fill, 700);
  }
  resume() { this.boot(); this.ctx.resume(); if (this.want) this.set(this.want); }
  pause() { this.ctx?.suspend(); this.file?.pause(); }
}
