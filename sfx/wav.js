/** Convert a mono float buffer to a little-endian PCM16 WAV, without any DOM or Node dependency. */
export function encodeWav(samples, sampleRate = 48000, { rate = 1, gain = 1 } = {}) {
  if (!(samples instanceof Float32Array) || !samples.length) throw new TypeError('Expected a non-empty Float32Array')
  if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000) throw new RangeError('Invalid sample rate')
  if (!Number.isFinite(rate) || rate < .5 || rate > 2) throw new RangeError('Invalid playback rate')
  if (!Number.isFinite(gain) || gain < 0 || gain > 1) throw new RangeError('Invalid gain')
  const length = Math.ceil(samples.length / rate)
  const bytes = new Uint8Array(44 + length * 2), view = new DataView(bytes.buffer)
  const tag = (at, text) => {
    for (let i = 0; i < text.length; i++) bytes[at + i] = text.charCodeAt(i)
  }
  tag(0, 'RIFF')
  view.setUint32(4, bytes.length - 8, true)
  tag(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, length * 2, true)
  for (let i = 0; i < length; i++) {
    const at = i * rate, left = Math.floor(at), mix = at - left
    const v = ((1 - mix) * samples[left] + mix * (samples[left + 1] || 0)) * gain
    if (!Number.isFinite(v)) throw new RangeError('Invalid PCM sample')
    view.setInt16(44 + i * 2, Math.round(32767 * Math.min(1, Math.max(-1, v))), true)
  }
  return bytes
}
