import test from 'node:test'
import assert from 'node:assert/strict'
import * as zlib from 'node:zlib'
import { bakeDefaultArchive } from '../archive.js'
import { createParticles, particleEvents } from '../index.js'

// Placeholder encoder exercises ZIP structure independently of the browser PNG codec.
function createCanvas(width, height) {
  const noop = () => {}
  const ctx = new Proxy({
    globalAlpha: 1,
    createRadialGradient: () => ({ addColorStop: noop })
  }, { get: (obj, key) => obj[key] ?? noop })
  return {
    getContext: () => ctx,
    convertToBlob: () => new Blob(['mock:' + width + 'x' + height])
  }
}

function readArchive(bytes) {
  const entries = new Map()
  const end = bytes.length - 22
  assert.equal(bytes.readUInt32LE(end), 0x06054b50)
  const total = bytes.readUInt16LE(end + 10)
  let pos = bytes.readUInt32LE(end + 16)
  assert.equal(pos + bytes.readUInt32LE(end + 12), end)
  for (let i = 0; i < total; i++) {
    assert.equal(bytes.readUInt32LE(pos), 0x02014b50)
    const length = bytes.readUInt16LE(pos + 28)
    const name = bytes.subarray(pos + 46, pos + 46 + length).toString('utf8')
    const local = bytes.readUInt32LE(pos + 42)
    assert.equal(bytes.readUInt32LE(local), 0x04034b50)
    assert.equal(bytes.readUInt32LE(local + 14), bytes.readUInt32LE(pos + 16))
    assert.equal(bytes.readUInt16LE(local + 8), 0)
    const size = bytes.readUInt32LE(local + 18)
    const start = local + 30 + length
    if (zlib.crc32) assert.equal(zlib.crc32(bytes.subarray(start, start + size)), bytes.readUInt32LE(local + 14))
    assert.equal(bytes.subarray(local + 30, start).toString('utf8'), name)
    entries.set(name, bytes.subarray(start, start + size).toString('utf8'))
    pos += 46 + length
  }
  assert.equal(pos, end)
  return entries
}

test('default pack has an index and one frame table, preset and image per effect', async () => {
  const progress = []
  const blob = await bakeDefaultArchive({ createCanvas, progress: (n, total) => progress.push([n, total]) })
  assert.equal(blob.type, 'application/zip')
  const entries = readArchive(Buffer.from(await blob.arrayBuffer()))
  assert.equal(entries.size, 1 + particleEvents.length * 3)
  assert.equal(progress.length, particleEvents.length)
  assert.deepEqual(progress.at(-1), [particleEvents.length, particleEvents.length])
  const index = JSON.parse(entries.get('index.json'))
  assert.equal(index.seed, 42)
  assert.deepEqual(index.effects.map(effect => effect.name), particleEvents)
  for (const { name, image, frames, recipe } of index.effects) {
    const sheet = JSON.parse(entries.get(frames))
    const preset = JSON.parse(entries.get(recipe))
    assert.equal(sheet.event, name)
    assert.equal(sheet.image, image)
    assert.equal(entries.get(image), 'mock:' + sheet.width + 'x' + sheet.height)
    assert.equal(preset.halfExtent, sheet.halfExtent)
    const fx = createParticles({ presets: { copy: preset.preset } })
    assert.equal(fx.duration('copy'), fx.duration(name))
  }
})

test('archive cancellation stops rendering subsequent canvases', async () => {
  const controller = new AbortController()
  let completed = 0
  await assert.rejects(bakeDefaultArchive({
    createCanvas, signal: controller.signal,
    progress: n => { completed = n; if (n === 3) controller.abort() }
  }), { name: 'AbortError' })
  assert.equal(completed, 3)
})
