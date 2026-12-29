/**
 * 豆丁 · 萤火粒子
 * A data-driven Canvas 2D effect layer. No game state, DOM, timers or shared RNG.
 * Positions and sizes are world-space pixels. Angles are clockwise radians.
 */

const TAU = Math.PI * 2
const IVORY = '#fffce8'
const MINT = '#71f4c2'
const LIME = '#c8fa77'
const HONEY = '#ffbd52'
const CORAL = '#ff776c'
const VIOLET = '#a98bff'
const SKY = '#8ce8ff'

// Shortcuts used only to author the built-in, plain-data layer recipes.
const halo = (size, life, alpha, more) => ({ kind: 'glow', size, life, alpha, ...more })
const ring = (size, life, more) => ({ kind: 'ring', size, life, ...more })
const spray = (kind, count, size, life, travel, more) => ({ kind, count, size, life, travel, ...more })

const recipes = {
  shot: {
    icon: 'dot',
    tone: LIME, accent: MINT, priority: 0,
    layers: [
      halo(19, 0.13, 0.62),
      { kind: 'spark', size: 13, life: 0.11, travel: 15, color: 'core' },
      spray('spark', 3, [4, 8], [0.09, 0.16], [14, 26], { spread: 1.6, start: 2 }),
      spray('dot', 2, [1.2, 2], [0.12, 0.22], [10, 21], { spread: 3, color: 'accent' })
    ]
  },
  slash: {
    tone: MINT, accent: LIME, priority: 1,
    layers: [
      { kind: 'slash', size: 61, turn: 1.55, life: 0.24, alpha: 0.94 },
      { kind: 'slash', size: 54, turn: 1.7, life: 0.21, delay: 0.035, color: 'core', alpha: 0.82 },
      { kind: 'slash', size: 68, turn: 1.32, life: 0.19, delay: 0.04, color: 'accent', alpha: 0.56 },
      spray('spark', 7, [4, 8], [0.14, 0.27], [12, 23], {
        start: 44, spread: 2.4, turn: 0.48, delay: [0, 0.055]
      }),
      spray('leaf', 4, [3, 5], [0.27, 0.42], [12, 28], {
        start: 46, spread: 2.6, color: 'accent', spin: [-4, 5], turn: 0.68, fall: 17
      })
    ]
  },
  hit: {
    tone: '#ffd38a', accent: '#ff8e62', priority: 1,
    layers: [
      halo(26, 0.16, 0.66),
      { kind: 'star', size: 11, life: 0.14, color: 'core', direction: 0.24, spin: 0.55 },
      ring(20, 0.18, { width: 2, alpha: 0.76 }),
      spray('spark', 6, [4, 9], [0.11, 0.22], [16, 32], { start: 3, spread: 4.5 }),
      spray('dot', 4, [1.2, 2.5], [0.19, 0.32], [14, 30], { color: 'accent', fall: 12 })
    ]
  },
  crit: {
    tone: HONEY, accent: CORAL, priority: 2,
    layers: [
      halo(55, 0.28, 0.72),
      { kind: 'star', size: 27, life: 0.23, color: 'core', direction: -0.18, spin: 0.46 },
      { kind: 'star', size: 20, life: 0.27, direction: 0.65, spin: 0.28 },
      ring(41, 0.26, { width: 3.3 }),
      ring(54, 0.29, { width: 1.6, delay: 0.04, color: 'accent', alpha: 0.8 }),
      spray('spark', 11, [9, 17], [0.19, 0.32], [36, 69], { start: 4, stretch: 0.9 }),
      spray('spark', 6, [5, 11], [0.14, 0.22], [24, 48], { start: 5, color: 'core' }),
      spray('star', 5, [3, 7], [0.2, 0.37], [10, 27], {
        start: 29, delay: [0.035, 0.125], spin: [-2, 2], color: 'core'
      }),
      spray('dot', 9, [1.4, 3.2], [0.28, 0.47], [22, 52], { fall: 27, color: 'accent' })
    ]
  },
  hurt: {
    tone: CORAL, accent: '#ffb290', priority: 3,
    layers: [
      halo(40, 0.21, 0.39),
      ring(34, 0.22, { width: 3.6 }),
      spray('spark', 8, [8, 15], [0.17, 0.29], [25, 43], { start: 7 }),
      spray('spark', 5, [4, 9], [0.2, 0.35], [30, 44], {
        start: 8, spread: 2.4, color: 'accent', fall: 21
      }),
      spray('dot', 7, [1.3, 3], [0.24, 0.43], [21, 46], { fall: 24 })
    ]
  },
  kill: {
    icon: 'leaf',
    tone: MINT, accent: LIME, priority: 1,
    layers: [
      halo(46, 0.26, 0.57),
      ring(34, 0.3, { width: 2 }),
      spray('leaf', 6, [5, 9], [0.42, 0.73], [24, 60], { spin: [-6, 5], fall: 45, lift: 18 }),
      spray('leaf', 4, [4, 7], [0.36, 0.57], [16, 43], {
        spin: [-5, 5], color: 'accent', fall: 42, lift: 17
      }),
      spray('star', 4, [3, 6], [0.2, 0.45], [22, 36], {
        color: 'core', delay: [0.015, 0.09], lift: 17, spin: [-2, 2]
      }),
      spray('dot', 9, [1.4, 3], [0.24, 0.6], [21, 54], { color: 'accent', fall: 17 })
    ]
  },
  dash: {
    tone: SKY, accent: MINT, priority: 1,
    layers: [
      ring(29, 0.25, { width: 2, stretch: 0.38, direction: Math.PI / 2 }),
      spray('spark', 6, [14, 28], [0.14, 0.25], [26, 59], {
        direction: Math.PI, spread: 0.76, stretch: 0.34, start: 9
      }),
      spray('spark', 5, [9, 18], [0.12, 0.2], [23, 47], {
        direction: Math.PI, spread: 1.18, stretch: 0.34, color: 'core', start: 4
      }),
      spray('leaf', 5, [3, 6], [0.26, 0.48], [25, 53], {
        direction: Math.PI, spread: 1.9, color: 'accent', spin: [-5, 5], fall: 17
      })
    ]
  },
  pickup: {
    tone: '#ffd969', accent: LIME, priority: 0,
    layers: [
      { kind: 'star', size: 11, life: 0.26, spin: 0.62, delay: 0.05 },
      halo(20, 0.21, 0.55, { delay: 0.055 }),
      ring(17, 0.2, { width: 1.3, contract: true }),
      spray('dot', 6, [1.5, 2.8], [0.14, 0.26], -20, {
        start: 21, turn: 0.9, alpha: 0.91, color: 'accent'
      }),
      spray('star', 2, [2.5, 4], [0.22, 0.35], 7, { start: 5, lift: 18, color: 'core' })
    ]
  },
  level: {
    fixed: true,
    tone: '#ffe486', accent: MINT, priority: 3,
    layers: [
      halo(70, 0.49, 0.49),
      ring(65, 0.53, { width: 2.8, stretch: 0.49 }),
      ring(54, 0.53, { width: 1.9, stretch: 0.49, delay: 0.115, color: 'accent' }),
      { kind: 'star', size: 19, life: 0.71, lift: 66, direction: 0, spin: Math.PI * 0.5 },
      spray('spark', 10, [9, 23], [0.32, 0.61], [18, 63], {
        direction: -Math.PI / 2, spread: 1.32, stretch: 0.33, start: 16, delay: [0, 0.13], lift: 19
      }),
      spray('leaf', 8, [4, 7], [0.45, 0.82], [15, 24], {
        color: 'accent', spin: [2, 6], start: 14, turn: 2.6, lift: [28, 73]
      }),
      spray('star', 9, [3, 7], [0.33, 0.7], [17, 48], {
        delay: [0.02, 0.3], lift: [22, 62], spin: [-2, 2], color: 'core'
      }),
      spray('dot', 12, [1.3, 3.4], [0.42, 0.72], [27, 55], { lift: 43, turn: 0.8 })
    ]
  },
  spawn: {
    tone: VIOLET, accent: SKY, priority: 1,
    layers: [
      ring(40, 0.47, { width: 1.8, contract: true }),
      ring(31, 0.39, { width: 2.3, contract: true, delay: 0.08, color: 'accent' }),
      halo(38, 0.35, 0.52, { delay: 0.19 }),
      spray('spark', 6, [5, 9], [0.31, 0.43], -34, {
        start: 41, turn: 1.36, delay: [0, 0.05], color: 'accent'
      }),
      spray('dot', 12, [1.5, 3.4], [0.29, 0.46], -38, { start: 41, turn: -1.66 }),
      { kind: 'star', size: 13, life: 0.23, delay: 0.31, spin: 0.85, color: 'core' }
    ]
  },
  boss: {
    tone: VIOLET, accent: '#ff9e85', priority: 3,
    layers: [
      halo(118, 0.57, 0.41),
      ring(112, 0.58, { width: 4 }),
      ring(134, 0.61, { width: 2, delay: 0.11, color: 'accent' }),
      ring(86, 0.79, { width: 1.6, delay: 0.15, contract: true }),
      spray('spark', 14, [11, 23], [0.28, 0.55], [49, 82], { start: 25, stretch: 0.76 }),
      spray('leaf', 11, [7, 11], [0.55, 0.97], [39, 72], {
        start: 37, spin: [-5, 5], turn: 1.14, fall: 36
      }),
      spray('star', 8, [5, 10], [0.37, 0.66], [23, 39], {
        delay: [0.06, 0.29], start: 67, color: 'accent', spin: [-1.8, 1.8]
      }),
      spray('dot', 19, [1.5, 4], [0.42, 0.91], [42, 91], { start: 18, lift: 42, color: 'accent' })
    ]
  },
  victory: {
    fixed: true,
    tone: '#ffd266', accent: MINT, priority: 3,
    layers: [
      halo(105, 0.55, 0.46),
      ring(93, 0.65, { width: 3.2 }),
      ring(121, 0.7, { width: 1.5, delay: 0.09, color: 'accent' }),
      spray('spark', 12, [13, 23], [0.27, 0.48], [54, 97], { start: 9, stretch: 0.55 }),
      ...[MINT, 'tone', CORAL, VIOLET].map((color, index) =>
        spray('leaf', 9, [5, 10], [0.82, 1.54], [50, 148], {
          delay: [0, 0.065 + index * 0.042], direction: -Math.PI / 2, spread: 3.85,
          color, spin: [-8, 8], lift: 66, fall: 189
        })
      ),
      spray('star', 16, [3, 9], [0.35, 0.8], [29, 112], {
        delay: [0.02, 0.51], color: 'core', spin: [-2, 2], lift: 47
      }),
      spray('dot', 22, [1.7, 3.6], [0.69, 1.25], [47, 126], {
        delay: [0, 0.31], fall: 84, lift: 70, color: 'accent'
      })
    ]
  },
  heal: {
    fixed: true,
    tone: MINT, accent: LIME, priority: 2,
    layers: [
      halo(36, 0.4, 0.48),
      { kind: 'cross', size: 8, life: 0.59, lift: 36 },
      ring(33, 0.35, { width: 1.9, stretch: 0.55 }),
      spray('cross', 3, [3.4, 5.2], [0.44, 0.73], [5, 16], {
        start: 11, lift: [26, 39], delay: [0.04, 0.19], color: 'accent'
      }),
      spray('leaf', 5, [3, 5], [0.38, 0.58], [9, 21], {
        start: 8, turn: 0.91, lift: 23, spin: [-3, 3]
      }),
      spray('dot', 7, [1.2, 2.5], [0.31, 0.61], [14, 23], { lift: 27, color: 'core' })
    ]
  }
}

