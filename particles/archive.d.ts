import type { SheetOptions } from './atlas.js'

export interface ArchiveOptions {
  seed?: number
  progress?(completed: number, total: number): void
  signal?: AbortSignal
  createCanvas?: SheetOptions['createCanvas']
}

export function bakeDefaultArchive(options?: ArchiveOptions): Promise<Blob>
