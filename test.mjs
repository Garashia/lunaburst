import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, W, H, floor, ledges, grip, MAG_TIME, BEAM_TIME, LOSS_TIME } from './battle.js?v=4'
import { TouchAssist, slide } from './touch.js?v=4'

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

function foe(game, type, dx, dy = 0) {
  const e = game.spawn(type, Math.sign(dx) || 1)
  e.x = game.hero.x + dx
  e.base = e.y = game.hero.y - grip + dy
  return e
}

function bullet(game, dx, dy = 0) {
  const b = { x: game.hero.x + dx, y: game.hero.y - grip + dy, vx: 0, vy: 0, r: 5 }
  game.bullets.push(b)
  return b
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
  assert.ok(hero.rounds >= 10 && hero.rounds < 30)
  for (const s of ['magnum','shot','echo']) assert.ok(sounds.includes(s))
  assert.ok(hero.x > start && hero.facing === -1 && hero.walk > 0)
  assert.ok(game.bolts.length && game.bolts.every(b => b.vx < 0 && b.vy < 0))
  const fired = hero.rounds
  advance(game, 2, { aim })
  assert.equal(hero.rounds, fired)
  assert.equal(game.bolts.length, 0)
})

test('a fresh tap during magnum recoil fires once in its original direction', () => {
  const { game, hero } = arena()
  const aim = { x: W - 20, y: 155 }
  game.tick(dt, { fire: true, aim })
  game.tick(dt)
  game.tick(dt, { fire: true, aim: { x: 40, y: 155 } })
  advance(game, .2, { aim })
  assert.equal(hero.rounds, 2)
  assert.ok(game.bolts.some(b => b.vx < 0))
})

test('strafing and facing changes keep the same stride timing and leave short trails', () => {
  const forward = arena(), backward = arena()
  for (const right of [true, false]) {
    const move = { right, left: !right }
    const aim = { x: right ? 1 : W - 1, y: floor - grip }
    advance(forward.game, .55, move)
    advance(backward.game, .55, { ...move, aim, fire: true })
    const { hero, game } = backward
    assert.equal(hero.facing, -forward.hero.facing)
    assert.equal(hero.x, forward.hero.x)
    assert.equal(Math.abs(hero.walk), Math.abs(forward.hero.walk))
    assert.ok(game.ghosts.length && game.ghosts.every(p => p.facing === hero.facing))
  }
  advance(backward.game, .5)
  assert.equal(backward.game.ghosts.length, 0)
})

test('distant aim reaches the touched pixel from the actual muzzle in every quadrant', () => {
  for (const x of [16, W / 2, W - 16]) for (const y of [24, H - 16]) {
    const { game, hero } = arena()
    hero.y = H / 2 + grip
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
    hero.y = H / 2 + grip
    hero.mag = MAG_TIME
    const e = foe(game, 'bat', dx, dy)
    game.tick(dt, { aim: { x: e.x, y: e.y }, fire: true })
    advance(game, .15)
    assert.ok(e.hp < e.maxHp, 'untouched bat at offset ' + [dx,dy])
  }
})

test('a star hits only one overlapping target and a kill awards points and a pickup', () => {
  const { game, hero } = arena()
  hero.mag = MAG_TIME
  const aim = { x: hero.x + 27, y: hero.y - grip }
  const front = foe(game, 'bat', 27), back = foe(game, 'bat', 27)
  front.hp = 1
  game.tick(dt, { aim, fire: true })
  assert.equal(hero.blast, 'star')
  assert.equal(front.hp, 0)
  assert.equal(back.hp, back.maxHp)
  assert.equal(game.kills, 1)
  assert.equal(game.combo, 1)
  assert.equal(game.bestCombo, 1)
  assert.ok(game.score > 0)
  assert.ok(hero.meter > 0)
  assert.ok(game.items.some(i => i.kind === 'star') || hero.stars > 0)
  game.enemies.length = 0
  until(game, () => game.combo === 0, 10)
  assert.equal(game.bestCombo, 1)
})

