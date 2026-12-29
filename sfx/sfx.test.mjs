import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createSfx, renderSfx, sfxIds } from './index.js'
import { encodeWav } from './wav.js'

const file = path => new URL('wav/' + path, import.meta.url)
test('all 18 sounds reproduce with finite values, headroom and silent boundaries', () => {
  assert.equal(new Set(sfxIds).size, 18)
  for (const id of sfxIds) {
    for (const rate of [8000, 44100, 48000, 96000]) {
      const src = renderSfx(id, rate)
      assert.deepEqual(src, renderSfx(id, rate))
      assert.ok(src[0] === 0 && src.at(-1) === 0)
      assert.ok(src.length >= .03 * rate && src.length <= 1.1 * rate)
      let peak = 0, dc = 0
      for (const v of src) {
        peak = Math.max(peak, Math.abs(v))
        dc += v
      }
      assert.ok(peak >= .21 && peak <= .66, id + ' peak ' + peak)
      assert.ok(Math.abs(dc / src.length) < .005, id + ' DC bias')
    }
  }
})

test('committed WAV files match the synth, manifest and PCM16 headers', async () => {
  const { files, sampleRate, channels } = JSON.parse(await readFile(file('manifest.json'), 'utf8'))
  assert.equal(sampleRate, 48000)
  assert.equal(channels, 1)
  assert.deepEqual(files.map(f => f.id), sfxIds)
  for (const clip of files) {
    const bytes = await readFile(file(clip.path))
    const pcm = renderSfx(clip.id, sampleRate)
    assert.equal(pcm.length, clip.frames)
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF')
    assert.equal(bytes.subarray(8, 16).toString(), 'WAVEfmt ')
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
    assert.equal(bytes.readUInt16LE(20), 1)
    assert.equal(bytes.readUInt16LE(22), 1)
    assert.equal(bytes.readUInt32LE(24), sampleRate)
    assert.equal(bytes.readUInt16LE(34), 16)
    assert.equal(bytes.readUInt32LE(40), pcm.length * 2)
    const generated = Buffer.from(encodeWav(pcm, sampleRate))
    for (let i = 44; i < bytes.length; i += 2) {
      // Permit a one-bit rounding difference across JS math implementations.
      assert.ok(Math.abs(bytes.readInt16LE(i) - generated.readInt16LE(i)) <= 1)
    }
  }
})

test('WAV gain, playback rate, clipping and invalid data', () => {
  const signal = Float32Array.of(-1.5, -.5, 0, .5, 1.5)
  const scaled = Buffer.from(encodeWav(signal, 44100, {rate: .5, gain: .5}))
  assert.equal(scaled.length, 44 + 20)
  assert.equal(scaled.readInt16LE(44 + 2), Math.round(-32767 / 2))
  assert.equal(scaled.readUInt32LE(24), 44100)
  assert.equal(Buffer.from(encodeWav(signal)).readInt16LE(44), -32767)
  assert.throws(() => encodeWav(signal, 48000, {rate: 4}), RangeError)
  assert.throws(() => encodeWav(signal, 48000, {gain: Number.NaN}), RangeError)
  assert.throws(() => encodeWav(Float32Array.of(NaN)), RangeError)
  assert.throws(() => renderSfx('toString'), RangeError)
  assert.throws(() => renderSfx('hit', 0), RangeError)
})

function mockContext() {
  const sources = [], nodes = [], buffers = []
  function node(fields) {
    const n = { ...fields, connect(target) { this.output = target }, disconnect() { this.output = null } }
    nodes.push(n)
    return n
  }
  return {
    sources, nodes, buffers, state: 'running', sampleRate: 48000, currentTime: 0,
    destination: {},
    createGain: () => node({ gain: { value: 1, setTargetAtTime(v) { this.value = v } } }),
    createStereoPanner: () => node({ pan: { value: 0 } }),
    createBuffer: (channels, n) => {
      const data = new Float32Array(n)
      buffers.push(data)
      return { getChannelData: () => data }
    },
    createBufferSource: () => {
      const source = node({ playbackRate: {}, start() { this.started = true }, stop() { this.onended() } })
      sources.push(source)
      return source
    }
  }
}
test('cached buffers, cooldowns, volume, optional panning, and cleanup', () => {
  const ctx = mockContext(), out = {}
  const player = createSfx(ctx, { destination: out, volume: .6 })
  assert.equal(ctx.nodes[0].output, out)
  assert.equal(ctx.nodes[0].gain.value, .6)
  assert.equal(player.play('nope'), false)
  assert.equal(player.play('shot', {pan: -2}), true)
  assert.equal(ctx.nodes.at(-1).pan.value, -1)
  assert.equal(player.play('shot'), false)
  ctx.currentTime = .05
  assert.equal(player.play('shot'), true)
  assert.equal(ctx.buffers.length, 1)
  assert.notEqual(ctx.sources[0].playbackRate.value, ctx.sources[1].playbackRate.value)
  player.setVolume(8)
  assert.equal(ctx.nodes[0].gain.value, 1)
  player.stopAll()
  assert.ok(ctx.nodes.slice(1).every(n => n.output === null))
  delete ctx.createStereoPanner
  assert.ok(player.play('shot', {pan: .6}))
  player.dispose()
  player.dispose()
  assert.ok(ctx.nodes.every(n => n.output === null))
  assert.equal(player.play('crit'), false)
})
test('16 regular voices plus four priority slots and safe closing', () => {
  const ctx = mockContext(), player = createSfx(ctx)
  for (let n = 0; n < 16; n++) {
    ctx.currentTime += .5
    assert.equal(player.play('hit'), true)
  }
  assert.equal(player.play('pickup'), false)
  for (const id of ['boss','defeat','victory','warn']) assert.equal(player.play(id), true)
  assert.equal(player.play('hurt'), false)
  ctx.sources[0].stop()
  assert.ok(player.play('hurt'))
  ctx.state = 'closed'
  ctx.sources[1].stop()
  assert.equal(player.play('level'), false)
  player.dispose()
})
test('same-frame mix is linear for quiet signals and leaves music headroom under overload', () => {
  const ctx = mockContext()
  const shaper = { connect(node) { this.output = node }, disconnect() { this.output = null } }
  ctx.createWaveShaper = () => shaper
  const player = createSfx(ctx)
  player.play('crit')
  const input = ctx.sources[0].output.output
  assert.equal(input.output, shaper)
  const transfer = x => shaper.curve[Math.round((x * input.gain.value + 1) * 2048)]
  assert.equal(transfer(.25), .25)
  assert.equal(transfer(-.5), -.5)
  assert.ok(transfer(4) < .85 && transfer(-4) > -.85)
  player.dispose()
  assert.equal(input.output, null)
  assert.equal(shaper.output, null)
})
