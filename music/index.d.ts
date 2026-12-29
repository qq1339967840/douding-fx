export type MusicCue = 'shop' | 'battle' | 'boss'
export interface TrackInfo {
  readonly title: string
  readonly bpm: number
  readonly bars: number
  /** Stereo PCM frames at 48 kHz. */
  readonly frames: number
}
export const tracks: Readonly<Record<MusicCue, TrackInfo>>
export function decodeLoop(context: BaseAudioContext, id: MusicCue): Promise<AudioBuffer>
export interface MusicPlayer {
  /** Resolves false when interrupted, destroyed, unknown or not decodable. */
  play(id: MusicCue): Promise<boolean>
  preload(id: MusicCue): Promise<AudioBuffer | null>
  stop(): void
  setVolume(value: number): void
  dispose(): void
}
export function createMusic(context: BaseAudioContext, destination?: AudioNode): MusicPlayer
