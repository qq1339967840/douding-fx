// Keep the double-clickable offline preview in sync with the real ESM sources.
// The HTML outside the marked region is ordinary, hand-authored source.
import { readFile, writeFile } from 'node:fs/promises'

const url = name => new URL(name, import.meta.url)
const read = async name => (await readFile(url(name), 'utf8')).replace(/\r\n/g, '\n')
const start = '/* BEGIN GENERATED PARTICLES */'
const end = '/* END GENERATED PARTICLES */'
const html = await read('preview.html')
const engine = await read('index.js')
const atlas = (await read('atlas.js')).replace(/^import \{ createParticles \} from '\.\/index\.js'$/m, '')
const archive = (await read('archive.js'))
  .replace(/^import \{ getParticlePreset, particleEvents \} from '\.\/index\.js'$/m, '')
  .replace(/^import \{ bakeSheet \} from '\.\/atlas\.js'$/m, '')
if (html.split(start).length !== 2 || html.split(end).length !== 2 || html.indexOf(start) >= html.indexOf(end)) {
  throw new Error('Expected one intact, ordered pair of preview markers')
}
const source = [engine, atlas, archive].map(part => part.trim()).join('\n\n')
if (/<\/script/i.test(source) || /^import\s/m.test(source)) throw new Error('Cannot inline this module')
const next = html.slice(0, html.indexOf(start) + start.length) +
  '\n' + source + '\n' + html.slice(html.indexOf(end))
if (process.argv.includes('--check')) {
  if (next !== html) throw new Error('preview.html is out of date: run node sync-preview.mjs')
} else if (html !== next) await writeFile(url('preview.html'), next)
