/** Optional offline sprite sheet baker. The runtime does not import this file. */
import { createParticles } from './index.js'

// Conservative world-space half extents at scale 1. Add a border to the cell
// so bilinear sampling next to a neighboring frame stays transparent.
const radius = new Map(Object.entries({
  shot: 36, slash: 104, hit: 49, crit: 85, hurt: 84, kill: 99, dash: 86,
  pickup: 38, level: 120, spawn: 53, boss: 161, victory: 195, heal: 74
}))

function canvasFactory(width, height) {
  if (typeof document !== 'undefined') return document.createElement('canvas')
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(width, height)
  throw new Error('Provide createCanvas(width, height) outside a browser')
}

/**
 * Bake deterministic, row-major frames into a transparent, untrimmed PNG source.
 * A custom recipe requires an explicit halfExtent in unscaled world pixels.
 */
export function bakeSheet(name, {
  seed = 1, angle = 0, scale = 1, color, reducedMotion = false, presets = {},
  frameCount = 16, columns = Math.min(4, frameCount), pixelRatio = 1, halfExtent, createCanvas = canvasFactory
} = {}) {
  const fx = createParticles({ seed, reducedMotion, presets })
  if (!fx.duration(name)) throw new RangeError('Unknown particle preset: ' + name)
  const bound = halfExtent ?? (Object.hasOwn(presets, name) ? undefined : radius.get(name))
  if (!Number.isFinite(bound) || bound <= 0) throw new RangeError('A positive halfExtent is required')
  if (!Number.isInteger(frameCount) || frameCount < 1 || frameCount > 128 ||
      !Number.isInteger(columns) || columns < 1 || columns > frameCount) {
    throw new RangeError('Expected 1 <= columns <= frameCount <= 128')
  }
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0 || !Number.isFinite(angle) ||
      !Number.isFinite(scale) || scale < 0.01 || scale > 8) {
    throw new RangeError('Use a positive pixelRatio, a finite angle and a scale in [0.01, 8]')
  }
  if (color != null && (typeof color !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color))) {
    throw new TypeError('color must be #RGB or #RRGGBB')
  }

  const cell = Math.max(16, Math.ceil((bound * scale * pixelRatio + 3) / 4) * 8)
  const rows = Math.ceil(frameCount / columns)
  const width = cell * columns
  const height = cell * rows
  if (width > 4096 || height > 4096) throw new RangeError('Sheet exceeds 4096 px; reduce scale or pixelRatio')
  const canvas = createCanvas(width, height)
  canvas.width = width
  canvas.height = height
  // This canvas is read back to encode PNGs. Prefer the browser's software
  // rasterizer here; the live game keeps its normal accelerated context.
  const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D is unavailable')

  fx.emit(name, 0, 0, { angle, scale, color })
  const duration = fx.remaining
  const dt = duration / frameCount
  const frames = []
  for (let i = 0; i < frameCount; i++) {
    const x = (i % columns) * cell
    const y = Math.floor(i / columns) * cell
    frames.push({ x, y, w: cell, h: cell, timeMs: Math.round(i * dt * 1e6) / 1e3 })
    ctx.save()
    try {
      ctx.beginPath()
      ctx.rect(x, y, cell, cell)
      ctx.clip()
      ctx.translate(x + cell / 2, y + cell / 2)
      ctx.scale(pixelRatio, pixelRatio)
      fx.draw(ctx)
    } finally {
      ctx.restore()
    }
    fx.update(dt)
  }
  const manifest = {
    schema: 'douding.particles.v1',
    event: name, seed, angle, scale, color: color ?? null, reducedMotion: Boolean(reducedMotion),
    width, height, columns, rows, frameCount, pixelRatio, halfExtent: bound,
    anchor: { x: cell / 2, y: cell / 2 },
    durationMs: Math.round(duration * 1e6) / 1e3,
    frameTimeMs: Math.round(dt * 1e6) / 1e3,
    frames
  }
  return { canvas, manifest }
}

/**
 * Optional offline check for empty frames and nontransparent outer edges.
 * Read only one cell at a time. Frame indices are zero-based.
 */
export function inspectSheet({ canvas, manifest }) {
  if (!Array.isArray(manifest?.frames) || !manifest.frames.length || manifest.frames.length > 128 ||
      canvas.width !== manifest.width || canvas.height !== manifest.height ||
      canvas.width > 4096 || canvas.height > 4096) {
    throw new RangeError('Expected a sheet returned by bakeSheet')
  }
  const ctx = canvas.getContext('2d')
  const emptyFrames = []
  const edgeFrames = []
  for (const [i, { x, y, w, h }] of manifest.frames.entries()) {
    if (![x, y, w, h].every(Number.isInteger) || x < 0 || y < 0 || w < 1 || h < 1 ||
        x + w > canvas.width || y + h > canvas.height) {
      throw new RangeError('Frame outside canvas: ' + i)
    }
    const pixels = ctx.getImageData(x, y, w, h).data
    let visible = false
    for (let offset = 3; offset < pixels.length; offset += 4) {
      if (!pixels[offset]) continue
      visible = true
      const index = (offset - 3) / 4
      if (index < w || index >= w * (h - 1) || index % w === 0 || index % w === w - 1) {
        edgeFrames.push(i)
        break
      }
    }
    if (!visible) emptyFrames.push(i)
  }
  return { emptyFrames, edgeFrames }
}
