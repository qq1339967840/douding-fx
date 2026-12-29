import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createParticles, getParticlePreset, particleEvents } from '../index.js'
import { bakeSheet, inspectSheet } from '../atlas.js'

// A headless command recorder checks both draw state and the generated geometry.
// No browser or native canvas package is needed to run the unit tests.
function context() {
  const commands = []
  const stack = []
  const initial = {
    globalAlpha: 0.63, globalCompositeOperation: 'multiply', lineCap: 'square',
    strokeStyle: '#223355', fillStyle: '#ffeedd', shadowColor: '#abc',
    lineWidth: 2, filter: 'blur(2px)'
  }
  const snapshot = () => Object.fromEntries(Object.keys(initial).map(k => [k, ctx[k]]))
  const ctx = {
    ...initial, commands,
    assertRestored() {
      assert.equal(stack.length, 0)
      assert.deepEqual(snapshot(), initial)
    },
    save() { stack.push(snapshot()) },
    restore() {
      assert.ok(stack.length)
      Object.assign(ctx, stack.pop())
    },
    createRadialGradient() {
      const stops = []
      return { stops, addColorStop: (at, color) => stops.push([at, color]) }
    },
    fill() {
      assert.ok(ctx.globalAlpha >= 0 && ctx.globalAlpha <= initial.globalAlpha)
      commands.push(['fill', ctx.fillStyle.stops ?? ctx.fillStyle, ctx.globalAlpha])
    },
    stroke() {
      assert.ok(Number.isFinite(ctx.lineWidth) && ctx.lineWidth > 0)
      commands.push(['stroke', ctx.strokeStyle, ctx.lineWidth, ctx.globalAlpha])
    }
  }
  for (const name of [
    'beginPath', 'closePath', 'arc', 'moveTo', 'lineTo', 'quadraticCurveTo',
    'bezierCurveTo', 'translate', 'rotate', 'scale', 'rect', 'clip'
  ]) {
    ctx[name] = (...args) => {
      assert.ok(args.every(Number.isFinite), name + ' received a non-finite coordinate')
      commands.push([name, ...args])
    }
  }
  return ctx
}

function capture(fx, ctx = context()) {
  ctx.commands.length = 0
  fx.draw(ctx)
  ctx.assertRestored()
  // Round only for comparison of two different time-step schedules.
  return JSON.stringify(ctx.commands, (_, v) => typeof v === 'number' ? Math.round(v * 1e7) / 1e7 : v)
}

test('every preset draws, has finite geometry, and drains by its declared duration', () => {
  assert.deepEqual([...particleEvents], [
    'shot', 'slash', 'hit', 'crit', 'hurt', 'kill', 'dash', 'pickup', 'level', 'spawn', 'boss', 'victory', 'heal'
  ])
  const fx = createParticles()
  assert.deepEqual(fx.names, particleEvents)
  for (const name of fx.names) {
    const count = fx.emit(name, 25, -75, { angle: 1.7, scale: 1.3 })
    assert.ok(count > 0 && count <= fx.maxParticles)
    assert.equal(fx.count, count)
    assert.match(capture(fx), /fill|stroke/, name)
    for (let i = 0; i < 12; i++) {
      fx.update(fx.duration(name) / 12)
      capture(fx)
    }
    assert.equal(fx.count, 0, name)
  }
})

test('draw is independent of camera state, repeated calls, and frame rate', () => {
  const a = createParticles({ seed: 719 })
  const b = createParticles({ seed: 719 })
  const ctx = context()
  for (const event of ['crit', 'kill', 'victory', 'boss', 'heal']) {
    a.emit(event, 91, 17)
    b.emit(event, 91, 17)
    for (let i = 0; i < 12; i++) a.update(1 / 60)
    b.update(0.2)
    const first = capture(a, ctx)
    assert.equal(first, capture(a, ctx))
    assert.equal(first, capture(b))
  }
})

test('clear retains random progression while reset rewinds the selected seed', () => {
  const fx = createParticles({ seed: 0 })
  function sample() {
    fx.emit('kill', 100, 200)
    fx.update(0.15)
    return capture(fx)
  }
  const first = sample()
  fx.clear()
  assert.notEqual(sample(), first)
  fx.reset()
  assert.equal(sample(), first)
  fx.reset(17)
  const replacement = sample()
  assert.notEqual(replacement, first)
  fx.reset()
  assert.equal(sample(), replacement)
  assert.throws(() => fx.reset(Infinity))
})

test('priority budget keeps critical signals under burst traffic', () => {
  const fx = createParticles({ maxParticles: 6 })
  assert.equal(fx.emit('shot', 0, 0), 6)
  assert.equal(fx.emit('boss', 0, 0), 6)
  assert.equal(fx.emit('shot', 0, 0), 0)
  assert.equal(fx.emit('crit', 0, 0), 0)
  assert.equal(fx.count, 6)
  assert.equal(fx.emit('hurt', 0, 0), 6)
  for (let i = 0; i < 2000; i++) {
    fx.emit(fx.names[i % fx.names.length], i, -i)
    fx.update(1 / 120)
    assert.ok(fx.count <= 6)
  }
  fx.update(90)
  assert.equal(fx.count, 0)
  const muted = createParticles({ maxParticles: 0 })
  assert.equal(muted.emit('boss', 0, 0), 0)
  assert.equal(capture(muted), '[]')
})

