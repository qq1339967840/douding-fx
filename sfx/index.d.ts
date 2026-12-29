export type SfxId = 'shot' | 'slash' | 'hit' | 'crit' | 'hurt' | 'kill' | 'dash' | 'pickup'
  | 'level' | 'buy' | 'click' | 'warn' | 'boss' | 'victory' | 'defeat'
  | 'heal' | 'enemyShot' | 'spawn'
export const sfxIds: readonly SfxId[]
export interface SfxOptions { gain?: number; pan?: number; rate?: number }
export interface SfxPlayer {
  play(id: SfxId, opts?: SfxOptions): boolean
  setVolume(volume: number): void
  stopAll(): void
  dispose(): void
}
export function renderSfx(id: SfxId, sampleRate?: number): Float32Array
export function createSfx(ctx: BaseAudioContext, options?: {
  destination?: AudioNode
  volume?: number
}): SfxPlayer
