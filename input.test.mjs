import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, W, H } from './battle.js?v=4'

// Run the browser entry point in its own Node test process. Only the platform
// (DOM, drawing and clock) is fake. Pointer handlers, frame and Battle are real.
const noop = () => {}
const gradient = () => ({ addColorStop: noop })
const ctx = new Proxy({
  createLinearGradient: gradient, createRadialGradient: gradient,
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
}, { get: (obj, key) => obj[key] ?? noop })
function element(id) {
  const classes = new Set()
  return {
    id, style: { setProperty: noop }, append: noop, focus: noop, setAttribute: noop,
    querySelector: () => ({}), getContext: () => ctx, setPointerCapture: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: id === 'move' ? 200 : W, height: H }),
    classList: {
      toggle: (k, on) => on ? classes.add(k) : classes.delete(k),
      remove: k => classes.delete(k), contains: k => classes.has(k)
    }
  }
}
const elements = new Map()
function get(id) {
  if (!elements.has(id)) elements.set(id, element(id))
  return elements.get(id)
}
let frame, now = 0
Object.assign(globalThis, {
  window: new EventTarget(), Image: class {}, ImageData: class {},
  document: Object.assign(new EventTarget(), {
    body: element('body'), documentElement: {}, getElementById: get, createElement: element
  }),
  matchMedia: () => ({ matches: true }),
  requestAnimationFrame: callback => { frame = callback }
})
performance.now = () => now
await import('./main.js')

function draw(ms) {
  now += ms
  frame(now)
}
function pointer(type, id = 1, control = 'screen', x = 550, y = 140, pointerType = 'touch') {
  const target = get(control)
  target['on' + type]({ type, pointerId: id, currentTarget: target, target, pointerType,
    clientX: x, clientY: y, timeStamp: now, button: 0, preventDefault: noop })
}

let game
test.beforeEach(t => {
  now = 0
  const begin = t.mock.method(Battle.prototype, 'begin')
  get('start').onclick()
  game = begin.mock.calls[0].this
  game.schedule = [{ at: Infinity }]
  // The opening magnum's 105 ms cooldown masks a repeated tap in a 100 ms frame.
  game.hero.mag = 1
  game.hero.power = 2
})

test('one released tap fires one spread across all twelve ticks of a 100 ms draw', () => {
  pointer('pointerdown')
  pointer('pointerup')
  pointer('lostpointercapture')
  draw(100)
  assert.equal(Math.round(game.t * 120), 12)
  assert.equal(game.hero.rounds, 1)
  assert.equal(game.bolts.length, 3)
  assert.equal(new Set(game.bolts.map(b => b.angle)).size, 3)
  draw(100)
  assert.equal(game.hero.rounds, 1)
})

test('draws without physics ticks cannot consume a short tap', () => {
  pointer('pointerdown')
  draw(3)
  pointer('pointerup')
  draw(4)
  assert.equal(game.hero.rounds, 0)
  draw(93)
  assert.equal(game.hero.rounds, 1)
})

test('a brief press spanning a slow draw cannot fire before it started', () => {
  now = 96
  pointer('pointerdown')
  draw(4)
  pointer('pointerup')
  draw(100)
  assert.equal(game.hero.rounds, 1)
})

test('a press exactly on tick 3 fires again on tick 24 after switching to 60 Hz', () => {
  now = 25
  pointer('pointerdown')
  draw(75)
  for (let i = 0; i < 6; i++) draw(1000 / 60)
  assert.equal(Math.round(game.t * 120), 24)
  assert.equal(game.hero.rounds, 4)
})

for (const frames of [[100, 100], [3, 10, 48, 6, 33, 83, 17], Array(20).fill(10)]) {
  test('holding repeats for 200 ms across ' + frames.length + ' draws and stops on release', () => {
    pointer('pointerdown')
    frames.forEach(draw)
    assert.equal(game.hero.rounds, 4)
    pointer('pointerup')
    draw(100)
    assert.equal(game.hero.rounds, 4)
  })
}

test('a second tap on the next tick survives cooldown, with its own aim', () => {
  pointer('pointerdown')
  draw(9)
  pointer('pointerup')
  pointer('pointerdown', 2, 'screen', 50)
  pointer('pointerup', 2, 'screen', 50)
  draw(9)
  draw(100)
  assert.equal(game.hero.rounds, 2)
  assert.deepEqual(game.bolts.map(b => Math.sign(b.vx)), [1, 1, 1, -1, -1, -1])
})

test('one thumb can reverse, jump twice and release without interrupting the firing thumb', () => {
  pointer('pointerdown', 2, 'right', 150, 200)
  pointer('pointerdown')
  pointer('pointermove', 1, 'screen', 40)
  pointer('pointermove', 2, 'right', 150, 170)
  draw(100)
  assert.ok(game.hero.vx > 0 && game.hero.vy < 0)
  assert.equal(game.hero.jumps, 1)
  assert.equal(game.hero.rounds, 2)
  assert.ok(game.bolts.every(b => b.vx < 0))
  pointer('pointermove', 2, 'right', 50, 195)
  pointer('pointermove', 2, 'right', 50, 160)
  draw(100)
  assert.equal(game.hero.jumps, 0)
  assert.ok(get('left').classList.contains('down'))
  pointer('pointerup', 2, 'right')
  draw(100)
  assert.ok(!get('left').classList.contains('down'))
  assert.equal(game.hero.vx, 0)
  assert.equal(game.hero.rounds, 6)
})