// Geometry is created lazily, so a simulation can run without any browser globals.
// A Path2D preserves the caller's current path. Minimal Canvas shims can replay
// the very same drawing commands via beginPath().
function shape(trace, stroke = false) {
  let cached
  const method = stroke ? 'stroke' : 'fill'
  return ctx => {
    if (typeof Path2D === 'function') {
      if (!cached) {
        cached = new Path2D()
        trace(cached)
      }
      ctx[method](cached)
    } else {
      ctx.beginPath()
      trace(ctx)
      ctx[method]()
    }
  }
}

const disk = shape(p => p.arc(0, 0, 1, 0, TAU))
const outline = shape(p => p.arc(0, 0, 1, 0, TAU), true)
const glint = shape(p => p.arc(0, 0, 1, -2.42, -1.23), true)
const star = shape(p => {
  p.moveTo(0, -1.18)
  p.bezierCurveTo(0.12, -0.25, 0.18, -0.14, 0.91, 0)
  p.bezierCurveTo(0.18, 0.14, 0.12, 0.25, 0, 1.18)
  p.bezierCurveTo(-0.12, 0.25, -0.18, 0.14, -0.91, 0)
  p.bezierCurveTo(-0.18, -0.14, -0.12, -0.25, 0, -1.18)
  p.closePath()
})
const spark = shape(p => {
  p.moveTo(-1.4, 0)
  p.quadraticCurveTo(0.37, -0.51, 0.55, -0.13)
  p.quadraticCurveTo(0.68, 0, 0.55, 0.13)
  p.quadraticCurveTo(0.37, 0.51, -1.4, 0)
  p.closePath()
})
const leaf = shape(p => {
  p.moveTo(-0.93, 0.1)
  p.bezierCurveTo(-0.66, -0.61, 0.14, -0.77, 1.1, -0.25)
  p.bezierCurveTo(0.64, 0.49, -0.11, 0.85, -0.93, 0.1)
  p.closePath()
})
const leafFold = shape(p => {
  p.moveTo(-0.93, 0.1)
  p.bezierCurveTo(-0.66, -0.61, 0.14, -0.77, 1.1, -0.25)
  p.quadraticCurveTo(0.06, -0.27, -0.93, 0.1)
  p.closePath()
})
const slash = shape(p => {
  p.moveTo(0.03, -0.94)
  p.bezierCurveTo(1.1, -0.84, 1.38, 0.22, 0.16, 1)
  p.bezierCurveTo(1.13, 0.09, 0.91, -0.67, 0.03, -0.94)
  p.closePath()
})
const slashEdge = shape(p => {
  p.moveTo(0.65, -0.7)
  p.bezierCurveTo(1.02, -0.4, 1.07, 0.08, 0.77, 0.43)
  p.quadraticCurveTo(1.11, -0.24, 0.65, -0.7)
  p.closePath()
})
const cross = shape(p => {
  p.moveTo(-0.7, 0)
  p.lineTo(0.7, 0)
  p.moveTo(0, -0.7)
  p.lineTo(0, 0.7)
}, true)

