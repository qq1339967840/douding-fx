export function encodeWav(samples: Float32Array, sampleRate?: number, options?: {
  rate?: number
  gain?: number
}): Uint8Array
