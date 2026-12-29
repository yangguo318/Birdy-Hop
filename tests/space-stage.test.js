'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const GameEngine = require('../game/engine')
const { GAME_STATE } = require('../game/config')
const { SPACE, createGate, safeCorridor, meteorCollision, advanceGates } = require('../game/space')
const { advancePickups } = require('../game/pickups')
const { seeded, runSeries } = require('../tools/balance')

const tick = 1 / 60
function reachThreshold(options = {}) {
  const engine = new GameEngine({ random: seeded(839), ...options })
  engine.setViewport(390, 0, 844)
  engine.start()
  engine.score = 149
  engine.obstacles[0].x = engine.bird.x - engine.obstacles[0].width
  engine.obstacles[0].gapY = engine.bird.y
  engine.activeEffects.magnetRemaining = 2
  engine.update(tick)
  return engine
}

function enterSpace() {
  const engine = reachThreshold()
  for (let i = 0; i < 48; i++) engine.update(tick)
  return engine
}

test('150 opens one pausable transition with frozen gameplay and no cloud respawn', () => {
  const events = []
  const e = reachThreshold({ onStage: stage => events.push(stage) })
  assert.equal(e.score, 150)
  assert.equal(e.pendingLevel, 'space')
  assert.equal(e.level, 'cloud')
  const before = [e.bird.velocityY, e.elapsedSeconds, e.activeEffects.magnetRemaining, e.obstacles[0].x]
  e.tap()
  e.update(tick)
  const remaining = e.transitionRemaining
  e.pause()
  e.update(tick)
  assert.equal(e.transitionRemaining, remaining)
  e.resume()
  e.tap()
  for (let i = 0; i < 46; i++) e.update(tick)
  assert.deepEqual([e.bird.velocityY, e.elapsedSeconds, e.activeEffects.magnetRemaining, e.obstacles[0].x], before)
  e.update(tick)
  assert.equal(e.level, 'space')
  assert.equal(e.bird.y, 422)
  const start = e.meteorGates[0].scoreX
  for (let i = 0; i < 12; i++) e.update(tick)
  assert.ok(e.meteorGates[0].scoreX < start)
  assert.deepEqual(events, ['transition','space'])
  assert.equal(e.obstacles.length + e.traps.length, 0)
  e.reset()
  assert.equal(e.level, 'cloud')
  assert.equal(e.score, 0)
  assert.equal(e.meteorGates.length, 0)
  assert.ok(e.obstacles.length)
})

test('1500 gates keep a continuous clear band, shift limits and regular rests', () => {
  for (const height of [568, 844, 932]) {
    const random = seeded(height)
    const bounds = { top: 0, bottom: height }
    let last
    for (let i = 0; i < 500; i++) {
      const gate = createGate(last, i * SPACE.spacing, 150 + i, bounds, 16, random)
      assert.equal(gate.meteors.length, i < 10 ? 2 : i < 30 ? 3 : 4)
      assert.ok(safeCorridor(gate, bounds, 16))
      assert.ok(gate.streak <= 2)
      if (last) {
        const shift = Math.abs(gate.corridor.centerY - last.corridor.centerY)
        const recovery = i >= 145 || gate.index % (i < 60 ? 4 : 5) === 0
        assert.equal(gate.recovery, recovery)
        assert.ok(shift <= SPACE.maxShift + 0.001)
        // A wider finish at the screen edge can move inward by half the gain.
        const expansion = Math.max(0, gate.corridor.height - last.corridor.height)
        if (recovery) assert.ok(shift <= expansion / 2 + 0.001)
      }
      for (const rock of gate.meteors) {
        assert.ok(rock.y - rock.radius >= 0 && rock.y + rock.radius <= height)
        assert.equal(meteorCollision({x:rock.x, y:gate.corridor.centerY, radius:16}, [gate]), null)
      }
      last = gate
    }
  }
  const e=enterSpace()
  assert.equal(e.getSpeed(),185)
  e.score=500
  assert.ok(e.getSpeed()>228 && e.getSpeed()<235)
})

function alignRock(e) {
  const gate = e.meteorGates[0]
  const rock = gate.meteors[0]
  e.bird.y = rock.y
  e.bird.velocityY = 0
  rock.x = e.bird.x
  gate.scoreX = e.bird.x
  return gate
}

