/** Optional authoring utility. Only generated, built-in file names enter the ZIP. */
import { getParticlePreset, particleEvents } from './index.js'
import { bakeSheet } from './atlas.js'

// The PNG files are compressed already. A small ZIP32 STORE writer avoids a
// runtime dependency, extra compression passes and non-deterministic timestamps.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n & 1) ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})

function crc32(bytes) {
  let value = 0xffffffff
  for (let i = 0; i < bytes.length; i++) value = crcTable[(value ^ bytes[i]) & 255] ^ (value >>> 8)
  return (value ^ 0xffffffff) >>> 0
}

function zip(files) {
  const local = []
  const central = []
  const encoder = new TextEncoder()
  let offset = 0
  let centralSize = 0
  for (const [filename, bytes] of files) {
    const name = encoder.encode(filename)
    const entry = new Uint8Array(30)
    const view = new DataView(entry.buffer)
    view.setUint32(0, 0x04034b50, true)
    view.setUint16(4, 20, true)
    view.setUint16(6, 0x0800, true) // UTF-8, uncompressed
    view.setUint16(12, 0x0021, true) // ZIP epoch, 1980-01-01
    view.setUint32(14, crc32(bytes), true)
    view.setUint32(18, bytes.length, true)
    view.setUint32(22, bytes.length, true)
    view.setUint16(26, name.length, true)
    local.push(entry, name, bytes)

    const record = new Uint8Array(46)
    const dir = new DataView(record.buffer)
    dir.setUint32(0, 0x02014b50, true)
    dir.setUint16(4, 20, true)
    record.set(entry.subarray(4), 6)
    dir.setUint32(42, offset, true)
    central.push(record, name)
    offset += entry.length + name.length + bytes.length
    centralSize += record.length + name.length
  }
  const end = new Uint8Array(22)
  const tail = new DataView(end.buffer)
  tail.setUint32(0, 0x06054b50, true)
  tail.setUint16(8, files.length, true)
  tail.setUint16(10, files.length, true)
  tail.setUint32(12, centralSize, true)
  tail.setUint32(16, offset, true)
  return new Blob([...local, ...central, end], { type: 'application/zip' })
}

async function pngBytes(canvas) {
  const blob = canvas.convertToBlob
    ? await canvas.convertToBlob({ type: 'image/png' })
    : await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('The browser could not encode the particle PNG')
  return new Uint8Array(await blob.arrayBuffer())
}

/**
 * Export the built-in catalog in one archive. This is intentionally separate
 * from the preview's selection, tint, accessibility setting and custom slot.
 */
export async function bakeDefaultArchive({ seed = 42, progress, signal, createCanvas } = {}) {
  const files = []
  const catalog = { schema: 'douding.particle-pack.v1', seed, effects: [] }
  const encode = value => new TextEncoder().encode(JSON.stringify(value, null, 2) + '\n')
  for (const name of particleEvents) {
    signal?.throwIfAborted()
    const { canvas, manifest } = bakeSheet(name, { seed, createCanvas })
    const image = name + '.png'
    const frames = name + '.json'
    const recipe = name + '.preset.json'
    const png = await pngBytes(canvas)
    canvas.width = 1
    signal?.throwIfAborted()
    files.push([image, png])
    files.push([frames, encode({ ...manifest, image })])
    files.push([recipe, encode({
      schema: 'douding.preset.v1', halfExtent: manifest.halfExtent, preset: getParticlePreset(name)
    })])
    catalog.effects.push({ name, image, frames, recipe })
    progress?.(catalog.effects.length, particleEvents.length)
  }
  signal?.throwIfAborted()
  files.unshift(['index.json', encode(catalog)])
  return zip(files)
}