test('reduced motion clears stale effects and leaves a stationary, fading icon', () => {
  const fx = createParticles()
  fx.emit('victory', 10, 20)
  fx.setReducedMotion(true)
  assert.equal(fx.count, 0)
  assert.equal(fx.reducedMotion, true)
  for (const name of fx.names) {
    assert.equal(fx.emit(name, 10, 20), 1)
    assert.equal(fx.duration(name), 0.24)
    fx.setReducedMotion(true)
    const before = JSON.parse(capture(fx))
    fx.update(0.12)
    const after = JSON.parse(capture(fx))
    const geometry = list => list.filter(([op]) => !['fill', 'stroke'].includes(op))
    assert.deepEqual(geometry(before), geometry(after))
    assert.deepEqual(after.find(([op]) => op === 'translate'), ['translate', 10, 20])
    fx.update(0.12)
    assert.equal(fx.count, 0)
  }
  for (let i = 0; i < 500; i++) fx.emit('hit', 0, 0)
  assert.equal(fx.count, 32)
  fx.setReducedMotion(false)
  assert.equal(fx.count, 0)
})

test('unknown events and invalid runtime values do not pollute the simulation', () => {
  const fx = createParticles()
  assert.equal(fx.emit('toString', 0, 0), 0)
  assert.equal(fx.emit('not-a-preset', 0, 0), 0)
  assert.equal(fx.duration('unknown'), 0)
  assert.equal(fx.emit('shot', Infinity, 1), 0)
  assert.equal(fx.emit('shot', 0, NaN), 0)
  assert.equal(fx.emit('slash', 0, 0, { scale: 0 }), 0)
  assert.equal(fx.emit('slash', 0, 0, { angle: NaN }), 0)
  assert.equal(fx.count, 0)
  fx.emit('crit', 0, 0, { color: '#1ab' })
  const before = capture(fx)
  assert.match(before, /#11aabb/)
  for (const dt of [undefined, 0, NaN, -1, Infinity]) fx.update(dt)
  assert.equal(before, capture(fx))
})

test('world-space direction, size and vertical drift follow the documented units', () => {
  const layer = { kind: 'dot', size: 2, life: 1, start: 10, travel: 20, fall: 8, lift: 4 }
  const fx = createParticles({ presets: {
    aimed: { layers: [layer] }, fixed: { layers: [layer], fixed: true }
  } })
  fx.emit('aimed', 10, 20, { angle: Math.PI / 2, scale: 2 })
  fx.emit('fixed', 10, 20, { angle: Math.PI / 2, scale: 2 })
  fx.update(0.5)
  const positions = JSON.parse(capture(fx)).filter(([op]) => op === 'translate')
  assert.deepEqual(positions, [['translate', 10, 70], ['translate', 60, 20]])
})

test('custom recipes isolate authoring data and honor delayed layers', () => {
  const custom = {
    icon: 'leaf', tone: '#012345', layers: [
      { kind: 'leaf', size: [1, 3], count: 4, life: 0.5, delay: 0.125, travel: 22 }
    ]
  }
  const fx = createParticles({ presets: { pollen: custom } })
  custom.layers[0].size[0] = NaN
  custom.layers[0].kind = 'unknown'
  custom.tone = '#000'
  assert.equal(fx.duration('pollen'), 0.625)
  assert.equal(fx.emit('pollen', 1, 2), 4)
  assert.equal(fx.remaining, 0.625)
  assert.equal(capture(fx), '[]')
  fx.update(0.125)
  assert.equal(fx.remaining, 0.5)
  assert.match(capture(fx), /#012345/)
  assert.equal(createParticles().emit('pollen', 1, 2), 0)
  fx.update(0.5)
  assert.equal(fx.count, 0)
  assert.equal(fx.remaining, 0)
})

test('authors can fork built-in recipes without mutating the shared presets', () => {
  const fork = getParticlePreset('crit')
  const original = getParticlePreset('crit')
  assert.deepEqual(fork, original)
  fork.tone = '#3178ee'
  fork.layers[0].size = 3
  assert.deepEqual(getParticlePreset('crit'), original)
  assert.equal(getParticlePreset('unknown'), null)
  const fx = createParticles({ presets: { frost: fork } })
  fx.emit('frost', 10, 20)
  assert.match(capture(fx), /#3178ee/)
})

test('malformed recipes and unsafe budgets fail during creation', () => {
  for (const maxParticles of [NaN, -1, 1.5, 4097]) assert.throws(() => createParticles({ maxParticles }))
  assert.throws(() => createParticles({ seed: 1.1 }))
  const layer = { kind: 'ring', size: 5 }
  for (const invalid of [
    { layers: [] }, { layers: [{ kind: 'ring' }] }, { layers: [{ ...layer, kind: 'constructor' }] },
    { layers: [{ ...layer, life: 0 }] }, { layers: [{ ...layer, count: 500 }] },
    { layers: [{ ...layer, typoo: 1 }] }, { layers: [layer], fixed: 7 },
    { layers: [{ ...layer, size: [9, 1] }] }, { layers: [{ ...layer, travel: [5, NaN] }] },
    { tone: 'red', layers: [layer] }, { priority: 7, layers: [layer] }
  ]) assert.throws(() => createParticles({ presets: { invalid } }))
})

test('renderer restores caller state when drawing aborts', () => {
  const fx = createParticles()
  const ctx = context()
  fx.emit('level', 30, 40)
  ctx.fill = () => { throw new Error('simulated renderer failure') }
  assert.throws(() => fx.draw(ctx), /simulated/)
  ctx.assertRestored()
})

function createCanvas() {
  const ctx = context()
  return { ctx, getContext: type => type === '2d' ? ctx : null }
}

test('atlas bake is deterministic, row-major, transparent and centered', () => {
  const opts = { seed: 818, createCanvas, columns: 3, frameCount: 8, angle: 2, scale: 1.25 }
  const { canvas, manifest } = bakeSheet('crit', opts)
  assert.equal(manifest.schema, 'douding.particles.v1')
  const fx = createParticles({ seed: opts.seed })
  fx.emit('crit', 0, 0, opts)
  assert.equal(manifest.durationMs, Math.round(fx.remaining * 1e6) / 1e3)
  assert.equal(manifest.frameTimeMs, Math.round(fx.remaining / 8 * 1e6) / 1e3)
  assert.equal(manifest.frames.length, 8)
  const cell = manifest.frames[0].w
  assert.equal(canvas.width, cell * 3)
  assert.equal(canvas.height, cell * 3)
  assert.deepEqual(manifest.frames[4], {
    x: cell, y: cell, w: cell, h: cell, timeMs: Math.round(fx.remaining / 2 * 1e6) / 1e3
  })
  assert.deepEqual(manifest.anchor, { x: cell / 2, y: cell / 2 })
  canvas.ctx.assertRestored()
  const again = bakeSheet('crit', opts)
  assert.deepEqual(again.canvas.ctx.commands, canvas.ctx.commands)
  assert.deepEqual(again.manifest, manifest)
})

test('atlas protects dimensions and requires explicit bounds for custom effects', () => {
  for (const settings of [
    { frameCount: 0 }, { columns: 20 }, { scale: Infinity }, { pixelRatio: 1000 }, { color: 'red' }
  ]) assert.throws(() => bakeSheet('victory', { ...settings, createCanvas }))
  assert.throws(() => bakeSheet('unknown', { createCanvas }))
  const presets = { bud: { layers: [{ kind: 'leaf', size: 5 }] } }
  assert.throws(() => bakeSheet('bud', { presets, createCanvas }), /halfExtent/)
  assert.equal(bakeSheet('bud', { presets, halfExtent: 24, createCanvas }).manifest.event, 'bud')
})

test('the example JSON can be edited, emitted and baked as an independent effect', async () => {
  const pack = JSON.parse(await readFile(new URL('../examples/bellflower.json', import.meta.url), 'utf8'))
  assert.equal(pack.schema, 'douding.preset.v1')
  const presets = { bellflower: pack.preset }
  const fx = createParticles({ presets })
  assert.equal(fx.emit('bellflower', 10, 7, { angle: Math.PI / 3 }), 26)
  fx.update(0.21)
  assert.match(capture(fx), /#89ebec/)
  const { manifest } = bakeSheet('bellflower', { presets, halfExtent: pack.halfExtent, createCanvas })
  assert.equal(manifest.frameCount, 16)
  assert.equal(manifest.halfExtent, pack.halfExtent)
})

test('sheet inspection detects an empty frame and one-pixel contact at any edge', () => {
  const baked = bakeSheet('spawn', { createCanvas, columns: 3, frameCount: 6 })
  const cell = baked.manifest.frames[0].w
  let index = 0
  baked.canvas.ctx.getImageData = (x, y, w, h) => {
    assert.equal(w, cell)
    assert.equal(h, cell)
    const data = new Uint8ClampedArray(w * h * 4)
    const px = [-1, 3, w + 1, w * 3, w * 4 - 1, w * h - 2][index++]
    if (px !== -1) data[px * 4 + 3] = 1
    return { data }
  }
  assert.deepEqual(inspectSheet(baked), { emptyFrames: [0], edgeFrames: [1, 3, 4, 5] })
  baked.manifest.frames[0].x = -1
  assert.throws(() => inspectSheet(baked))
})