test('magnum damages a cluster, clears nearby bullets, and waits for its recharge', () => {
  const { game, hero, sounds } = arena()
  const aim = { x: W - 5, y: hero.y - grip }
  const direct = foe(game, 'golem', 122)
  const near = foe(game, 'golem', 130, -44)
  const far = foe(game, 'golem', 135, -114)
  const erased = bullet(game, 122, -28), safe = bullet(game, 122, -102)
  game.tick(dt, { fire: true, aim })
  assert.equal(hero.blast, 'magnum')
  assert.equal(hero.mag, MAG_TIME)
  until(game, () => direct.hp < direct.maxHp)
  assert.ok(direct.hp < near.hp && near.hp < near.maxHp)
  assert.equal(far.hp, far.maxHp)
  assert.ok(game.freeze > 0 && game.shake > 0)
  assert.ok(!game.bullets.includes(erased) && game.bullets.includes(safe))
  assert.ok(hero.meter > 0)
  game.enemies.length = 0
  const blasts = () => sounds.filter(s => s === 'magnum').length
  until(game, () => game.t >= MAG_TIME - dt, MAG_TIME + 1, { fire: true, aim })
  assert.equal(blasts(), 1)
  until(game, () => blasts() === 2, .25, { fire: true, aim })
})

test('the fifth round sends three delayed piercing crescents down the original line', () => {
  const { game, hero } = arena()
  hero.mag = MAG_TIME
  hero.rounds = 4
  const aim = { x: W - 2, y: hero.y - grip }
  const targets = [foe(game, 'golem', 125), foe(game, 'golem', 235)]
  const shielded = bullet(game, 150), outside = bullet(game, 150, -80)
  game.tick(dt, { fire: true, aim })
  const blades = [...game.bolts]
  assert.equal(blades.length, 3)
  assert.ok(blades.every(b => b.type === 'echo' && b.angle === blades[0].angle))
  assert.equal(blades[0].delay, 0)
  assert.ok(blades[2].delay > blades[1].delay && blades[1].delay > 0)
  // Turning around must not rotate the queued echoes.
  advance(game, .2, { aim: { x: 0, y: 50 } })
  for (const blade of blades.slice(1)) {
    const gap = blades[0].age - blade.age
    assert.ok(Math.abs(gap - blade.layer * .068) < 1e-6)
  }
  advance(game, .55, { aim: { x: 0, y: 50 } })
  assert.equal(hero.facing, -1)
  const damage = blades.reduce((sum, b) => sum + b.damage, 0)
  for (const e of targets) {
    assert.equal(e.maxHp - e.hp, damage)
    assert.ok(blades.every(b => b.hit.has(e.id)))
  }
  assert.ok(!game.bullets.includes(shielded) && game.bullets.includes(outside))
})

test('repeated firing has bounded recoil, followed by a clean return to rest', () => {
  const { game, hero } = arena()
  const aim = { x: W - 2, y: hero.y - grip }
  const peaks = { magnum: 0, echo: 0, star: 0 }
  for (let i = 0; i < 4 * hz; i++) {
    game.tick(dt, { aim, fire: true })
    peaks[hero.blast] = Math.max(peaks[hero.blast], hero.recoil)
    assert.ok(hero.recoil >= 0 && hero.recoil < 8 && Math.abs(hero.spring) < 5)
  }
  assert.ok(peaks.magnum > peaks.echo && peaks.echo > peaks.star && peaks.star > 0)
  advance(game, 1)
  assert.equal(hero.recoil, 0)
  assert.ok(!hero.flash && !game.kick && Math.abs(hero.spring) < .01)
})

test('beam requires a full gauge, obeys touch over auto-aim, and cannot recharge itself', () => {
  const { game, hero, sounds } = arena()
  const left = foe(game, 'golem', -122), right = foe(game, 'golem', 225)
  game.charge(99)
  game.tick(dt, { beam: true })
  assert.ok(!game.laser && !hero.beam)
  game.items.push({ kind: 'star', x: hero.x, y: hero.y - 20, ttl: 1 })
  game.tick(dt)
  game.charge(200)
  assert.equal(hero.meter, 100)
  assert.equal(sounds.filter(s => s === 'ready').length, 1)
  assert.equal(hero.beam, 0)
  const onAxis = bullet(game, -85), aside = bullet(game, -85, -80)
  game.tick(dt, { beam: true })
  assert.equal(hero.beam, BEAM_TIME)
  assert.ok(game.laser.ex < hero.x && left.hp < left.maxHp)
  assert.equal(right.hp, right.maxHp)
  assert.ok(!game.bullets.includes(onAxis) && game.bullets.includes(aside))
  const aim = { x: W - 1, y: hero.y - grip }
  advance(game, .35, { aim, fire: true, beam: true })
  assert.ok(game.laser.ex > hero.x && right.hp < right.maxHp)
  assert.equal(game.bolts.length, 0)
  assert.equal(sounds.filter(s => s === 'beam').length, 1)
  game.charge(100)
  assert.equal(hero.meter, 0)
  game.enemies.length = 0
  advance(game, BEAM_TIME)
  assert.ok(!game.laser && !hero.beam)
  game.charge(10)
  assert.equal(hero.meter, 10)
})

