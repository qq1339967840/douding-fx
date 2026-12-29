import { mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderSfx, sfxIds } from './index.js'
import { encodeWav } from './wav.js'

const home = fileURLToPath(new URL('.', import.meta.url))
const [outDir, sampleRate = '48000'] = process.argv.slice(2)
const out = outDir ? resolve(outDir) : join(home, 'wav')
const rate = Number(sampleRate)
if (![44100, 48000].includes(rate)) throw Error('Use 44100 or 48000 Hz')
await mkdir(out, { recursive: true })
const files = []
for (const id of sfxIds) {
  const pcm = renderSfx(id, rate)
  const data = encodeWav(pcm, rate)
  const path = id + '.wav'
  await writeFile(join(out, path), data)
  let peak = 0, sum = 0
  for (const value of pcm) {
    peak = Math.max(peak, Math.abs(value))
    sum += value * value
  }
  const dB = amplitude => Number((20 * Math.log10(amplitude)).toFixed(2))
  files.push({
    id, path, frames: pcm.length, milliseconds: Number((pcm.length * 1000 / rate).toFixed(3)),
    peakDBFS: dB(peak), rmsDBFS: dB(Math.sqrt(sum / pcm.length)),
  })
}
const catalog = { format: 'PCM16', channels: 1, sampleRate: rate, files }
await writeFile(join(out, 'manifest.json'), JSON.stringify(catalog, null, 2) + '\n')
console.log('Wrote', files.length, 'mono WAV files at', rate, 'Hz and manifest.json to', out)