// A small per-context cache bounds memory even when a color picker sends
// a different tint on every frame. The gradient lives in normalized space.
const glowCache = new WeakMap()
function glowPaint(ctx, color) {
  let paints = glowCache.get(ctx)
  if (!paints) glowCache.set(ctx, paints = new Map())
  if (!paints.has(color)) {
    if (paints.size >= 24) paints.clear()
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.28, color + 'af')
    gradient.addColorStop(0.62, color + '39')
    gradient.addColorStop(1, color + '00')
    paints.set(color, gradient)
  }
  return paints.get(color)
}

function paintParticle(ctx, p, sceneAlpha) {
  const t = Math.max(0, p.age / p.life)
  const ease = t * (2 - t)
  const angle = p.angle + p.turn * ease
  const distance = p.start + p.travel * ease
  const x = p.x + Math.cos(angle) * distance
  const y = p.y + Math.sin(angle) * distance + p.fall * t * t - p.lift * t
  const fade = 1 - t
  const radius = p.size * (p.quiet ? 1 : Math.sqrt(fade))
  const alpha = sceneAlpha * p.alpha * (p.quiet ? fade : Math.min(1, 1.55 * fade))
  const kind = p.kind

  ctx.save()
  try {
    ctx.translate(x, y)
    ctx.globalAlpha = alpha
    ctx.fillStyle = p.color
    if (kind !== 'dot' && kind !== 'glow' && kind !== 'cross') {
      ctx.rotate(angle + p.spin * t - (kind === 'slash' ? p.turn * 0.5 : 0))
    }

    switch (kind) {
      case 'glow': {
        const r = p.size * (0.7 + 0.45 * ease)
        ctx.scale(r, r * p.stretch)
        ctx.globalAlpha = alpha * fade
        ctx.fillStyle = glowPaint(ctx, p.color)
        disk(ctx)
        break
      }
      case 'ring': {
        const growth = p.contract ? fade * fade : ease
        const r = p.size * (0.29 + 0.71 * growth)
        ctx.scale(r, r * p.stretch)
        ctx.lineWidth = p.width * (1 - t * 0.68) / r
        ctx.strokeStyle = p.color
        outline(ctx)
        ctx.strokeStyle = IVORY
        ctx.globalAlpha = alpha * 0.76
        glint(ctx)
        break
      }
      case 'slash': {
        const r = p.size * (0.79 + 0.21 * ease)
        ctx.scale(r, r * p.stretch)
        slash(ctx)
        ctx.fillStyle = IVORY
        ctx.globalAlpha = alpha * 0.72
        slashEdge(ctx)
        break
      }
      case 'spark':
        ctx.scale(radius, radius * p.stretch)
        spark(ctx)
        if (radius > 5) {
          ctx.scale(0.71, 0.36)
          ctx.fillStyle = IVORY
          ctx.globalAlpha = alpha * 0.81
          spark(ctx)
        }
        break
      case 'star':
        ctx.scale(radius, radius * p.stretch)
        star(ctx)
        ctx.scale(0.5, 0.5)
        ctx.fillStyle = IVORY
        star(ctx)
        break
      case 'leaf': {
        const tilt = p.quiet ? 1 : 0.5 + 0.5 * Math.abs(Math.cos(p.spin * t))
        ctx.scale(radius, radius * tilt * p.stretch)
        leaf(ctx)
        ctx.globalAlpha = alpha * 0.46
        ctx.fillStyle = IVORY
        leafFold(ctx)
        break
      }
      case 'cross':
        ctx.scale(radius, radius * p.stretch)
        ctx.lineWidth = 0.62
        ctx.strokeStyle = p.color
        cross(ctx)
        break
      case 'dot':
        ctx.scale(radius, radius * p.stretch)
        disk(ctx)
    }
  } finally {
    ctx.restore()
  }
}

