// Standalone Node export. Does not require src/, tracks/ or npm installation.
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { tracks } from './index.js'

const root = fileURLToPath(new URL('.', import.meta.url))
const args = process.argv.slice(2)
if (args.includes('--help')) {
  console.log('node export.mjs [directory] [--ffmpeg [path]]')
  console.log('Default: extract unmodified MP3 streams with loop guards.')
  console.log('--ffmpeg: trim decoded loop guards and export exact-length WAV plus MP3.')
  process.exit(0)
}
const out = args.length && args[0] !== '--ffmpeg' ? resolve(args.shift()) : join(root, 'export')
const useFFmpeg = args[0] === '--ffmpeg'
if ((args.length && !useFFmpeg) || args.length > 2) throw new Error('See node export.mjs --help')
const ffmpeg = args[1] || 'ffmpeg'
const script = readFileSync(join(root, 'index.js'), 'utf8')
const marker = 'const encoded = '
if (!script.includes(marker)) throw new Error('Missing encoded data in original music/index.js')
const data = JSON.parse(script.substring(script.lastIndexOf(marker) + marker.length).trim())
const files = new Map()
const manifest = {}

function convert(input, options) {
  const result = spawnSync(ffmpeg, ['-v','error',...options], {
    input, windowsHide: true, maxBuffer: 64 << 20
  })
  if (result.error) throw result.error
  if (result.status || !result.stdout.length) throw Error(result.stderr.toString())
  return result.stdout
}

function wavFile(pcm) {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + pcm.length, 4)
  h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(2, 22)
  h.writeUInt32LE(48000, 24)
  h.writeUInt32LE(48000 * 4, 28)
  h.writeUInt16LE(4, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}

for (const [id, track] of Object.entries(tracks)) {
  if (!/^[a-z0-9_-]+$/i.test(id)) throw new Error('Invalid track id')
  const mp3 = Buffer.from(data[id], 'base64')
  if (!mp3.length || mp3[0] !== 255 || mp3[1] < 224) throw Error('Invalid MP3 ' + id)
  manifest[id] = {
    ...track, sampleRate: 48000, loopFrames: track.frames,
    file: id + (useFFmpeg ? '.wav' : '.mp3'),
    loopStartSeconds: useFFmpeg ? 0 : 0.144,
    loopEndSeconds: (useFFmpeg ? 0 : 0.144) + track.frames / 48000,
    source: '96 kbps game mix'
  }
  if (!useFFmpeg) {
    files.set(id + '.mp3', mp3)
    continue
  }

  // Match decodeLoop() at 48 kHz. The extra encoded music on each side
  // avoids MP3 encoder padding at the join.
  const raw = convert(mp3, ['-f','mp3','-i','pipe:0','-f','s16le','-ar','48000','-ac','2','pipe:1'])
  const start = Math.round(48000 * 0.144) * 4
  const n = track.frames * 4
  const fade = Math.round(48000 * 0.014)
  if (raw.length < start + n + fade * 4) throw Error('Incomplete stream ' + id)
  const pcm = Buffer.from(raw.subarray(start, start + n))
  for (let i = 0; i < fade; i++) {
    const w = 0.5 - 0.5 * Math.cos(Math.PI * i / (fade - 1))
    for (const ch of [0, 2]) {
      const at = i * 4 + ch
      const v = pcm.readInt16LE(at) * w + raw.readInt16LE(start + n + at) * (1 - w)
      pcm.writeInt16LE(Math.round(v), at)
    }
  }
  const wav = wavFile(pcm)
  files.set(id + '.wav', wav)
  files.set(id + '.mp3', convert(wav, ['-f','wav','-i','pipe:0','-c:a','libmp3lame','-q:a','2','-f','mp3','pipe:1']))
}
files.set('loops.json', JSON.stringify(manifest, null, 2) + '\n')
mkdirSync(out, { recursive: true })
for (const name of files.keys()) {
  if (existsSync(join(out, name))) throw new Error('Choose a new directory. File exists: ' + name)
}
for (const [name, bytes] of files) {
  writeFileSync(join(out, name), bytes, { flag: 'wx' })
  console.log(name, bytes.length, 'bytes')
}
console.log('Saved to', out)
