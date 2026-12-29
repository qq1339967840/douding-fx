// Garden foley. The DSP also runs under Node, without an AudioContext or audio files.
// Layer = [timbre, start ms, duration ms, start Hz, end Hz, level, attack ms, decay].
const patches = {
  shot: [35, 0.31, [
    ['wood', 0, 68, 810, 236, .84, .5, 1.8],
    ['dust', 0, 21, 3900, 1300, .72, .35, 1.8],
    ['sine', 3, 79, 310, 145, .56, 1, 2],
  ]],
  slash: [58, 0.40, [
    ['dust', 0, 128, 680, 6010, 1.15, 41, 1.4],
    ['dust', 38, 130, 3900, 410, .8, 5, 1.9],
    ['sine', 29, 110, 500, 110, .41, 16, 2.6],
  ]],
  hit: [32, 0.45, [
    ['dust', 0, 40, 4200, 520, 1.34, .25, 2.6],
    ['wood', 0, 89, 345, 71, 1.02, .5, 2.7],
    ['sine', 2, 81, 740, 176, .41, .4, 3.8],
    ['dust', 13, 60, 1250, 510, .71, .4, 2.8],
  ]],
  crit: [62, 0.58, [
    ['wood', 0, 170, 285, 47, 1, .3, 2.6],
    ['dust', 0, 70, 6800, 670, 1.15, .4, 2.8],
    ['sine', 5, 212, 1670, 1430, .32, .5, 3.5],
    ['sine', 6, 116, 2740, 2397, .21, .4, 3],
    ['dust', 26, 86, 3800, 670, .7, 1, 2.8],
  ]],
  hurt: [115, 0.61, [
    ['wood', 0, 230, 290, 55, .85, 2, 2.1],
    ['wood', 4, 206, 313, 71, .49, 2, 1.7],
    ['dust', 0, 124, 2000, 350, 1.3, .8, 1.8],
    ['sine', 72, 130, 470, 135, .37, 2, 2.6],
  ]],
  kill: [45, 0.4, [
    ['sine', 0, 111, 290, 46, .89, .6, 2.3],
    ['dust', 0, 165, 1400, 360, .93, .6, 2],
    ['wood', 24, 98, 673, 145, .58, 1.2, 3],
    ['sine', 49, 81, 1040, 450, .26, .7, 3],
  ]],
  dash: [100, 0.36, [
    ['dust', 0, 185, 740, 2350, 1.16, 12, 1.85],
    ['sine', 0, 130, 375, 79, .66, 9, 2.9],
    ['dust', 21, 190, 4800, 725, .58, 28, 2.4],
  ]],
  pickup: [72, 0.22, [
    ['sine', 0, 110, 740, 1430, .73, 1.4, 2.1],
    ['sine', 8, 115, 1640, 2160, .18, 1, 2.6],
    ['dust', 0, 22, 3100, 1490, .36, .5, 1.9],
  ]],
  level: [250, 0.4, [
    ['sine', 0, 212, 336, 1220, .75, 2, 1.9],
    ['dust', 0, 275, 1100, 6210, .4, 85, 1.4],
    ['sine', 116, 480, 1476, 1490, .44, 2.1, 3.1],
    ['sine', 117, 316, 2206, 2235, .26, 2, 2.4],
  ]],
  buy: [80, 0.3, [
    ['wood', 0, 85, 520, 327, .61, .5, 2.5],
    ['sine', 34, 239, 1220, 1265, .52, .8, 2.9],
    ['sine', 34, 162, 2030, 2071, .24, .7, 2.8],
    ['dust', 37, 74, 5470, 1530, .5, .6, 3.5],
  ]],
  click: [28, 0.22, [
    ['wood', 0, 46, 660, 390, .8, .5, 2],
    ['dust', 0, 21, 2700, 1180, .62, .3, 2.5],
    ['sine', 1, 31, 1850, 1050, .18, .5, 3],
  ]],
  warn: [160, 0.39, [
    ['wood', 0, 116, 570, 503, .66, 3, 1.5],
    ['sine', 0, 98, 1140, 1007, .34, 3, 1.6],
    ['wood', 143, 144, 570, 503, .66, 3, 1.7],
    ['sine', 143, 124, 1140, 1007, .34, 3, 1.7],
  ]],
  boss: [500, 0.65, [
    ['dust', 0, 600, 200, 1550, .93, 128, 2.6],
    ['wood', 0, 762, 87, 42, .79, 42, 1.6],
    ['wood', 61, 563, 119, 61, .53, 49, 1.9],
    ['dust', 163, 466, 2380, 240, 1.14, 2, 2.1],
    ['sine', 163, 731, 173, 49, 1.06, 1.2, 2.6],
  ]],
  victory: [450, 0.48, [
    ['dust', 0, 632, 680, 6100, .76, 155, 2.1],
    ['sine', 0, 304, 224, 915, .52, 5, 1.8],
    ['sine', 162, 850, 873, 889, .66, 2, 2.55],
    ['sine', 164, 718, 1310, 1330, .36, 2.3, 2.1],
    ['sine', 165, 596, 2200, 2225, .23, 1.9, 2.4],
    ['dust', 173, 495, 5360, 1650, .36, 2, 2.9],
  ]],
  defeat: [450, 0.46, [
    ['wood', 0, 497, 362, 87, .66, 6, 1.75],
    ['sine', 0, 532, 372, 78, .45, 6, 1.76],
    ['dust', 0, 528, 1820, 308, .49, 68, 1.72],
    ['sine', 272, 640, 114, 37, .94, 3, 2.6],
    ['dust', 272, 481, 950, 190, .82, .9, 1.9],
  ]],
  heal: [140, 0.34, [
    ['sine', 0, 284, 374, 663, .83, 8, 1.9],
    ['sine', 4, 243, 749, 1325, .35, 10, 2.6],
    ['dust', 43, 321, 530, 3760, .34, 46, 1.4],
    ['sine', 103, 338, 993, 1170, .35, 5, 3.2],
  ]],
  enemyShot: [116, 0.26, [
    ['dust', 0, 108, 1520, 320, .74, 11, 2.1],
    ['wood', 8, 138, 383, 89, .84, 1, 1.6],
    ['wood', 9, 125, 454, 96, .55, 1, 1.7],
  ]],
  spawn: [246, 0.22, [
    ['dust', 0, 223, 413, 1871, 1, 36, 1.5],
    ['sine', 44, 126, 146, 307, .43, 5, 2.3],
    ['dust', 82, 178, 2716, 789, .61, 5, 1.5],
  ]],
}