const PASS = Object.freeze({ glow: 0, ring: 1, slash: 1, dot: 2, spark: 2, leaf: 2, star: 3, cross: 3 })
const RANGE_FIELDS = {
  size: [1, 0.01, 1024], life: [0.3, 0.01, 10], delay: [0, 0, 10],
  start: [0, -2048, 2048], travel: [0, -4096, 4096],
  spin: [0, -TAU * 8, TAU * 8], turn: [0, -TAU * 8, TAU * 8],
  fall: [0, -4096, 4096], lift: [0, -4096, 4096]
}
const RECIPE_FIELDS = new Set(['tone', 'accent', 'priority', 'layers', 'icon', 'fixed'])
const LAYER_FIELDS = new Set([
  ...Object.keys(RANGE_FIELDS), 'kind', 'count', 'color', 'width', 'stretch',
  'alpha', 'direction', 'spread', 'contract'
])

function checkFields(label, obj, allowed) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new TypeError(label + '.' + key + ' is unknown')
  }
}

function hex(value) {
  if (typeof value !== 'string') return null
  if (/^#[0-9a-f]{6}$/i.test(value)) return value
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return '#' + value[1] + value[1] + value[2] + value[2] + value[3] + value[3]
  }
  return null
}

function bounded(value, label, min, max, integer = false) {
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new RangeError(label + ' must be ' + (integer ? 'an integer ' : '') + 'in [' + min + ', ' + max + ']')
  }
  return value
}

