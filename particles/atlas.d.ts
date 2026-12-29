import type { ParticlePreset } from './index.js'

export interface SheetOptions {
  seed?: number
  angle?: number
  scale?: number
  color?: string
  reducedMotion?: boolean
  presets?: Readonly<Record<string, ParticlePreset>>
  frameCount?: number
  columns?: number
  pixelRatio?: number
  /** Unscaled, world-space half extent. Required for custom recipes. */
  halfExtent?: number
  createCanvas?(width: number, height: number): HTMLCanvasElement | OffscreenCanvas
}

export interface SheetManifest {
  schema: 'douding.particles.v1'
  event: string
  seed: number
  angle: number
  scale: number
  color: string | null
  reducedMotion: boolean
  width: number
  height: number
  columns: number
  rows: number
  frameCount: number
  pixelRatio: number
  halfExtent: number
  anchor: { x: number, y: number }
  durationMs: number
  frameTimeMs: number
  frames: Array<{ x: number, y: number, w: number, h: number, timeMs: number }>
}

export function bakeSheet(name: string, options?: SheetOptions): {
  canvas: HTMLCanvasElement | OffscreenCanvas
  manifest: SheetManifest
}

export function inspectSheet(sheet: ReturnType<typeof bakeSheet>): {
  emptyFrames: number[]
  edgeFrames: number[]
}
