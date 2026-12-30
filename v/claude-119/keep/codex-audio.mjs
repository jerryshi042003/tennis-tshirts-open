// Four square, triangle and noise voices. Nothing to download.
let ctx, out, hiss, impactAt, enabled = true
const active = new Set()
const queued = []
function track(source) {
  active.add(source)
  source.onended = () => active.delete(source)
}
function silence() {
  queued.length = 0
  if (!out) return
  out.gain.value = 0
  for (const source of active) { try { source.stop() } catch { /* Context already closed. */ } }
  active.clear()
  asked = 0
  room = null
}
// WebKit has its own audio session, independent of the native playback category.
// Leave music already playing on the phone alone and release playback on mute.
let claimed = false, check, lastCheck = -Infinity
function session(on) {
  try {
    const route = globalThis.navigator?.audioSession
    if (!route) return
    if (on && !globalThis.tennisApp?.mix) {
      if (route.type !== 'playback') { route.type = 'playback'; claimed = true }
    } else if (claimed) {
      if (route.type === 'playback') route.type = 'auto'
      claimed = false
    }
  } catch { /* Optional browser facility. AudioContext still works without it. */ }
}
let interrupted = false
function cancelCheck() {
  clearTimeout(check)
  check = null
  lastCheck = -Infinity
}
function rest() {
  cancelCheck()
  silence()
  session(false)
  if (ctx?.state === 'running') ctx.suspend?.().catch(()=>{})
}
export const audio = {
  floor: 'hard',
  get on() { return enabled },
  set on(v) {
    enabled = !!v
    if (!enabled) rest()
    else if (ctx) wake()
  }
}
function foreground() {
  if (ctx && enabled && !globalThis.document?.hidden) {
    lastCheck = -Infinity
    wake()
  }
}
function background() {
  // On iOS an old output can stay silent even while its clock advances.
  // Rebind once on return, never on ordinary taps or every focus event.
  if (ctx && (globalThis.tennisApp || globalThis.navigator?.audioSession)) interrupted = true
  rest()
}
globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.hidden) background()
  else foreground()
})
globalThis.addEventListener?.('pagehide',background)
globalThis.addEventListener?.('pageshow',foreground)
globalThis.addEventListener?.('focus',foreground)
const current = c => c === ctx && enabled && !globalThis.document?.hidden
function resume(c) {
  c.resume().then(()=>{ if(current(c)) flush() }).catch(()=>{})
}
// A single retry can also stall. Check the clock again independently of the
// suspend/resume promises, then replace a failed output once, without looping.
function checkClock(c, retry = false) {
  if (!c.suspend || check || (!retry && performance.now()-lastCheck < 1800)) return
  lastCheck = performance.now()
  const start = c.currentTime
  check = setTimeout(()=>{
    check = null
    if (!current(c) || (c.state === 'running' && c.currentTime > start)) return
    if (retry || c.state === 'interrupted' || c.state === 'closed') {
      wake(true)
      return
    }
    if (c.state === 'running') c.suspend().then(()=>{ if(current(c)) resume(c) }).catch(()=>{})
    else resume(c)
    checkClock(c, true)
  }, 300)
}
export function wake(rebind = false) {
  if (!enabled || globalThis.document?.hidden) return
  try {
    session(true)
    const replacing = ctx && (rebind === true || interrupted || ctx.state === 'interrupted' || ctx.state === 'closed')
    if (!ctx || replacing) {
      // Create the new graph before retiring the current one. A denied
      // creation must leave a still-usable context available on the next tap.
      const c = new AudioContext({latencyHint:'interactive'})
      if (ctx) {
        cancelCheck()
        ctx.onstatechange = null
        silence()
        ctx.close?.().catch(()=>{})
      }
      interrupted = false
      ctx = audio.ctx = c
      // Prepare the hit while unlocking audio, outside the contact frame.
      loaded = globalThis.tennisApp?.strike ? null : makeImpact(c)
      out = c.createGain()
      out.gain.value = .5
      out.connect(c.destination)
      hiss = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const d = hiss.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      c.onstatechange = () => {
        if (c !== ctx) return
        if (c.state === 'interrupted') {
          interrupted = true
          silence()
          cancelCheck()
          if (current(c) && rebind !== true) checkClock(c)
        } else if (c.state === 'running' && interrupted) foreground()
        else flush()
      }
      globalThis.tennisApp?.meter?.(c,out)
    }
    if (ctx.state !== 'running') resume(ctx)
    else flush()
    if (rebind !== true) checkClock(ctx)
  } catch {}
}
function flush() {
  if (!enabled || !ctx || ctx.state !== 'running' || globalThis.document?.hidden) return
  if (out.gain.value === 0) out.gain.value = .5
  const now = performance.now()
  for (const cue of queued.splice(0)) if (cue.until >= now) play(cue.name,cue.arg)
}
function tone(f, to, len, vol, type = 'square', wait = 0, pan = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = impactAt + wait
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0008, t + len)
  o.connect(g)
  if (pan && ctx.createStereoPanner) {
    const stereo=ctx.createStereoPanner()
    stereo.pan.value=pan
    g.connect(stereo).connect(out)
  } else g.connect(out)
  o.start(t)
  o.stop(t + len + 0.01)
  track(o)
}
function noise(len, vol, freq, q = 0.8, wait = 0, swell = 0) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = impactAt + wait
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
  track(s)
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
// How loud the stands are, 0 to 1. Called every frame, so it only acts on a change.
export function stands(v) {
  if (!ctx || ctx.state !== 'running') return
  if (!audio.on || globalThis.document?.hidden) v = 0
  if (Math.abs(v - asked) < 0.02 && (v || !asked)) return
  asked = v
  if (!room) {
    const s = ctx.createBufferSource()
    room = ctx.createGain(); room.gain.value = 0
    s.buffer = babble ||= voices(); s.loop = true
    s.connect(room).connect(out); s.start()
    track(s)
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
  mannarino: [0.14, [6.8, 0, 10.2, 7, 5.8, 0, 3.2, 0, 2.7, 3, 0, -2.2], [-21, -9.2, -9, -26, -9.2, -9, -19, -9, 0, -21], 'triangle'],
}
// A cue is earned at contact. A forecast of the next available shot is silent.
export function omegaHit(d) {
  return d?.style==='fonseca' && d.signature===true && d.weapon==='BIG FH LEFT' &&
    d.kind==='drive' && d.q==='perfect' && !d.fault && !d.trick && !d.volley && d.who!=='foe'
}

// A damped frame impulse under a much shorter burst of string vibration.
// The two quieter reflections are made from the same impact. This is one
// buffer, with no pitch sweep, victory note or extra scheduled playback.
function loadedImpact() {
  const source=ctx.createBufferSource()
  source.buffer=loaded ||= makeImpact(ctx)
  source.connect(out)
  source.start(impactAt)
  track(source)
}
let loaded
function makeImpact(context) {
  const rate=context.sampleRate
  const clip=context.createBuffer(1,Math.ceil(rate*.15),rate), d=clip.getChannelData(0)
  let seed=310, fast=0, slow=0, peak=0
  const first=Math.round(rate*.017), second=Math.round(rate*.036)
  for(let i=0;i<d.length;i++){
    const t=i/rate, phase=2*Math.PI*t
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const noise=seed/2147483648-1
    fast+=.68*(noise-fast)
    slow+=.18*(noise-slow)
    const frame=.59*Math.sin(phase*142)*Math.exp(-t*49)+.43*Math.sin(phase*263)*Math.exp(-t*80)
    const strings=.34*Math.sin(phase*521)*Math.exp(-t*105)+.22*Math.sin(phase*873)*Math.exp(-t*145)
    const snap=(fast-slow)*1.55*Math.exp(-t*206)
    const reflection=(i>=first?d[i-first]*.14:0)+(i>=second?d[i-second]*.085:0)
    d[i]=(frame+strings+snap+reflection)*Math.min(1,t*7800,(d.length-i-1)/96)
    peak=Math.max(peak,Math.abs(d[i]))
  }
  // The game master halves this signal. Keep headroom for music and the room.
  for(let i=0;i<d.length;i++) d[i]*=1.24/peak
  return clip
}
const sounds = {
  // A single string pop on contact. Only perfect timing earns the short
  // overtone, including when a signature or a pressure shot also triggers.
  hit: (d) => {
    const { q, kind, volley, fault, signature, weapon } = d
    if (omegaHit(d)) return loadedImpact()
    if (q === 'soft' || fault) {
      // A hollow rim knock. Keep its dry scrape on the same attack.
      tone(182, 70, .079, .22, 'triangle')
      tone(495, 367, .044, .08, 'sine', .006)
      return noise(.058, .25, 780, 1.7)
    }
    const perfect = q === 'perfect'
    // Give a powered serve a sharp crack, the loaded drive a lower thump.
    // Each substitutes for the normal strike, never doubles it.
    if (perfect && signature && kind==='serve' && weapon==='BIG SERVE T') {
      tone(620, 82, .126, .41, 'triangle')
      noise(.073, .57, 3100)
    } else if (kind === 'serve') {
      tone(perfect ? 510 : 380, 90, .09, .35, 'triangle')
      noise(.085, perfect ? .51 : .4, perfect ? 2300 : 1700)
    } else if (kind === 'slice') {
      tone(300, 170, .05, .2, 'triangle')
      noise(.19, perfect ? .37 : .3, 3600, .9)
    } else if (kind === 'lob') {
      tone(260, 420, .1, .24, 'triangle')
      noise(.135, .24, 1500, .7, 0, .018)
    } else if (volley) {
      tone(430, 200, .035, .3, 'triangle')
      noise(.03, .35, 2000)
    } else {
      tone(perfect ? 330 : 240, 90, .07, .3, 'triangle')
      noise(.05, .4, perfect ? 2600 : 1700)
    }
    if (perfect) tone(1320, 1760, .076, .056, 'square', .015)
  },
  // Use one thud and one string sound per incoming stroke. Vary their
  // strength and duration instead of adding tones on top of the attack.
  his: ({ id, hard, cut, volley, pickup, rhythm, heavyPressure, delivery, bigForehand }) => {
    if (bigForehand && id==='alcaraz') {
      tone(315,54,.13,.49,'triangle')
      noise(.036,.57,3500,.95)
      return noise(.185,.22,1470,.7,.021,.043)
    }
    const [f, to, len, crack] = strings[id] || [200, 80, .07, 1300]
    if (volley) {
      tone(f * 1.2, to, pickup ? .068 : .032, pickup ? .16 : .28, 'triangle')
      return noise(.024, pickup ? .11 : .25, crack)
    }
    if (heavyPressure || rhythm === 'rushed') {
      // A bass-heavy crack on the opponent’s contact. Short, high string
      // noise marks the attack. No countdown or extra bounce is scheduled.
      const bite = delivery === 'slice' ? 3900 : delivery === 'kick' ? 2250 : 3180
      tone(185 + f * .1, 65, .117, .43, 'triangle')
      return noise(.043, .53, bite, .86)
    }
    if (cut || delivery === 'slice' || rhythm === 'slice') {
      tone(f, to, .045, .15, 'triangle')
      return noise(.155, .22, 3000)
    }
    if (rhythm === 'heavy' || delivery === 'kick') {
      tone(f * .84, to, .105, .25, 'triangle')
      return noise(.093, .23, 1300, .7, 0, .009)
    }
    if (rhythm === 'flat') {
      tone(f * 1.16, to, .038, .26, 'triangle')
      return noise(.032, .26, Math.max(2050, crack))
    }
    if (rhythm === 'reset') {
      tone(f, to, .077, .17, 'triangle')
      return noise(.048, .14, 950)
    }
    if (hard || rhythm === 'attack') {
      tone(f, to, .072, .29, 'triangle')
      return noise(.05, .29, crack)
    }
    tone(f, to, len, .22, 'triangle')
    noise(len * .65, .22, crack)
  },
  // A quiet low bounce with a higher knock that carries on phone speakers.
  // Alter the decay for spin without a second delayed timing cue.
  bounce: (d = 1) => {
    const v = typeof d === 'number' ? d : d.by === 'me' ? .67 : 1
    const [pitch, length, level] = d.delivery === 'kick' ? [.9, 1.35, 1.1] :
      d.delivery === 'slice' ? [1.12, .72, .9] : rebound[d.rhythm] || [1, 1, 1]
    const volume = v * level
    tone(130 * pitch, 60, .05 * length, .2 * volume, 'triangle')
    if (audio.floor === 'clay') noise(.09 * length, .125 * volume, 900, .55)
    else if (audio.floor === 'grass') noise(.045 * length, .085 * volume, 600, .5)
    else tone(560 * pitch, 250, .04 * length, .095 * volume, 'triangle')
  },
  fake: () => { tone(1174, 1174, 0.05, 0.13); tone(587, 587, 0.1, 0.13, 'square', 0.06) },
  combo: (n) => { tone(330 * 2 ** ((n * 2) / 12), 330 * 2 ** ((n * 2) / 12), 0.09, 0.13); noise(0.05, 0.35, 2200) },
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
  win: () => tune([3, 7, 10], .064, .057, 'triangle'),
  lose: () => tune([3, 0, -4], .084, .045, 'triangle'),
  deciding: last => {
    tone(330, 330, .19, .13, 'triangle')
    tone(last ? 660 : 495, last ? 660 : 495, .21, .115, 'triangle', last ? .07 : 0)
  },
  gasp: () => noise(.15,.06,1200,.5,.01,.04),
  game: () => { tune([3, 3, 3, 7, 0, 5, 7, 0, 10, 0, 15], 0.09, 0.12) },
  out: () => tune([3, 2, 1, 0, -3, 0, -9], 0.14, 0.1, 'triangle'),
  // Two seconds of walk-on music each. A zero is a rest.
  // The first four notes of his walk-on follow the open side of court.
  entry: ({id,side}) => {
    const [step,lead]=walkOn[id]
    lead.slice(0,4).forEach((n,i)=>{
      const pitch=440*2**(n/12)
      if(n) tone(pitch,pitch,step*1.6,.075,'triangle',i*step,side*.58)
    })
  },
  versus: (id) => { const [step, lead, bass, voice] = walkOn[id]; tune(lead, step, voice ? 0.2 : 0.1, voice); tune(bass, step, 0.22, 'triangle') },
  slide: () => noise(0.25, 0.25, 700, 0.6, 0, 0.12),
  pick: () => { tone(660, 660, 0.04, 0.09); tone(990, 990, 0.07, 0.09, 'square', 0.04) },
  roster: i => {
    const hz=330*2**([0,3,5,7,10,12][i]/12)
    tone(hz,105,.058,.18,'triangle')
    noise(.027,.17,2450)
    tone(hz*2,hz*2,.104,.065,'triangle',.012)
  },
  move: () => tone(520, 520, 0.03, 0.07),
  toss: () => tone(300, 420, 0.06, 0.05, 'triangle'),
  spin: () => noise(0.5, 0.2, 1800, 1.4, 0, 0.4),
}
// Attack, end pitch, decay and string noise for each opponent.
const strings = {
  sinner:[380,110,.06,2500], kyrgios:[330,90,.05,1500], alcaraz:[285,80,.09,1900],
  nadal:[240,130,.11,2900], federer:[520,240,.05,3200], djokovic:[350,180,.05,1200],
  mannarino:[120,74,.13,420]
}
const rebound = {
  flat:[1.21,.72,1], heavy:[.85,1.42,1.14], slice:[.94,1.28,.77],
  attack:[1.08,.9,1.08], rushed:[1.29,.86,1.2], reset:[.89,1.14,.8]
}
export function play(name, arg) {
  if (!ctx || !audio.on || globalThis.document?.hidden) return
  if (ctx.state === 'suspended' || ctx.state === 'closed') wake()
  if (ctx.state !== 'running') {
    // Keep first-tap audio while the context wakes. Never replay old
    // impacts over a different ball if a permission or call intervened.
    if (queued.length >= 4) queued.shift()
    const grace = name === 'entry' || name === 'versus' || name === 'pick' ? 180 : 45
    queued.push({ name, arg, until:performance.now() + grace })
    return
  }
  impactAt = ctx.currentTime
  sounds[name]?.(arg)
}