function compileLayer(name, layer) {
  if (typeof layer?.kind !== 'string' || !Object.hasOwn(PASS, layer.kind)) {
    throw new TypeError(name + '.kind is unknown')
  }
  checkFields(name, layer, LAYER_FIELDS)
  if (layer.contract !== undefined && typeof layer.contract !== 'boolean') {
    throw new TypeError(name + '.contract must be true or false')
  }
  if (layer.size === undefined) throw new TypeError(name + '.size is required')
  const count = bounded(layer.count ?? 1, name + '.count', 1, 256, true)
  const color = layer.color ?? 'tone'
  if (!['tone', 'core', 'accent'].includes(color) && !hex(color)) {
    throw new TypeError(name + '.color must be tone, core, accent or a hex RGB color')
  }
  const out = {
    kind: layer.kind, count, pass: PASS[layer.kind], color: hex(color) ?? color,
    width: bounded(layer.width ?? 1.6, name + '.width', 0.01, 256),
    stretch: bounded(layer.stretch ?? 1, name + '.stretch', 0.01, 32),
    alpha: bounded(layer.alpha ?? 1, name + '.alpha', 0, 1),
    direction: bounded(layer.direction ?? 0, name + '.direction', -TAU * 8, TAU * 8),
    spread: bounded(layer.spread ?? (count === 1 ? 0 : TAU), name + '.spread', 0, TAU),
    contract: layer.contract === true
  }
  for (const [field, [fallback, min, max]] of Object.entries(RANGE_FIELDS)) {
    const value = layer[field] ?? fallback
    if (Array.isArray(value)) {
      if (value.length !== 2) throw new TypeError(name + '.' + field + ' must be [min,max]')
      const lo = bounded(value[0], name + '.' + field, min, max)
      out[field] = [lo, bounded(value[1], name + '.' + field, lo, max)]
    } else {
      out[field] = [bounded(value, name + '.' + field, min, max), value]
    }
  }
  return out
}

