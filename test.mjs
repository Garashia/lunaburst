import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, W, H, floor, ledges } from './battle.js'

const hz = 120
const dt = 1 / hz
const advance = (game, seconds, input = {}) => {
  for (let frame = 0; frame < Math.round(seconds * hz); ++frame)
    game.tick(dt, input)
}

function until(game, predicate, limit = 3, input = {}) {
  for (let frame = 0; frame < limit * hz && !predicate(); ++frame)
    game.tick(dt, input)
  assert.ok(predicate(), 'Timed out at ' + game.t.toFixed(2) + 's in wave ' + game.wave)
}

// Keep a future spawn pending while a unit test exercises one mechanic.
// The playthroughs below use the complete, unmodified game.
function arena() {
  const sounds = []
  const game = new Battle(name => sounds.push(name))
  game.schedule = [{ at: Infinity }]
  return { game, hero: game.hero, sounds }
}

test('moving and braking stay inside the single screen, even with opposing inputs', () => {
  const { game, hero } = arena()
  const start = hero.x
  advance(game, .25, { left: true, right: true })
  assert.equal(hero.x, start)
  advance(game, .4, { left: true })
  assert.ok(hero.x < start && hero.vx < 0)
  advance(game, .3)
  assert.equal(hero.vx, 0)
  advance(game, 4, { left: true })
  assert.ok(hero.x > 0 && hero.x < W / 10)
  assert.equal(hero.vx, 0)
  advance(game, 5, { right: true })
  assert.ok(hero.x > W * .9 && hero.x < W)
  assert.equal(hero.vx, 0)
  assert.equal(hero.y, floor)
})

test('jump passes through a ledge, lands on it and permits a late jump after leaving', () => {
  const { game, hero, sounds } = arena()
  const [x, y, width] = ledges[1]
  hero.x = x + width / 2
  game.tick(dt, { jump: true })
  until(game, () => hero.y < y)
  assert.ok(!hero.grounded && hero.vy < 0)
  until(game, () => hero.grounded)
  assert.equal(hero.y, y)
  assert.ok(sounds.includes('land'))
  until(game, () => !hero.grounded, 2, { right: true })
  game.tick(dt, { jump: true })
  assert.ok(hero.vy < 0)
  assert.equal(sounds.at(-1), 'jump')
  game.tick(dt, { jump: true })
  assert.equal(sounds.at(-1), 'double')
})

test('double jump can reach the high ledge, but a third jump needs a landing', () => {
  const { game, hero, sounds } = arena()
  const top = Math.min(...ledges.map(([, y]) => y))
  game.tick(dt, { jump: true })
  until(game, () => hero.vy >= 0)
  game.tick(dt, { jump: true })
  assert.ok(hero.vy < 0)
  const speed = hero.vy
  game.tick(dt, { jump: true })
  assert.ok(hero.vy > speed)
  assert.deepEqual(sounds.filter(s => s === 'jump' || s === 'double'), ['jump','double'])
  until(game, () => hero.grounded)
  assert.equal(hero.y, top)
  game.tick(dt, { jump: true })
  assert.ok(hero.vy < 0)
})

test('a jump pressed just before landing is buffered', () => {
  const { game, hero } = arena()
  Object.assign(hero, { y: floor - 3, vy: 200, grounded: false, jumps: 0, coyote: 0 })
  game.tick(dt, { jump: true })
  assert.ok(hero.vy > 0)
  until(game, () => hero.vy < 0, .15)
  assert.ok(!hero.grounded)
})

test('holding fire repeats shots while running backwards, releasing stops them', () => {
  const { game, hero, sounds } = arena()
  const aim = { x: 20, y: 55 }
  const start = hero.x
  advance(game, .2, { aim })
  advance(game, .2, { fire: true })
  assert.equal(game.bolts.length, 0)
  advance(game, 1, { right: true, fire: true, aim })
  const count = () => sounds.filter(s => s === 'shot').length
  const shots = count()
  assert.ok(shots >= 5 && shots < 30)
  assert.ok(hero.x > start && hero.facing === -1)
  assert.ok(game.bolts.length && game.bolts.every(b => b.vx < 0 && b.vy < 0))
  advance(game, 2, { aim })
  assert.equal(count(), shots)
  assert.equal(game.bolts.length, 0)
})

test('distant aim reaches the touched pixel from the actual muzzle in every quadrant', () => {
  for (const x of [16, W / 2, W - 16]) for (const y of [24, H - 16]) {
    const { game, hero } = arena()
    hero.y = H / 2 + 21
    game.tick(dt, { aim: { x, y }, fire: true })
    const [b] = game.bolts
    const dx = x - b.x, dy = y - b.y
    assert.ok(dx * b.vx + dy * b.vy > 0, 'shot points away from target')
    const miss = Math.abs(dx * b.vy - dy * b.vx) / Math.hypot(b.vx, b.vy)
    assert.ok(miss < .5, 'missed target by ' + miss + ' pixels')
  }
})

test('a single tap hits enemies inside the barrel and just above the hat', () => {
  for (const [dx,dy] of [[24,0],[-24,0],[14,-17],[0,-43],[0,43]]) {
    const { game, hero } = arena()
    hero.y = H / 2 + 21
    const e = game.spawn('bat', 1)
    e.x = hero.x + dx
    e.base = e.y = hero.y - 21 + dy
    game.tick(dt, { aim: { x: e.x, y: e.y }, fire: true })
    advance(game, .15)
    assert.ok(e.hp < e.maxHp, 'untouched bat at offset ' + [dx,dy])
  }
})

