export type ParticleEvent =
  | 'shot' | 'slash' | 'hit' | 'crit' | 'hurt' | 'kill' | 'dash'
  | 'pickup' | 'level' | 'spawn' | 'boss' | 'victory' | 'heal'

export const particleEvents: readonly ParticleEvent[]

export type ParticleRange = number | readonly [minimum: number, maximum: number]
export type ParticleTint = `#${string}`
export type ParticleMark = 'star' | 'leaf' | 'cross' | 'dot'

export interface ParticleLayer {
  kind: ParticleMark | 'glow' | 'ring' | 'spark' | 'slash'
  size: ParticleRange
  life?: ParticleRange
  count?: number
  delay?: ParticleRange
  color?: 'tone' | 'accent' | 'core' | ParticleTint
  alpha?: number
  /** Offset from event facing, clockwise radians. */
  direction?: number
  /** Full cone width in radians. */
  spread?: number
  start?: ParticleRange
  travel?: ParticleRange
  fall?: ParticleRange
  lift?: ParticleRange
  spin?: ParticleRange
  turn?: ParticleRange
  stretch?: number
  /** Ring edge width in world-space pixels. */
  width?: number
  contract?: boolean
}

export interface ParticlePreset {
  layers: readonly ParticleLayer[]
  tone?: ParticleTint
  accent?: ParticleTint
  /** Zero is the first eviction candidate; three is the last. */
  priority?: 0 | 1 | 2 | 3
  /** Ignore event facing for this preset. */
  fixed?: boolean
  /** Mark displayed in reduced-motion mode. */
  icon?: ParticleMark
}

export type EditableParticlePreset = Omit<ParticlePreset, 'layers'> & { layers: ParticleLayer[] }
export function getParticlePreset(name: ParticleEvent): EditableParticlePreset
export function getParticlePreset(name: string): EditableParticlePreset | null

export interface ParticleOptions {
  seed?: number
  maxParticles?: number
  reducedMotion?: boolean
  presets?: Readonly<Record<string, ParticlePreset>>
}

export interface EmitOptions {
  angle?: number
  scale?: number
  /** #RGB or #RRGGBB. Overrides tone, leaving accent and core intact. */
  color?: string
}

export interface Particles {
  /** Count includes particles waiting for their start delay. */
  readonly count: number
  /** Time until the active pool goes idle, in seconds. */
  readonly remaining: number
  readonly names: readonly string[]
  readonly maxParticles: number
  readonly reducedMotion: boolean
  /** Returns the number of particles admitted, or zero for an unknown event. */
  emit(name: string, x: number, y: number, options?: EmitOptions): number
  /** Elapsed simulation time in seconds. */
  update(dt: number): void
  draw(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): void
  /** Clear the pool, keeping the current random state. */
  clear(): void
  /** Clear the pool and rewind the generator to the last chosen seed. */
  reset(nextSeed?: number): void
  setReducedMotion(enabled: boolean): void
  /** Upper bound on burst lifetime, including delay, in seconds. */
  duration(name: string): number
}

export function createParticles(options?: ParticleOptions): Particles