for (const end of ['pointercancel', 'lostpointercapture']) {
  test(end + ' drops an unconsumed tap and stops held fire without releasing movement', () => {
    pointer('pointerdown', 2, 'left', 50, 200)
    pointer('pointerdown')
    draw(3)
    pointer(end)
    draw(97)
    assert.equal(game.hero.rounds, 0)
    assert.ok(game.hero.vx < 0)
    pointer('pointerdown')
    draw(100)
    assert.equal(game.hero.rounds, 2)
    pointer(end)
    draw(100)
    assert.equal(game.hero.rounds, 2)
    assert.ok(game.hero.vx < 0)
    pointer(end, 2, 'left')
    draw(100)
    assert.equal(game.hero.vx, 0)
  })
}

test('cancelling during impact freeze discards the pending shot', () => {
  game.freeze = .035
  pointer('pointerdown')
  draw(10)
  pointer('pointercancel')
  draw(100)
  assert.equal(game.hero.rounds, 0)
})

test('manual tap yields to movement assist on subsequent ticks in the same draw', () => {
  const enemy = game.spawn('golem', -1)
  enemy.x = 160
  pointer('pointerdown', 2, 'right', 150, 200)
  pointer('pointerdown')
  pointer('pointerup')
  draw(100)
  assert.equal(game.hero.rounds, 2)
  assert.deepEqual(game.bolts.map(b => Math.sign(b.vx)), [1, 1, 1, -1, -1, -1])
})

test('a manual tap during assisted fire keeps its target until the weapon is ready', () => {
  game.spawn('golem', -1).x = 160
  pointer('pointerdown', 2, 'right', 150, 200)
  draw(10)
  pointer('pointerdown')
  pointer('pointerup')
  draw(90)
  assert.deepEqual(game.bolts.map(b => Math.sign(b.vx)), [-1, -1, -1, 1, 1, 1])
})

test('with assist off, releasing the shooting thumb leaves only movement', t => {
  get('assist').onclick()
  t.after(() => get('assist').onclick())
  game.spawn('golem', -1).x = 160
  pointer('pointerdown', 2, 'right', 150, 200)
  pointer('pointerdown')
  draw(100)
  pointer('pointerup')
  draw(100)
  assert.equal(game.hero.rounds, 2)
  assert.ok(game.hero.vx > 0)
})

test('an interrupted slide and beam press do not activate on the next tick', () => {
  game.charge(100)
  game.spawn('golem', -1).x = 160
  pointer('pointerdown', 2, 'right', 150, 200)
  pointer('pointermove', 2, 'right', 150, 165)
  pointer('pointerdown', 3, 'beam')
  pointer('pointercancel', 2, 'right')
  pointer('lostpointercapture', 3, 'beam')
  draw(100)
  assert.equal(game.hero.beam, 0)
  assert.ok(game.hero.grounded)
  assert.equal(game.hero.rounds, 0)
})

test('cancelling a second contact preserves an earlier tap during impact freeze', () => {
  game.freeze = .035
  pointer('pointerdown')
  pointer('pointerup')
  pointer('pointerdown', 2, 'screen', 40)
  pointer('pointercancel', 2, 'screen', 40)
  draw(100)
  draw(100)
  assert.equal(game.hero.rounds, 1)
  assert.ok(game.bolts.every(b => b.vx > 0))
})

test('mouse release returns to hover without repeating the click', () => {
  game.hero.power = 0
  for (const type of ['pointerdown', 'pointerup', 'pointermove'])
    pointer(type, 1, 'screen', 40, 140, 'mouse')
  draw(100)
  draw(100)
  assert.equal(game.hero.rounds, 1)
  assert.equal(game.bolts.length, 1)
  assert.equal(game.hero.facing, -1)
})

test('resetting controls clears pending and held inputs across pause and resume', () => {
  pointer('pointerdown')
  pointer('pointerdown', 2, 'jump')
  draw(4)
  get('pause').onclick()
  get('resume').onclick()
  draw(100)
  assert.equal(game.hero.rounds, 0)
  assert.ok(game.hero.grounded)
})

test('overlapping touch cancellation leaves keyboard jump and beam requests intact', () => {
  game.charge(100)
  for (const code of ['Space', 'KeyE'])
    window.dispatchEvent(Object.assign(new Event('keydown'), { code }))
  pointer('pointerdown', 2, 'jump')
  pointer('pointerdown', 3, 'beam')
  pointer('pointercancel', 2, 'jump')
  pointer('pointercancel', 3, 'beam')
  draw(100)
  assert.ok(game.hero.vy < 0 && game.hero.beam > 0)
  assert.equal(game.hero.jumps, 1)
})
