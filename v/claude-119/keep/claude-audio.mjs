// Every sound is made here, from the way strings, a frame and a crowd really ring. Nothing to download.
let ctx, out, hiss, clock = -1, seenAt = 0
// An iPhone has its own idea of what a web page may play. Unless it is told this is playback, the ring switch silences the whole game.
const claim = () => { try { const a = navigator.audioSession; if (a && a.type !== 'playback') a.type = 'playback' } catch {} }
// After a call, a lock or another app, the phone can say it is playing while its clock stands still. Then only a new one makes a sound.
function stuck() {
  const t = performance.now()
  if (!ctx || t - seenAt < 700) return false
  const dead = ctx.state === 'closed' || (clock >= 0 && ctx.currentTime === clock)
  clock = ctx.currentTime; seenAt = t
  return dead
}
export const audio = { on: true, floor: 'hard' }
export function wake() {
  try {
    claim()
    if (stuck()) { try { ctx.close() } catch {} ctx = null; clock = -1; room = hands = babble = null; asked = 0 }
    if (!ctx) {
      ctx = audio.ctx = new AudioContext()
      out = ctx.createGain()
      out.gain.value = 0.9
      // Several at once squeeze together instead of tearing.
      const hold = ctx.createDynamicsCompressor()
      hold.threshold.value = -14; hold.knee.value = 10; hold.ratio.value = 5; hold.attack.value = 0.002; hold.release.value = 0.12
      out.connect(hold).connect(ctx.destination)
      try { globalThis.tennisApp?.meter?.(ctx, out) } catch {} // the app listens to itself while it is being tested
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    if (!warmed) { warmed = true; warm() }
  } catch {}
}
// The racket sounds take a moment to work out, so they are all made in the gaps before the first ball, one at a time.
let warmed = false, hushed = false
function warm() {
  const jobs = [...['perfect', 'good', 'soft'].flatMap((q) => ['drive', 'serve', 'slice', 'lob'].map((kind) => ['hit', { q, kind }])), ['hit', { q: 'good', kind: 'drive', volley: true }], ['hit', { shank: true }], ['hit', { signature: 'omega' }], ...['sinner', 'kyrgios', 'alcaraz', 'nadal', 'federer', 'djokovic', 'mannarino'].map((id) => ['his', { id }]), ['his', { id: 'sinner', cut: true }], ['bounce'], ['net']]
  const next = () => { const j = jobs.shift(); if (!j) return; hushed = true; try { sounds[j[0]](j[1]) } catch {} hushed = false; setTimeout(next, 25) }
  setTimeout(next, 60)
}
function tone(f, to, len, vol, type = 'square', wait = 0) {
  if (hushed) return
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + wait
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0008, t + len)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + len + 0.01)
}
function noise(len, vol, freq, q = 0.8, wait = 0, swell = 0) {
  if (hushed) return
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + wait
  s.buffer = hiss
  s.loop = true
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  g.gain.setValueAtTime(swell ? 0.001 : vol, t)
  if (swell) g.gain.linearRampToValueAtTime(vol, t + swell)
  g.gain.exponentialRampToValueAtTime(0.0008, t + len)
  s.connect(f).connect(g).connect(out)
  s.start(t, Math.random() * 0.4)
  s.stop(t + len + 0.01)
}
// Two dozen people talking at once, none of them making sense. Made once, then looped.
let babble, room, asked = 0
function voices() {
  const R = 12000, n = R * 5, b = ctx.createBuffer(1, n, R), d = b.getChannelData(0)
  for (let v = 0; v < 24; v++) {
    const f = 95 + Math.random() * 150, rate = 3 + Math.random() * 2.5, at = Math.random() * 9, form = 380 + Math.random() * 500
    let y = 0
    for (let i = 0; i < n; i++) {
      const t = i / R, say = Math.max(0, Math.sin(6.283 * Math.round(rate * 5) / 5 * t + at)) ** 2 * (Math.sin(6.283 * 0.4 * t + at * 3) > -0.3 ? 1 : 0)
      y += (Math.random() * 2 - 1 - y) * 0.3
      if (say > 0.01) d[i] += say * y * 0.03 + say * Math.sin(6.283 * Math.round(form * 5) / 5 * t) * (0.4 + 0.6 * Math.sin(6.283 * Math.round(f * 5) / 5 * t)) * 0.05
    }
  }
  return b
}
// Real hands: hundreds of tiny cracks, thick at first and then in ones and twos.
let hands
function clap(big) {
  if (!hands) {
    const R = 22050, n = R * 3
    hands = ctx.createBuffer(1, n, R)
    const d = hands.getChannelData(0)
    for (let k = 0; k < 520; k++) {
      const at = Math.floor(Math.random() ** 1.5 * (n - 900)), loud = 0.25 + Math.random() * 0.75, dull = 0.25 + Math.random() * 0.5
      let y = 0
      for (let i = 0; i < 500; i++) { y += ((Math.random() * 2 - 1) - y) * dull; d[at + i] += y * loud * Math.exp(-i / 90) }
    }
  }
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, len = 0.7 + big * 2.2
  s.buffer = hands
  s.playbackRate.value = 0.94 + Math.random() * 0.12
  g.gain.setValueAtTime(0.001, t)
  g.gain.linearRampToValueAtTime(0.1 + big * 0.42, t + 0.12)
  g.gain.linearRampToValueAtTime(0.0001, t + len)
  s.connect(g).connect(out)
  s.start(t); s.stop(t + len)
}
// A few thousand people, breath and no notes. Falling for a pity, rising for a surprise.
function ooh(big, up = false) {
  if (hushed) return
  const t = ctx.currentTime, len = 0.7 + big * 0.7
  for (const [f, q, v] of [[430, 2.4, 1], [900, 3, 0.45], [2300, 1.2, 0.12]]) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = hiss; s.loop = true; b.type = 'bandpass'; b.Q.value = q
    b.frequency.setValueAtTime(up ? f * 0.75 : f * 1.15, t); b.frequency.linearRampToValueAtTime(up ? f * 1.35 : f * 0.62, t + len)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((0.16 + big * 0.3) * v, t + len * 0.25); g.gain.linearRampToValueAtTime(0.0001, t + len)
    s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.4); s.stop(t + len)
  }
}
// How loud the stands are, 0 to 1. Called every frame, so it only acts on a change.
export function stands(v) {
  if (!ctx || ctx.state !== 'running') return
  if (!audio.on) v = 0
  if (Math.abs(v - asked) < 0.02 && (v || !asked)) return
  asked = v
  if (!room) {
    const s = ctx.createBufferSource()
    room = ctx.createGain(); room.gain.value = 0
    s.buffer = babble ||= voices(); s.loop = true
    s.connect(room).connect(out); s.start()
  }
  room.gain.setTargetAtTime(v * 1.2, ctx.currentTime, 0.18)
}
const tune = (notes, step, vol = 0.09, type = 'square') => notes.forEach((n, i) => n && tone(440 * 2 ** (n / 12), 440 * 2 ** (n / 12), step * 1.7, vol, type, i * step))
const walkOn = {
  // Not one note out of place.
  sinner: [0.09, [3, 3, 0, 3, 7, 0, 3, 0, 10, 10, 0, 10, 15, 0, 15], [-21, 0, -9, 0, -21, 0, -9, 0, -14, 0, -2, 0, -9, 0, -9]],
  // Turns up behind the beat.
  kyrgios: [0.105, [0, -2, 1, 0, 0, 3, 0, 1, -2, 0, -5, 0, -2, -9], [-21, 0, 0, -21, 0, -18, 0, -16, 0, -15, -14, 0, -21]],
  // Palms and heels.
  alcaraz: [0.075, [7, 8, 10, 8, 7, 5, 7, 0, 8, 7, 5, 4, 5, 4, 2, 0, 7, 0, 7, 7], [-17, 0, 0, -17, 0, 0, -16, 0, 0, -16, 0, 0, -19, 0, -19, 0, -17, 0, -17, -17]],
  // The bull comes in.
  nadal: [0.12, [-5, 0, -5, -5, -4, 0, -2, -4, -5, 0, 7, 0], [-29, -29, 0, -29, -28, 0, -28, 0, -29, 0, -17, 0]],
  // A waltz, with his jacket on.
  federer: [0.115, [3, 7, 10, 15, 0, 14, 12, 0, 10, 7, 0, 10, 15], [-21, 0, 0, -14, 0, 0, -16, 0, 0, -14, 0, 0, -9]],
  // Seven beats to the bar. You are already behind.
  djokovic: [0.085, [-2, 1, 2, 5, 0, 6, 5, 2, 0, 1, -2, 0, 1, 2, -2, 0, -2], [-26, 0, 0, -14, 0, -14, 0, -26, 0, 0, -14, 0, -14, 0, -26, 0, -26]],
  // Somebody left an accordion in the bar.
  // God Save the King, played by somebody lying down.
  tomic: [0.2, [3, 0, 3, 5, 2, 0, 3, 5, 7, 0, 7, 8, 7, 0, 5, 3], [-21, 0, -14, 0, -26, 0, -14, 0, -21, 0, -17, 0, -19, 0, -26, -21], 'triangle'],
  mannarino: [0.14, [6.8, 0, 10.2, 7, 5.8, 0, 3.2, 0, 2.7, 3, 0, -2.2], [-21, -9.2, -9, -26, -9.2, -9, -19, -9, 0, -21], 'triangle'],
}
const sounds = {
  // Your strings: a serve cracks, a slice hisses, a volley punches, a lob is brushed. Mistimed, you hear the frame.
  hit: ({ q, kind, volley, fault, shank, loose, off = 0, signature, run = 1 }) => {
    if (signature) return sounds.huge(signature)
    // Early clacks high off the top of the frame. Late thuds low, off the handle side. Neither one rings.
    if (q === 'soft' || fault || shank) { const k = off < 0 ? 0.62 : 1.25; tone(610 * k, 540 * k, 0.09, 0.17, 'triangle'); tone(233 * k, 150 * k, 0.11, 0.26, 'triangle'); return noise(0.04, 0.26, 900 * k, 1.5) }
    if (loose) { const k = off < 0 ? 0.7 : 1.3; tone(430 * k, 360 * k, 0.06, 0.15, 'triangle'); tone(190 * k, 120, 0.06, 0.16, 'triangle'); return noise(0.03, 0.2, 1000 * k, 1.2) }
    const p = q === 'perfect'
    if (kind === 'serve') { tone(p ? 520 : 380, 90, 0.09, 0.36, 'triangle'); noise(0.09, p ? 0.6 : 0.4, p ? 2300 : 1700); noise(0.3, 0.1, 1200, 0.5, 0.03) }
    else if (kind === 'slice') { tone(300, 170, 0.05, 0.16, 'triangle'); noise(0.22, p ? 0.42 : 0.3, 3600, 0.9) }
    else if (kind === 'lob') { tone(260, 420, 0.1, 0.2, 'triangle'); noise(0.14, 0.22, 1500, 0.7, 0, 0.03) }
    else if (volley) { tone(430, 200, 0.035, 0.34, 'triangle'); noise(0.03, 0.45, 2000) }
    else { tone(p ? 330 : 240, 90, 0.07, 0.3, 'triangle'); noise(0.05, 0.4, p ? 2600 : 1700) }
    // A clean one rings. Each one in a row rings a step higher, and stays at the top.
    if (p) { const k = 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, Math.max(0, run - 1))] / 12); tone(660, 330, 0.04, 0.08, 'triangle'); tone(1320 * k, 1760 * k, 0.09, k > 1.7 ? 0.05 : 0.07, 'square', 0.02) }
  },
  // The one he is known for. The ground goes first, then the crack comes back off the far stand.
  huge: (id) => {
    sounds.smash(); sounds.boom(); noise(id === 'omega' ? 1.1 : 0.7, 0.3, 700, 0.4, 0.04, 0.05)
  },
  // It is there. A low hum that opens up, under everything else.
  loaded: () => { for (const k of [1, 1.5, 2]) tone(98 * k, 131 * k, 0.55, 0.16 / k, 'triangle'); noise(0.5, 0.14, 900, 0.8, 0, 0.35) },
  // His first serve or his forehand on the way at you: it goes past your ear.
  // Yours, and it was bad: the strings buzz and something goes in your stomach.
  sore: () => { tone(196, 62, 0.34, 0.42, 'sawtooth'); tone(98, 41, 0.42, 0.5, 'sine'); noise(0.12, 0.3, 380, 0.9) },
  lost: () => tone(660, 440, 0.16, 0.09, 'triangle', 0.05),
  // His attack on the way: two knocks as it leaves him, then air that rises until you have to hit it.
  coming: (len) => { tone(880, 880, 0.03, 0.12, 'triangle'); tone(880, 880, 0.03, 0.12, 'triangle', 0.07); [600, 900, 1350, 2000].forEach((f, i) => noise(len / 3, 0.05 + i * 0.025, f, 1.2, i * len / 4.4, len / 8)) },
  // Choosing him: one clean strike, a little higher for each man along the row.
  // Practice: one more done, and the whole thing done.
  step: (i) => { const f = 523 * 2 ** ([0, 4, 7][i % 3] / 12); tone(f, f, 0.09, 0.12, 'triangle', 0.05) },
  pass: () => { [0, 4, 7, 12].forEach((n, i) => tone(523 * 2 ** (n / 12), 523 * 2 ** (n / 12), 0.14, 0.13, 'triangle', 0.05 + i * 0.055)) },
  card: (i = 0) => { const f = 330 * 2 ** ([0, 4, 7, 12][i % 4] / 12); tone(f, 90, 0.07, 0.3, 'triangle'); noise(0.05, 0.36, 2600); tone(f * 2, f * 2, 0.12, 0.09, 'square', 0.03) },
  boom: () => { tone(120, 44, 0.34, 0.45, 'sine'); noise(0.34, 0.3, 1300, 0.6, 0.02, 0.05) },
  // Shut your eyes and you know who is over there. Mannarino's strings are the loosest on tour.
  his: ({ id, hard, cut, bomb }) => {
    if (bomb) sounds.boom()
    const [f, to, len, crack, n] = { sinner: [460, 110, 0.06, 2500, 0.05], kyrgios: [380, 90, 0.05, 1500, 0.04], alcaraz: [310, 80, 0.09, 1900, 0.07], nadal: [240, 130, 0.11, 2900, 0.15], federer: [620, 300, 0.05, 3200, 0.03], djokovic: [400, 200, 0.05, 1200, 0.05], mannarino: [170, 96, 0.17, 420, 0.1], tomic: [270, 90, 0.08, 1300, 0.06] }[id]
    if (cut) { tone(f * 0.8, to, 0.05, 0.12, 'triangle'); return noise(0.2, 0.22, 3000, 0.8) }
    tone(f, to, len * (hard ? 1.7 : 1), hard ? 0.42 : 0.27, 'triangle')
    noise(n * (hard ? 1.8 : 1), hard ? 0.45 : 0.27, crack)
  },
  // Hard courts knock, clay takes the edge off it, grass nearly swallows it. High enough for a phone to play.
  bounce: (v = 1) => ({
    hard: () => { tone(560, 250, 0.05, 0.2 * v, 'triangle'); noise(0.025, 0.16 * v, 2100) },
    clay: () => { tone(360, 150, 0.06, 0.17 * v, 'triangle'); noise(0.1, 0.13 * v, 900, 0.5) },
    grass: () => { tone(290, 140, 0.05, 0.16 * v, 'triangle'); noise(0.05, 0.09 * v, 600, 0.5) },
  })[audio.floor](),
  net: () => { tone(190, 90, 0.09, 0.2, 'triangle'); noise(0.14, 0.2, 1400, 0.6) },
  tell: () => { tone(880, 880, 0.05, 0.12); tone(1174, 1174, 0.08, 0.12, 'square', 0.06) },
  // The Alcaraz forehand. Deep enough to feel, a crack on top, and it whistles all the way over.
  crush: (len = 0.7) => { tone(150, 40, 0.3, 0.5, 'sine'); tone(420, 90, 0.1, 0.4, 'triangle'); noise(0.13, 0.5, 2200, 0.7); [500, 800, 1300, 2100].forEach((f, i) => noise(len / 3, 0.07 + i * 0.03, f, 1.4, 0.06 + i * len / 4.6, len / 8)) },
  // He liked that one.
  danger: () => { tone(392, 370, 0.07, 0.2, 'square'); tone(262, 196, 0.16, 0.24, 'square', 0.07) },
  fake: () => { tone(1174, 1174, 0.05, 0.13); tone(587, 587, 0.1, 0.13, 'square', 0.06) },
  combo: (n) => tone(330 * 2 ** ((n * 2) / 12), 330 * 2 ** ((n * 2) / 12), 0.12, 0.1, 'triangle'),
  smash: () => { tone(220, 40, 0.3, 0.5, 'triangle'); noise(0.22, 0.6, 1500); tone(1760, 2640, 0.14, 0.08, 'square', 0.03) },
  dive: () => { noise(0.32, 0.3, 600, 0.6); tone(300, 90, 0.2, 0.2, 'triangle') },
  squeak: (n = 1) => {
    if (audio.floor === 'clay') { noise(0.42, 0.3 * n, 1500, 0.4, 0, 0.1); return noise(0.3, 0.2 * n, 520, 0.6) }
    if (audio.floor === 'grass') return noise(0.3, 0.2 * n, 850, 0.5, 0, 0.06)
    tone(1500 * n, 2300 * n, 0.07, 0.035, 'sawtooth'); tone(2100 * n, 1300 * n, 0.13, 0.03, 'sawtooth', 0.06); noise(0.24, 0.12, 2600, 1.4)
  },
  tween: () => tune([10, 15, 19, 22], 0.055, 0.12),
  text: () => { tone(988, 988, 0.05, 0.1, 'triangle'); tone(1318, 1318, 0.09, 0.1, 'triangle', 0.07) },
  fire: () => { tune([-2, 3, 7, 10, 15, 19], 0.045, 0.13); noise(0.7, 0.35, 800, 0.5, 0, 0.12) },
  counter: () => tune([3, 7, 10, 15], 0.05, 0.12),
  // big: 0 for a quick point, 1 for one they will talk about on the train.
  win: (big = 0.3) => { tune([3, 7, 10], 0.08); clap(big); if (big > 0.6) noise(1.5, 0.3 * big, 1100, 0.5, 0, 0.2) },
  lose: (big = 0) => { tune([3, 0, -4], 0.12, 0.08); ooh(big); if (big > 0.5) clap(big * 0.5) },
  heart: () => { for (const [w, v] of [[0, 0.42], [0.17, 0.3]]) { tone(240, 88, 0.12, v, 'triangle', w); noise(0.05, v * 0.4, 420, 0.8, w) } },
  gasp: () => ooh(0.8, true),
  game: () => { tune([3, 3, 3, 7, 0, 5, 7, 0, 10, 0, 15], 0.09, 0.12); noise(2.4, 0.26, 1100, 0.5, 0, 0.3); clap(1) },
  out: () => tune([3, 2, 1, 0, -3, 0, -9], 0.14, 0.1, 'triangle'),
  // Two seconds of walk-on music each. A zero is a rest.
  versus: (id) => { const [step, lead, bass, voice] = walkOn[id]; tune(lead, step, voice ? 0.2 : 0.1, voice); tune(bass, step, 0.22, 'triangle') },
  slide: () => noise(0.25, 0.25, 700, 0.6, 0, 0.12),
  pick: () => { tone(660, 660, 0.04, 0.09); tone(990, 990, 0.07, 0.09, 'square', 0.04) },
  move: () => tone(520, 520, 0.03, 0.07),
  toss: () => tone(300, 420, 0.06, 0.05, 'triangle'),
  spin: () => noise(0.5, 0.2, 1800, 1.4, 0, 0.4),
}
export function play(name, arg) {
  if (!ctx || !audio.on || ctx.state !== 'running') return
  sounds[name]?.(arg)
}
