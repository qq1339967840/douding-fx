import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { tracks, createMusic } from '../index.js'

const read = name => readFileSync(new URL('../' + name, import.meta.url))
test('player build matches source and includes playable MP3 streams', () => {
  const index = read('index.js').toString().replaceAll('\r\n', '\n')
  const src = read('src/player.js').toString().replaceAll('\r\n', '\n')
  const [pre, post] = src.split('// @embedded-tracks')
  assert.ok(index.includes(pre))
  const data = JSON.parse(index.split('const encoded = ')[1].trim())
  assert.equal(post.trim(), '')
  assert.deepEqual(Object.keys(data), Object.keys(tracks))
  for (const [id, b64] of Object.entries(data)) {
    const mp3 = Buffer.from(b64, 'base64')
    assert.equal(mp3[0], 255)
    assert.ok(mp3[1] >= 224)
    assert.ok(Math.abs(mp3.length / 12000 - tracks[id].frames / 48000 - 0.288) < 0.10)
    if (existsSync(new URL('../tracks/' + id + '.mp3', import.meta.url))) {
      assert.ok(read('tracks/' + id + '.mp3').length > 200000)
    }
  }
})

for (const [id, {bpm, bars, frames}] of Object.entries(tracks)) {
  test(id + ' has exact bar count, channel format, level and loop seam', t => {
    assert.equal(frames, Math.round(bars * 4 * 60 * 48000 / bpm))
    if (!existsSync(new URL('../tracks/' + id + '.wav', import.meta.url))) {
      return t.skip('Optional WAV masters are absent in a game-only distribution')
    }
    const file = read('tracks/' + id + '.wav')
    assert.equal(file.toString('ascii', 0, 4), 'RIFF')
    assert.equal(file.toString('ascii', 8, 12), 'WAVE')
    assert.equal(file.readUInt16LE(20), 1)
    assert.equal(file.readUInt16LE(22), 2)
    assert.equal(file.readUInt32LE(24), 48000)
    assert.equal(file.readUInt16LE(34), 16)
    const data = file.indexOf('data', 36) + 8
    assert.equal(file.readUInt32LE(data - 4), frames * 4)
    for (const ch of [0, 2]) {
      const sample = i => file.readInt16LE(data + i * 4 + ch) / 32768
      let energy = 0, peak = 0
      for (let i = 0; i < frames; i++) {
        const v = sample(i)
        energy += v * v
        peak = Math.max(peak, Math.abs(v))
      }
      const rms = Math.sqrt(energy / frames)
      assert.ok(rms > 0.05 && rms < 0.14)
      assert.ok(peak < 0.75)
      assert.ok(Math.abs(sample(frames - 1) - sample(0)) < 0.012)
    }
  })
}

test('standalone extractor can be invoked without a local FFmpeg install', () => {
  const file = fileURLToPath(new URL('../export.mjs', import.meta.url))
  const result = spawnSync(process.execPath, [file, '--help'], {encoding:'utf8'})
  assert.equal(result.status, 0)
  assert.match(result.stdout, /--ffmpeg/)
})

function audioStub() {
  const state = { calls: 0, started: [], stopped: [], disconnected: 0 }
  const connect = () => {}
  const disconnect = () => { state.disconnected++ }
  const gain = { setValueAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} }
  const ctx = {
    state: 'running', currentTime: 0, destination: {},
    createGain: () => ({ gain, connect, disconnect }),
    createBufferSource: () => ({
      connect, disconnect,
      start() { state.started.push(this.buffer.length) },
      stop() { state.stopped.push(this.buffer.length) }
    }),
    async decodeAudioData() {
      state.calls++
      const data = new Float32Array(50000)
      return { sampleRate: 1000, numberOfChannels: 1, length: data.length, getChannelData: () => data }
    },
    createBuffer(_, n) {
      const arr = new Float32Array(n)
      return { length:n, getChannelData: () => arr }
    }
  }
  return { state, ctx }
}

test('same cue is idempotent, transitions are interruptible, and dispose frees nodes', async () => {
  const { state, ctx } = audioStub()
  const music = createMusic(ctx)
  const request = music.play('shop')
  assert.equal(request, music.play('shop'))
  assert.equal(await request, true)
  assert.equal(await music.play('shop'), true)
  assert.equal(state.calls, 1)
  assert.equal(state.started.length, 1)
  const mid = music.play('battle')
  const end = music.play('boss')
  assert.equal(await mid, false)
  assert.equal(await end, true)
  assert.equal(state.started.length, 2)
  assert.equal(state.stopped.length, 1)
  const interrupted = music.play('battle')
  music.stop()
  assert.equal(await interrupted, false)
  assert.equal(state.started.length, 2)
  assert.equal(state.stopped.length, 2)
  music.dispose()
  music.dispose()
  assert.equal(await music.play('shop'), false)
  assert.equal(state.disconnected, 5)
  assert.equal(ctx.state, 'running')
})

test('rejected decoding and unsupported track names do not disable later cues', async () => {
  const { state, ctx } = audioStub()
  const decode = ctx.decodeAudioData
  ctx.decodeAudioData = async () => { throw new Error('No decoder') }
  const music = createMusic(ctx)
  assert.equal(await music.play('boss'), false)
  assert.equal(await music.play('toString'), false)
  assert.equal(state.started.length, 0)
  ctx.decodeAudioData = decode
  assert.equal(await music.play('boss'), true)
  assert.equal(state.started.length, 1)
  music.dispose()
})