function compileRecipe(name, recipe) {
  if (!name || !Array.isArray(recipe?.layers) || !recipe.layers.length || recipe.layers.length > 32) {
    throw new TypeError('A named recipe needs 1–32 layers')
  }
  checkFields(name, recipe, RECIPE_FIELDS)
  if (recipe.fixed !== undefined && typeof recipe.fixed !== 'boolean') {
    throw new TypeError(name + '.fixed must be true or false')
  }
  const tone = hex(recipe.tone ?? MINT)
  const accent = hex(recipe.accent ?? LIME)
  if (!tone || !accent) throw new TypeError(name + ' needs hex RGB colors')
  const priority = bounded(recipe.priority ?? 1, name + '.priority', 0, 3, true)
  const layers = Array.from(recipe.layers, (layer, i) => compileLayer(name + '.layers[' + i + ']', layer))
  const duration = Math.max(...layers.map(layer => layer.life[1] + layer.delay[1]))
  const icon = recipe.icon ?? (layers.some(layer => layer.kind === 'cross') ? 'cross' : 'star')
  if (!['star', 'cross', 'leaf', 'dot'].includes(icon)) throw new TypeError(name + '.icon is unknown')
  return { tone, accent, priority, duration, layers, icon, fixed: recipe.fixed === true }
}

// Built-ins compile once. Each instance has independent counters, tint, RNG and
// pool. User recipes are validated and copied at creation, outside of the loop.
const defaults = new Map(Object.entries(recipes).map(([name, recipe]) => [name, compileRecipe(name, recipe)]))
export const particleEvents = Object.freeze([...defaults.keys()])

/** A writable, plain-data copy, suitable for a custom preset or a JSON editor. */
export function getParticlePreset(name) {
  return defaults.has(name) ? JSON.parse(JSON.stringify(recipes[name])) : null
}

function initialSeed(value) {
  if (!Number.isSafeInteger(value)) throw new TypeError('seed must be a safe integer')
  return value >>> 0
}