test('beam startup briefly protects the player, then only aligned shots are cancelled', () => {
  const { game, hero } = arena()
  const aim = { x: W, y: hero.y - grip }
  const full = hero.hp
  game.charge(100)
  bullet(game, 0, grip - 12)
  game.tick(dt, { beam: true, aim })
  assert.equal(hero.hp, full)
  advance(game, .5, { aim })
  assert.ok(hero.beam > 0)
  bullet(game, 0, grip - 12)
  game.tick(dt, { aim })
  assert.equal(hero.hp, full - 1)
})

test('short jump, shot and beam gestures survive impact freeze', () => {
  for (const beam of [true,false]) {
    const { game, hero } = arena()
    const aim = { x: 45, y: 30 }
    game.freeze = .035
    game.charge(100)
    game.tick(dt, { jump: true, beam, aim, fire: true })
    assert.ok(hero.grounded && !hero.rounds && !hero.beam)
    until(game, () => !hero.grounded, .1)
    assert.ok(hero.vy < 0)
    if (beam) assert.ok(game.laser && hero.beam > 0 && game.laser.ex < hero.x)
    else assert.ok(game.bolts.length && game.bolts[0].vx < 0)
  }
})

test('stars trigger temporary three-way fire, then shots return to normal', () => {
  const { game, hero, sounds } = arena()
  const aim = { x: W - 20, y: 110 }
  for (let i = 0; i < 20 && !hero.power; i++) {
    game.items.push({ kind: 'star', x: hero.x + 44, y: hero.y - 20, ttl: 3 })
    until(game, () => game.items.length === 0)
  }
  assert.ok(hero.power > 0 && sounds.includes('power'))
  assert.ok(hero.meter > 0)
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

test('the body from boots to shoulders is vulnerable, the hat, coat and barrel are safe', () => {
  for (const [dx, height, vulnerable] of [
    [0,12,true], [0,35,true], [0,57,true], [8,25,true],
    [0,80,false], [20,55,false], [-20,22,false], [50,55,false]
  ]) {
    const { game, hero } = arena()
    const full = hero.hp
    bullet(game, dx, grip - height)
    game.tick(dt)
    assert.equal(hero.hp, full - Number(vulnerable), 'contact at ' + [dx,height])
  }
})

test('a lancer winds up, crosses the screen and exits without awarding a kill', () => {
  const { game, hero, sounds } = arena()
  const lancer = game.spawn('lancer', 1)
  const full = hero.hp
  until(game, () => lancer.charge > .4)
  assert.equal(lancer.vx, 0)
  assert.ok(!sounds.includes('rush'))
  until(game, () => sounds.includes('rush'))
  assert.ok(lancer.vx < 0 && lancer.charge === 0)
  until(game, () => !game.enemies.length, 4)
  assert.ok(hero.hp < full)
  assert.equal(game.kills, 0)
  assert.equal(sounds.filter(s => s === 'rush').length, 1)
})

test('a golem stops advancing to telegraph its three-way volley', () => {
  const { game } = arena()
  const golem = game.spawn('golem', -1)
  advance(game, .5)
  assert.ok(golem.x > 0 && golem.vx > 0)
  until(game, () => golem.charge > .4)
  assert.equal(golem.vx, 0)
  assert.equal(game.bullets.length, 0)
  until(game, () => game.bullets.length)
  assert.equal(game.bullets.length, 3)
  assert.ok(game.bullets.every(b => b.vx > 0))
  assert.equal(new Set(game.bullets.map(b => b.vy)).size, 3)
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

test('touch assist starts with a thumb gesture, yields to manual aim and then stops', () => {
  const { game } = arena()
  const assist = new TouchAssist()
  const far = foe(game, 'golem', 267)
  const close = foe(game, 'golem', -170)
  const point = (move = false,jump = false,manual = null) => assist.point(game,move,jump,manual)
  assert.equal(point(),null)
  assert.deepEqual(point(true),{x:close.x,y:close.y})
  assert.equal(point(true,false,{x:far.x,y:far.y}),null)
  game.t += .15
  assert.ok(point())
  game.t += .35
  assert.equal(point(),null)
  assert.ok(point(false,true))
  close.hp = 0
  assert.equal(point(true),null)
  close.hp = 5
  assist.reset()
  assert.equal(point(),null)
})

test('a new nearby threat can interrupt a stable touch lock', () => {
  const { game,hero } = arena()
  const assist = new TouchAssist()
  const left = foe(game,'golem',-190)
  const right = foe(game,'golem',200)
  const auto = () => assist.point(game,true,false,null)
  assert.equal(auto().x,left.x)
  right.x = hero.x + 189
  assert.equal(auto().x,left.x)
  right.x = hero.x + 97
  assert.equal(auto().x,right.x)
})

test('the movement pad ignores small drift and rearms jump on a short return swipe', () => {
  const p={role:'left',y0:97}
  assert.ok(!slide(p,101,91,100))
  assert.equal(p.role,'left')
  assert.ok(slide(p,125,64,100))
  assert.equal(p.role,'right')
  assert.ok(!slide(p,137,36,100))
  assert.ok(!slide(p,136,56,100))
  assert.ok(slide(p,70,30,100))
  assert.equal(p.role,'left')
})

test('a fatal hit ends a beam, freezes the battle and runs the defeat clock once', () => {
  const { game,hero,sounds } = arena()
  game.charge(100)
  game.tick(dt,{beam:true})
  advance(game,.35)
  assert.ok(game.laser)
  hero.hp=1
  bullet(game,0,grip-13)
  game.tick(dt)
  assert.equal(game.outcome,'lose')
  assert.ok(!game.laser&&!hero.beam&&!sounds.includes('hurt'))
  const state=JSON.stringify([hero,game.score,game.t])
  assert.equal(game.lossTime,0)
  advance(game,2,{jump:true,beam:true,right:true})
  assert.ok(game.lossTime<LOSS_TIME && game.lossTime>1.99)
  advance(game,1,{left:true,fire:true,aim:{x:30,y:45}})
  assert.equal(game.lossTime,LOSS_TIME)
  assert.equal(JSON.stringify([hero,game.score,game.t]),state)
})

test('an idle player can lose, with no further damage or input after the result', () => {
  const game = new Battle()
  until(game, () => game.outcome, 60)
  assert.equal(game.hero.hp, 0)
  checkFinished(game, 'lose')
})

test('normal movement, jumping and aimed fire clear all five waves at 120 Hz', t => {
  const sounds = []
  const game = new Battle(s => sounds.push(s))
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
      const distance = Math.hypot(e.x - hero.x, e.y - hero.y + grip)
      if (distance < nearest) {
        aim = { x: e.x, y: e.y }
        nearest = distance
      }
    }
    const jump = frame % (2 * hz) === 0
    const beam = !!aim && hero.meter === 100 && !hero.beam
    game.tick(dt, { right, left: !right, jump, aim, fire: !!aim, beam })
    assert.ok(hero.x >= 0 && hero.x <= W && hero.y >= 0 && hero.y <= floor)
    assert.ok(hero.meter >= 0 && hero.meter <= 100)
    assert.ok(Number.isFinite(game.score))
  }
  const beams = sounds.filter(s => s === 'beam').length
  t.diagnostic(game.t.toFixed(2) + 's, ' + game.kills + ' kills, ' + beams + ' beams, ' + game.hero.hp + ' HP, score ' + game.score)
  assert.deepEqual([...waves], [1,2,3,4,5])
  for (const type of ['bat','slime','orb','lancer','golem','boss']) assert.ok(types.has(type))
  for (const sound of ['shot','echo','magnum','ready','beam','jump']) assert.ok(sounds.includes(sound))
  assert.ok(game.kills > 0 && game.score > 0 && game.hero.hp > 0)
  checkFinished(game, 'win')
  assert.equal(game.enemies.length + game.bullets.length + game.warnings.length, 0)
})