export const sfxIds = Object.freeze(Object.keys(patches))
const bound = (v, lo, hi, fallback) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback

/** Deterministic mono synthesis, independent of browser and wall-clock time. */
export function renderSfx(id, sampleRate = 48000) {
  if (!sfxIds.includes(id)) throw new RangeError('Unknown sound: ' + id)
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000) {
    throw new RangeError('Sample rate must be an integer between 8000 and 192000')
  }
  const [, peak, layers] = patches[id]
  const samples = (ms) => Math.round(ms * sampleRate / 1000)
  const pcm = new Float32Array(Math.max(...layers.map(([, t, d]) => samples(t) + samples(d))))
  let seed = 197613 + sfxIds.indexOf(id)
  for (const [kind, start, duration, f0, f1, level, attack, decay] of layers) {
    const n = samples(duration), offset = samples(start), rise = samples(attack)
    const step = (f1 / f0) ** (1 / n)
    let phase = 0, hz = f0, lp = 0, low = 0
    for (let i = 0; i < n; i++) {
      const env = i < rise ? i / rise : ((n - 1 - i) / (n - 1 - rise)) ** decay
      const omega = 2 * Math.PI * Math.min(.42, hz / sampleRate)
      let v
      if (kind === 'dust') {
        seed = Math.imul(seed, 1664525) + 1013904223 | 0
        lp += (seed / 2147483648 - lp) * (1 - Math.exp(-omega * 1.6))
        low += (lp - low) * (1 - Math.exp(-omega * .42))
        v = (lp - low) * 2.5
      } else {
        v = Math.sin(phase)
        if (kind === 'wood' && omega < .93) v += .31 * Math.sin(phase * 2.017) + .17 * Math.sin(phase * 2.95)
        phase += omega
      }
      pcm[offset + i] += v * level * env
      hz *= step
    }
  }
  let max = 1e-8, prev = 0, high = 0
  const pole = Math.exp(-2 * Math.PI * 28 / sampleRate)
  for (let i = 0; i < pcm.length; i++) {
    high = pole * high + pcm[i] - prev
    prev = pcm[i]
    pcm[i] = Math.tanh(high * 1.1) * Math.min(1, (pcm.length - i - 1) / samples(4))
    max = Math.max(max, Math.abs(pcm[i]))
  }
  for (let i = 0; i < pcm.length; i++) pcm[i] *= peak / max
  return pcm
}