/** Create an isolated, deterministic burst renderer. See index.d.ts for types. */
export function createParticles({ seed = 1, maxParticles = 420, reducedMotion = false, presets = {} } = {}) {
  bounded(maxParticles, 'maxParticles', 0, 4096, true)
  const registry = new Map(defaults)
  for (const [name, recipe] of Object.entries(presets)) registry.set(name, compileRecipe(name, recipe))

  const pool = Array.from({ length: maxParticles }, () => ({}))
  let active = 0
  let sequence = 0
  let quiet = Boolean(reducedMotion)
  let origin = initialSeed(seed)
  let state = origin

  // Mulberry32. Randomness is consumed on emit only, never by draw or update.
  function random() {
    state = (state + 0x6d2b79f5) >>> 0
    let n = Math.imul(state ^ (state >>> 15), state | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
  function sample(range) {
    return range[0] === range[1] ? range[0] : range[0] + (range[1] - range[0]) * random()
  }

  function acquire(priority) {
    const budget = quiet ? Math.min(32, maxParticles) : maxParticles
    if (active < budget) return pool[active++]
    // Exhaustion evicts the oldest eligible effect in the lowest priority tier.
    // Never evict this burst's own leading layers to make room for its details.
    let first
    for (let i = 0; i < active; i++) {
      const p = pool[i]
      if (p.sequence === sequence || p.priority > priority) continue
      if (!first || p.priority < first.priority ||
        (p.priority === first.priority && p.sequence < first.sequence)) first = p
    }
    return first
  }

  function emit(name, x, y, options = {}) {
    const recipe = registry.get(name)
    const scale = options?.scale ?? 1
    const facing = recipe?.fixed ? 0 : options?.angle ?? 0
    if (!recipe || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(facing) ||
        !Number.isFinite(scale) || scale <= 0 || !maxParticles) return 0
    const size = Math.max(0.01, Math.min(8, scale))
    const tone = hex(options?.color) ?? recipe.tone
    sequence++

    if (quiet) {
      // One small, stationary, fading mark. No bloom, spin, travel or delayed burst.
      const p = acquire(recipe.priority)
      if (!p) return 0
      p.x = x
      p.y = y
      p.kind = recipe.icon
      p.pass = PASS[recipe.icon]
      p.priority = recipe.priority
      p.sequence = sequence
      p.quiet = true
      p.age = p.start = p.travel = p.fall = p.lift = p.angle = p.turn = p.spin = 0
      p.stretch = 1
      p.alpha = 0.8
      p.life = 0.24
      p.size = Math.min(12, (6 + recipe.priority) * size)
      p.color = tone
      return 1
    }

    let added = 0
    for (const layer of recipe.layers) {
      const step = layer.spread / layer.count
      const offset = facing % TAU + layer.direction + (layer.spread === TAU ? random() * TAU : 0)
      const color = layer.color === 'tone' ? tone : layer.color === 'accent' ? recipe.accent :
        layer.color === 'core' ? IVORY : layer.color
      for (let i = 0; i < layer.count; i++) {
        const p = acquire(recipe.priority)
        if (!p) return added
        p.x = x
        p.y = y
        p.kind = layer.kind
        p.pass = layer.pass
        p.priority = recipe.priority
        p.sequence = sequence
        p.quiet = false
        p.stretch = layer.stretch
        p.alpha = layer.alpha
        p.color = color
        p.contract = layer.contract
        p.width = layer.width * size
        p.life = sample(layer.life)
        p.age = -sample(layer.delay)
        p.size = sample(layer.size) * size
        p.start = sample(layer.start) * size
        p.travel = sample(layer.travel) * size
        p.lift = sample(layer.lift) * size
        p.fall = sample(layer.fall) * size
        p.turn = sample(layer.turn)
        p.spin = sample(layer.spin)
        const jitter = step ? (random() - 0.5) * 0.72 : 0
        p.angle = offset + step * (i + 0.5 + jitter) - layer.spread * 0.5
        added++
      }
    }
    return added
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return
    // Stable in-place compaction keeps draw order independent of frame rate.
    let alive = 0
    for (let i = 0; i < active; i++) {
      const p = pool[i]
      p.age += dt
      if (p.age + 1e-10 >= p.life) continue
      if (alive !== i) {
        pool[i] = pool[alive]
        pool[alive] = p
      }
      alive++
    }
    active = alive
  }

  function draw(ctx) {
    if (!active) return
    const alpha = ctx.globalAlpha
    ctx.save()
    try {
      ctx.lineCap = 'round'
      ctx.shadowColor = 'transparent'
      ctx.setLineDash?.([])
      if (ctx.filter && ctx.filter !== 'none') ctx.filter = 'none'
      for (let pass = 0; pass < 4; pass++) {
        if (pass < 2) ctx.globalCompositeOperation = pass === 0 ? 'lighter' : 'source-over'
        for (let i = 0; i < active; i++) {
          const p = pool[i]
          if (p.pass === pass && p.age >= -1e-10) paintParticle(ctx, p, alpha)
        }
      }
    } finally {
      ctx.restore()
    }
  }

  function clear() {
    active = 0
    sequence = 0
  }
  function reset(nextSeed = origin) {
    origin = initialSeed(nextSeed)
    state = origin
    clear()
  }
  function setReducedMotion(enabled) {
    if (Boolean(enabled) !== quiet) {
      clear()
      quiet = Boolean(enabled)
    }
  }
  function duration(name) {
    const item = registry.get(name)
    return !item ? 0 : quiet ? 0.24 : item.duration
  }

  return Object.freeze({
    emit, update, draw, clear, reset, setReducedMotion, duration,
    names: Object.freeze([...registry.keys()]),
    maxParticles,
    get count() { return active },
    get remaining() {
      let end = 0
      for (let i = 0; i < active; i++) end = Math.max(end, pool[i].life - pool[i].age)
      return end
    },
    get reducedMotion() { return quiet }
  })
}
