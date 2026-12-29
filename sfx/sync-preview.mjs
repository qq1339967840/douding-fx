import { readFile, writeFile } from 'node:fs/promises'
const html = new URL('preview.html', import.meta.url)
const previous = await readFile(html, 'utf8')
const inline = await Promise.all(['index.js','wav.js'].map(async file =>
  (await readFile(new URL(file, import.meta.url), 'utf8')).replace(/^export /gm, '').trimEnd(),
))
const tag = /\/\* bundle:start \*\/[\s\S]*?\/\* bundle:end \*\//
if (!tag.test(previous)) throw Error('Missing inline bundle markers')
const next = previous.replace(tag, () => '/* bundle:start */\n' + inline.join('\n\n') + '\n/* bundle:end */')
if (process.argv.includes('--check')) {
  if (previous.replaceAll('\r\n', '\n') !== next.replaceAll('\r\n', '\n')) throw Error('Run node sync-preview.mjs')
} else if (next !== previous) {
  await writeFile(html, next)
}