// Leave headroom for music when several hits are emitted in the same frame.
// The quarter-gain input maps [-4,4] onto WaveShaper's [-1,1] input range.
function createMix(ctx, output) {
  if (!ctx.createWaveShaper) return { input: output, dispose() {} }
  const input = ctx.createGain(), softClip = ctx.createWaveShaper()
  const curve = new Float32Array(4097)
  const knee = .56, margin = .28
  for (let i = 0; i < curve.length; i++) {
    const x = (i - 2048) / 512, a = Math.abs(x)
    curve[i] = a <= knee ? x : Math.sign(x) * (knee + margin * Math.tanh((a - knee) / margin))
  }
  input.gain.value = .25
  softClip.curve = curve
  input.connect(softClip)
  softClip.connect(output)
  return { input, dispose() { input.disconnect(); softClip.disconnect() } }
}

/** Use one context shared with music. This library never resumes or closes it. */
export function createSfx(ctx, { destination = ctx.destination, volume = .8 } = {}) {
  const bus = ctx.createGain(), cache = new Map(), active = new Set(), last = new Map()
  const mix = createMix(ctx, bus)
  let disposed = false, serial = 0
  bus.gain.value = bound(volume, 0, 1, .8)
  bus.connect(destination)
  function setVolume(v) {
    if (!disposed) bus.gain.setTargetAtTime(bound(v, 0, 1, 0), ctx.currentTime, .012)
  }
  function bufferFor(id) {
    if (!cache.has(id)) {
      const rate = Math.min(48000, Math.max(8000, ctx.sampleRate))
      const data = renderSfx(id, rate), buffer = ctx.createBuffer(1, data.length, rate)
      buffer.getChannelData(0).set(data)
      cache.set(id, buffer)
    }
    return cache.get(id)
  }
  function play(id, { gain = 1, pan = 0, rate = 1 } = {}) {
    if (disposed || ctx.state === 'closed' || !sfxIds.includes(id)) return false
    const now = ctx.currentTime
    if (now - (last.get(id) ?? -Infinity) < patches[id][0] / 1000) return false
    if (active.size >= 16 && patches[id][0] < 100) return false
    if (active.size >= 20) return false
    const source = ctx.createBufferSource(), amp = ctx.createGain()
    const panner = pan && ctx.createStereoPanner ? ctx.createStereoPanner() : null
    source.buffer = bufferFor(id)
    const jitter = patches[id][0] < 90 ? [1, .979, 1.031, .993, 1.022][serial++ % 5] : 1
    source.playbackRate.value = bound(rate, .5, 2, 1) * jitter
    amp.gain.value = bound(gain, 0, 1, 1) / Math.sqrt(1 + active.size * .21)
    source.connect(amp)
    if (panner) {
      panner.pan.value = bound(pan, -1, 1, 0)
      amp.connect(panner)
      panner.connect(mix.input)
    } else amp.connect(mix.input)
    source.onended = () => {
      active.delete(source)
      source.disconnect()
      amp.disconnect()
      panner?.disconnect()
    }
    last.set(id, now)
    active.add(source)
    source.start()
    return true
  }
  function stopAll() {
    for (const src of active) src.stop()
    active.clear()
    last.clear()
  }
  function dispose() {
    if (disposed) return
    stopAll()
    mix.dispose()
    bus.disconnect()
    cache.clear()
    disposed = true
  }
  return { play, setVolume, stopAll, dispose }
}