test('meteor damage wins simultaneous point, revive freezes gates and protects one corridor only', () => {
  const e = enterSpace()
  const gate = alignRock(e)
  e.update(tick)
  assert.equal(e.lives, 2)
  assert.equal(e.score, 150)
  assert.equal(e.state, GAME_STATE.REVIVING)
  assert.equal(e.reviveMeteorGate, gate)
  assert.equal(e.bird.y, gate.corridor.centerY)
  const x = gate.scoreX
  e.pause()
  e.update(tick)
  assert.equal(e.reviveElapsed, 0)
  e.resume()
  assert.equal(e.state, GAME_STATE.REVIVING)
  for (let i = 0; i < 94; i++) if (e.state === GAME_STATE.REVIVING) e.update(tick)
  assert.equal(gate.scoreX, x)
  assert.equal(e.state, GAME_STATE.PLAYING)
  assert.equal(meteorCollision(gate.meteors[0], e.meteorGates, gate), null)
  assert.ok(meteorCollision(e.meteorGates[1].meteors[0], e.meteorGates, gate))
  advanceGates(e, 430)
  assert.equal(e.reviveMeteorGate, null)
})

test('a shield blocks meteor damage, bounds still end the run and settle only once', () => {
  const e = enterSpace()
  e.activeEffects.shieldHits = 1
  alignRock(e)
  e.update(tick)
  assert.equal(e.activeEffects.shieldHits, 0)
  assert.equal(e.lives, 3)
  e.activeEffects.shieldHits = 1
  e.lives = 1
  e.runCoins = 16
  e.bird.y = 0
  e.update(tick)
  assert.equal(e.state, GAME_STATE.GAME_OVER)
  assert.equal(e.bestScore, 150)
  assert.equal(e.totalCoins, 16)
  assert.equal(e.settleRunCoins().addedCoins, 0)
})

test('space scores once, keeps two gates ahead, and recycles all entities over 50 restarts', () => {
  const e = enterSpace()
  e.meteorGates[0].scoreX = e.bird.x
  e.update(tick)
  e.update(tick)
  assert.equal(e.score, 151)
  const allowed = ['coin','magnet','shield-bubble','light-feather','hourglass']
  for (let round = 0; round < 50; round++) {
    e.reset()
    e.start()
    e.score = 150
    e.pendingLevel = 'space'
    e.updateTransition(0.8)
    for (let i = 0; i < 400; i++) {
      e.score = 150 + Math.floor(i / 4)
      advancePickups(e.pickups, 70, tick, e.config)
      advanceGates(e, 70)
      assert.ok(e.meteorGates.length <= 4)
      assert.ok(e.meteorGates.filter(g => g.scoreX > e.bird.x).length >= 2)
      assert.ok(e.pickups.length <= 12 && e.pickups.every(p => allowed.includes(p.type)))
    }
  }
})

test('fixed seed pilot produces repeatable deaths, economy and encounter counts', () => {
  const a = runSeries(20261219, 3)
  assert.deepEqual(a, runSeries(20261219, 3))
  assert.equal(a.opening.trap.runs,3)
  assert.equal(a.opening.monster.runs,3)
  assert.ok(a.opening.trap.medianScore>=6 && a.opening.trap.medianSeconds<20)
  assert.ok(a.opening.monster.medianScore>=15 && a.opening.monster.medianSeconds<35)
  const finishes = a.runs.filter(run => run.cause)
  assert.ok(finishes.length > 0)
  assert.equal(Object.values(a.deaths).reduce((n,m) => n+m, 0), finishes.length)
  assert.equal(finishes.length+a.timedOut,3)
  for (const run of a.runs) {
    if (!run.cause) assert.equal(run.seconds,a.limit)
  }
  const capped = runSeries(20261219,3,'regular',1)
  assert.deepEqual(capped.deaths,{})
  assert.deepEqual(capped.opening,{trap:{runs:0},monster:{runs:0}})
  assert.equal(capped.timedOut,3)
  assert.equal(a.runs.reduce((n,r) => n+r.coins, 0), a.totalCoins)
})

test('a shield blocks the same meteor until the circles separate, including during slow motion', () => {
  const e = enterSpace()
  const gate = alignRock(e)
  const rock = gate.meteors[0]
  e.activeEffects.shieldHits = 1
  e.activeEffects.hourglassRemaining = 2
  for (let i = 0; i < 17; i++) {
    e.bird.y = rock.y
    e.bird.velocityY = 0
    e.update(tick)
  }
  assert.equal(e.shieldedRock, rock)
  assert.equal(e.lives, 3)
  e.bird.y = gate.corridor.centerY
  e.update(tick)
  assert.equal(e.shieldedRock, null)
})
