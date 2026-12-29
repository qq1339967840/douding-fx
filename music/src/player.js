// 三段音乐共用一个可重入的播放通道。媒体数据由 pack.mjs 写入 index.js。
export const tracks = Object.freeze({
  shop: Object.freeze({ title: '露珠铺子', bpm: 106, bars: 12, frames: 1304151 }),
  battle: Object.freeze({ title: '萤火巡游', bpm: 126, bars: 20, frames: 1828571 }),
  boss: Object.freeze({ title: '甲壳夜行曲', bpm: 144, bars: 20, frames: 1600000 }),
})

const MASTER_RATE = 48000
const GUARD_SECONDS = 0.144
const GAIN = 0.48
const FADE = 0.30

// Decode only on first use. The embedded MP3s have a cyclic prefix and suffix,
// so decoder delay or padding never reaches the seam, even after resampling.
export async function decodeLoop(context, id) {
  if (!Object.hasOwn(tracks, id)) throw new RangeError('未知音乐 ' + id)
  const data = atob(encoded[id])
  const bytes = new Uint8Array(data.length)
  for (let i = 0; i < bytes.length; i++) bytes[i] = data.charCodeAt(i)
  const raw = await context.decodeAudioData(bytes.buffer)
  const n = Math.round(raw.sampleRate * tracks[id].frames / MASTER_RATE)
  const start = Math.round(GUARD_SECONDS * raw.sampleRate)
  const fade = Math.round(0.014 * raw.sampleRate)
  if (raw.length < start + n + fade) throw new Error('音乐长度异常 ' + id)
  const loop = context.createBuffer(raw.numberOfChannels, n, raw.sampleRate)
  for (let channel = 0; channel < raw.numberOfChannels; channel++) {
    const src = raw.getChannelData(channel)
    const dst = loop.getChannelData(channel)
    dst.set(src.subarray(start, start + n))
    // MP3's overlapping transforms can make two copies of a beat differ slightly.
    for (let i = 0; i < fade; i++) {
      const w = 0.5 - 0.5 * Math.cos(Math.PI * i / (fade - 1))
      dst[i] = dst[i] * w + src[start + n + i] * (1 - w)
    }
  }
  return loop
}

/**
 * Inject AudioContext and a bus. The host owns context lifetime and unlock.
 * Calling play with the current cue is a no-op, including while decoding.
 */
export function createMusic(context, destination = context.destination) {
  const master = context.createGain()
  master.gain.value = GAIN
  master.connect(destination)
  const buffers = new Map()
  const voices = new Set()
  let active = null
  let requested = null
  let disposed = false
  let request = 0
  let pending = Promise.resolve(false)

  function preload(id) {
    if (disposed) return Promise.resolve(null)
    if (!Object.hasOwn(tracks, id)) return Promise.reject(new RangeError('未知音乐 ' + id))
    if (!buffers.has(id)) {
      const loading = decodeLoop(context, id).catch(error => {
        buffers.delete(id)
        throw error
      })
      buffers.set(id, loading)
    }
    return buffers.get(id)
  }

  function fadeOut(seconds) {
    if (!active) return
    const { source, gain, started, attack } = active
    active = null
    const now = context.currentTime
    const amount = Math.min(1, Math.max(0, (now - started) / attack))
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(amount, now)
    gain.gain.linearRampToValueAtTime(0, now + seconds)
    source.stop(now + seconds + 0.01)
  }

  function play(id) {
    if (disposed) return Promise.resolve(false)
    if (!Object.hasOwn(tracks, id)) return Promise.resolve(false)
    if (requested === id) return pending
    requested = id
    const token = ++request
    pending = preload(id).then(buffer => {
      if (token !== request || disposed || context.state === 'closed') return false
      if (active?.id === id) return true
      const attack = active ? FADE : 0.06
      const gain = context.createGain()
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(gain)
      gain.connect(master)
      const started = context.currentTime
      gain.gain.setValueAtTime(0, started)
      gain.gain.linearRampToValueAtTime(1, started + attack)
      const voice = { id, source, gain, started, attack }
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
        voices.delete(voice)
      }
      source.start(started)
      fadeOut(FADE)
      voices.add(voice)
      active = voice
      return true
    }).catch(() => {
      if (token === request) requested = null
      return false
    })
    return pending
  }

  function stop() {
    request++
    requested = null
    fadeOut(0.12)
  }

  function setVolume(value) {
    if (disposed || !Number.isFinite(value)) return
    const target = Math.min(1, Math.max(0, value))
    master.gain.setTargetAtTime(target, context.currentTime, 0.015)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    request++
    active = null
    requested = null
    pending = Promise.resolve(false)
    buffers.clear()
    for (const { source, gain } of voices) {
      source.onended = null
      source.stop()
      source.disconnect()
      gain.disconnect()
    }
    voices.clear()
    master.disconnect()
  }

  return { play, preload, stop, setVolume, dispose }
}

// @embedded-tracks