test('a bolt hits only one overlapping target and a kill awards points and a star', () => {
  const { game, hero } = arena()
  const aim = { x: hero.x + 27, y: hero.y - 21 }
  const [front, back] = [game.spawn('bat', 1), game.spawn('bat', 1)]
  for (const e of [front,back]) Object.assign(e, aim, { base: aim.y })
  front.hp = 1
  game.tick(dt, { aim, fire: true })
  assert.equal(front.hp, 0)
  assert.equal(back.hp, back.maxHp)
  assert.equal(game.kills, 1)
  assert.equal(game.combo, 1)
  assert.equal(game.bestCombo, 1)
  assert.ok(game.score > 0)
  assert.ok(game.items.some(i => i.kind === 'star') || hero.stars > 0)
  game.enemies.length = 0
  until(game, () => game.combo === 0, 10)
  assert.equal(game.bestCombo, 1)
})

test('stars trigger temporary three-way fire, then shots return to normal', () => {
  const { game, hero, sounds } = arena()
  const aim = { x: W - 20, y: 110 }
  for (let i = 0; i < 20 && !hero.power; i++) {
    game.items.push({ kind: 'star', x: hero.x + 44, y: hero.y - 20, ttl: 3 })
    until(game, () => game.items.length === 0)
  }
  assert.ok(hero.power > 0 && sounds.includes('power'))
  assert.equal(hero.stars, 0)
  game.tick(dt, { fire: true, aim })
  assert.equal(game.bolts.length, 3)
  assert.ok(game.bolts.every(b => b.power))
  assert.equal(new Set(game.bolts.map(b => b.angle)).size, 3)
  advance(game, hero.power + 2)
  assert.equal(hero.power, 0)
  game.tick(dt, { fire: true, aim })
  assert.equal(game.bolts.length, 1)
  assert.equal(game.bolts[0].power, false)
})

test('simultaneous projectiles cost one heart, invulnerability wears off and healing caps at full', () => {
  const { game, hero } = arena()
  const full = hero.hp
  game.combo = game.bestCombo = 4
  game.streak = 1
  function hit() {
    game.bullets.push({ x: hero.x, y: hero.y - 20, r: 5, vx: 0, vy: 0 })
  }
  hit()
  hit()
  game.tick(dt)
  assert.equal(hero.hp, full - 1)
  assert.equal(game.combo, 0)
  assert.equal(game.bestCombo, 4)
  assert.ok(hero.inv > 0)
  hit()
  game.tick(dt)
  assert.equal(hero.hp, full - 1)
  until(game, () => hero.inv === 0, 5)
  hit()
  game.tick(dt)
  assert.equal(hero.hp, full - 2)
  for (let i = 0; i < 3; i++)
    game.items.push({ kind: 'heart', x: hero.x, y: hero.y - 20, ttl: 1 })
  game.tick(dt)
  assert.equal(hero.hp, full)
})

test('boss telegraphs falling projectiles before releasing them', () => {
  const game = new Battle()
  game.begin(5)
  until(game, () => game.warnings.length > 0, 15)
  const warning = game.warnings.find(w => Math.abs(w.x - game.hero.x) < 1)
  assert.ok(warning && warning.ttl > 0)
  const falling = () => game.bullets.some(b =>
    Math.abs(b.x - warning.x) < .01 && b.vx === 0 && b.vy > 0)
  assert.ok(!falling())
  until(game, falling, warning.ttl + 1)
  assert.ok(!game.warnings.includes(warning))
})

function checkFinished(game, outcome) {
  assert.equal(game.outcome, outcome)
  const result = () => [game.outcome,game.score,game.kills,game.wave,game.hero.hp,game.hero.x,game.hero.y]
  const end = result()
  advance(game, 3, { right: true, jump: true, aim: { x: 320, y: 72 }, fire: true })
  assert.deepEqual(result(), end)
}

test('an idle player can lose, with no further damage or input after the result', () => {
  const game = new Battle()
  until(game, () => game.outcome, 60)
  assert.equal(game.hero.hp, 0)
  checkFinished(game, 'lose')
})

test('normal movement, jumping and aimed fire clear all five waves at 120 Hz', t => {
  const game = new Battle()
  const waves = new Set()
  const types = new Set()
  let right = true
  for (let frame = 0; !game.outcome && frame < 240 * hz; frame++) {
    const hero = game.hero
    waves.add(game.wave)
    // Patrol the arena, hopping periodically and touching the nearest visible foe.
    if (hero.x > W - 70) right = false
    if (hero.x < 70) right = true
    let aim, nearest = Infinity
    for (const e of game.enemies) {
      types.add(e.type)
      if (e.x < 0 || e.x > W || e.y < 0 || e.y > H) continue
      const distance = Math.hypot(e.x - hero.x, e.y - hero.y + 21)
      if (distance < nearest) {
        aim = { x: e.x, y: e.y }
        nearest = distance
      }
    }
    const jump = frame % (2 * hz) === 0
    game.tick(dt, { right, left: !right, jump, aim, fire: !!aim })
    assert.ok(hero.x >= 0 && hero.x <= W && hero.y >= 0 && hero.y <= floor)
    assert.ok(Number.isFinite(game.score))
  }
  t.diagnostic(game.t.toFixed(2) + 's, ' + game.kills + ' kills, ' + game.hero.hp + ' HP, score ' + game.score)
  assert.deepEqual([...waves], [1,2,3,4,5])
  for (const type of ['bat','slime','orb','boss']) assert.ok(types.has(type))
  assert.ok(game.kills > 0 && game.score > 0 && game.hero.hp > 0)
  checkFinished(game, 'win')
  assert.equal(game.enemies.length + game.bullets.length + game.warnings.length, 0)
})
