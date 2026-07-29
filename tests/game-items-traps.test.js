'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const GameEngine = require('../game/engine')
const Renderer = require('../game/renderer')
const { CONFIG, GAME_STATE } = require('../game/config')
const { applyItemEffect, consumeShield, createActiveEffects, getGravityMultiplier, getObstacleSpeedMultiplier, updateActiveEffects } = require('../game/item-effects')
const { createItemPickup } = require('../game/pickups')
const { createTrapForChannel, getTrapChannelChance, isSafeTrapChannel } = require('../game/trap-spawner')
const { advanceTraps, getTrapGeometry } = require('../game/trap-motion')
const { getTrapCollision } = require('../game/trap-collision')
const { getCollision } = require('../game/collision')
const { advanceObstacles } = require('../game/spawner')

function createChannel() {
  return [
    { id: 'obstacle-a', x: 100, width: 48, gapY: 430, gapHeight: 180, styleVariant: 'classic' },
    { id: 'obstacle-b', x: 350, width: 48, gapY: 440, gapHeight: 180, styleVariant: 'classic' }
  ]
}

test('item effects refresh without stacking and expire on game time', () => {
  const effects = createActiveEffects()
  assert.equal(applyItemEffect(effects, 'light-feather', CONFIG).gravityMultiplier, 0.65)
  assert.equal(effects.lightFeatherRemaining, 5)
  updateActiveEffects(effects, 1.25)
  assert.equal(effects.lightFeatherRemaining, 3.75)
  applyItemEffect(effects, 'light-feather', CONFIG)
  assert.equal(effects.lightFeatherRemaining, 5)
  assert.equal(getGravityMultiplier(effects), 0.65)
  updateActiveEffects(effects, 5)
  assert.equal(getGravityMultiplier(effects), 1)
})

test('shield pickup uses a larger visual and collision radius than the standard power-up', () => {
  const [previous, next] = createChannel()
  const bounds = { top: 0, bottom: 820 }
  const shield = createItemPickup('shield-bubble', previous, next, bounds, CONFIG)
  const feather = createItemPickup('light-feather', previous, next, bounds, CONFIG)
  assert.equal(shield.radius, 20)
  assert.equal(feather.radius, 16)
  assert.ok(shield.radius > feather.radius)
})

test('hourglass changes obstacle speed multiplier without mutating config', () => {
  const effects = createActiveEffects()
  applyItemEffect(effects, 'hourglass', CONFIG)
  assert.equal(getObstacleSpeedMultiplier(effects), 0.6)
  assert.equal(CONFIG.obstacleSpeed, 150)
  updateActiveEffects(effects, CONFIG.hourglassDuration)
  assert.equal(getObstacleSpeedMultiplier(effects), 1)
})

test('shield consumes one collision and applies a short collision cooldown', () => {
  const effects = createActiveEffects()
  applyItemEffect(effects, 'shield-bubble', CONFIG)
  assert.equal(effects.shieldHits, 1)
  assert.equal(consumeShield(effects, CONFIG), true)
  assert.equal(effects.shieldHits, 0)
  assert.equal(effects.shieldCooldownRemaining, 0.25)
  assert.equal(consumeShield(effects, CONFIG), false)
})

test('trap channel chance and safe-route constraints are deterministic', () => {
  assert.equal(getTrapChannelChance(7), 0)
  assert.equal(getTrapChannelChance(8), 0.08)
  assert.equal(getTrapChannelChance(30), 0.2)
  const [previous, next] = createChannel()
  assert.equal(isSafeTrapChannel(previous, next, { safeGap: 96 }), true)
  assert.equal(isSafeTrapChannel(previous, { ...next, gapY: 550 }, { safeGap: 96 }), false)
  assert.equal(isSafeTrapChannel({ ...previous, styleVariant: 'flagged' }, next, { safeGap: 96 }), false)
})

test('new channel content is created beyond the right edge before it becomes visible', () => {
  const bounds = { top: 0, bottom: 820 }
  const obstacles = [
    { id: 'obstacle-a', x: 310, width: 48, gapY: 410, gapHeight: 180, styleVariant: 'classic' },
    { id: 'obstacle-b', x: 560, width: 48, gapY: 420, gapHeight: 180, styleVariant: 'classic' }
  ]
  const spawned = advanceObstacles(obstacles, 0, 390, bounds, CONFIG, () => 0.5, 20)
  assert.equal(spawned.length, 1)
  const trap = createTrapForChannel(obstacles[1], spawned[0], bounds, CONFIG, () => 0, 20, { force: true, type: 'spike-piston' })
  assert.ok(trap.x > 390)
})

test('trap generator binds a single trap to a channel and never duplicates the next channel', () => {
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'windmill' })
  assert.equal(trap.type, 'windmill')
  assert.equal(trap.obstacleId, channel[1].id)
  assert.equal(channel[1].trapId, trap.id)
  assert.equal(createTrapForChannel(channel[1], { ...channel[1], id: 'obstacle-c', x: 600 }, { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true }), null)
})

test('trap motion transitions warning, active and cooldown while preserving geometry', () => {
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'spike-piston' })
  const initialX = trap.x
  assert.equal(trap.state, 'warning')
  advanceTraps([trap], 0, 0.5)
  assert.equal(trap.state, 'active')
  assert.equal(getTrapGeometry(trap).height, 0)
  advanceTraps([trap], 0, 0.11)
  assert.equal(getTrapGeometry(trap).height, 36)
  advanceTraps([trap], 0, 0.24)
  assert.equal(trap.state, 'cooldown')
  assert.equal(getTrapGeometry(trap).height, 36)
  advanceTraps([trap], 0, 0.18)
  assert.equal(getTrapGeometry(trap).height, 0)
  advanceTraps([trap], 10, 0)
  assert.equal(trap.x, initialX - 10)
})

test('electric gate mounts between pillar caps and creates a roomy bypass in the better pillar', () => {
  const channel = createChannel()
  const bounds = { top: 0, bottom: 820 }
  const electricGate = createTrapForChannel(channel[0], channel[1], bounds, CONFIG, () => 0, 20, { force: true, type: 'electric-gate' })
  const gateGeometry = getTrapGeometry(electricGate)
  assert.equal(electricGate.x, channel[1].x + channel[1].width / 2)
  assert.equal(gateGeometry.shape, 'rect')
  assert.equal(gateGeometry.height, electricGate.gapHeight - 8)
  assert.equal(channel[1].electricGateBypass.height, 112)
  assert.equal(channel[1].electricGateBypass.section, 'top')
  assert.equal(electricGate.side, 'top')
  assert.ok(channel[1].electricGateBypass.y + channel[1].electricGateBypass.height < channel[1].gapY - channel[1].gapHeight / 2 - 40)
  electricGate.state = 'active'
  electricGate.active = true
  assert.equal(getTrapCollision({ x: electricGate.x, y: channel[1].gapY, radius: 16 }, [electricGate]).trapType, 'electric-gate')
  const bypass = channel[1].electricGateBypass
  assert.equal(getCollision({ x: electricGate.x, y: bypass.y + bypass.height / 2, radius: 16 }, [channel[1]], bounds, null, [electricGate]), null)
  assert.equal(getCollision({ x: electricGate.x, y: bypass.y - 12, radius: 16 }, [channel[1]], bounds, null, [electricGate]).type, 'obstacle')

  const windmillChannel = createChannel()
  const windmill = createTrapForChannel(windmillChannel[0], windmillChannel[1], bounds, CONFIG, () => 0, 20, { force: true, type: 'windmill' })
  const initialAngle = windmill.angle
  advanceTraps([windmill], 0, 0.2)
  assert.ok(windmill.angle > initialAngle)
})

test('electric gate collision revives the bird inside the pillar bypass', () => {
  const engine = new GameEngine({ random: () => 0.9 })
  engine.setViewport(390, 0, 820)
  engine.start()
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'electric-gate' })
  trap.state = 'active'
  trap.active = true
  trap.x = engine.bird.x
  engine.bird.y = trap.gapY
  engine.obstacles = [channel[1]]
  engine.traps = [trap]
  engine.update(0)
  assert.equal(engine.state, GAME_STATE.REVIVING)
  assert.equal(engine.bird.y, channel[1].electricGateBypass.y + channel[1].electricGateBypass.height / 2)
  assert.equal(engine.reviveTrap, trap)
})

test('warning traps do not collide, active traps return structured collision', () => {
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'electric-gate' })
  trap.state = 'warning'
  trap.active = false
  const bird = { x: trap.x, y: trap.gapY - trap.gapHeight / 2 + 12, radius: 16 }
  assert.equal(getTrapCollision(bird, [trap]), null)
  trap.state = 'active'
  trap.active = true
  assert.equal(getTrapCollision(bird, [trap]).trapType, 'electric-gate')
})

test('engine applies new pickup effects and freezes them while paused', () => {
  const events = []
  const engine = new GameEngine({ random: () => 0.9, onPowerUp: (event) => events.push(event) })
  engine.setViewport(390, 0, 820)
  engine.start()
  engine.obstacles = [{ id: 'obstacle-safe', x: 500, gapY: 410, gapHeight: 700, width: 48, scored: false, styleVariant: 'classic' }]
  engine.pickups = [{ type: 'light-feather', x: engine.bird.x, y: engine.bird.y, radius: 12, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(engine.activeEffects.lightFeatherRemaining, 5)
  assert.equal(events[0].type, 'light-feather')
  const remaining = engine.activeEffects.lightFeatherRemaining
  engine.pause()
  engine.update(0.5)
  assert.equal(engine.activeEffects.lightFeatherRemaining, remaining)
})

test('shield prevents the first trap collision from consuming a life', () => {
  const engine = new GameEngine({ random: () => 0.9 })
  engine.setViewport(390, 0, 820)
  engine.start()
  engine.lives = 2
  engine.activeEffects.shieldHits = 1
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'windmill' })
  trap.state = 'active'
  trap.active = true
  trap.x = engine.bird.x
  engine.bird.y = getTrapGeometry(trap).y
  engine.traps = [trap]
  engine.obstacles = []
  engine.update(0)
  assert.equal(engine.lives, 2)
  assert.equal(engine.activeEffects.shieldHits, 0)
  assert.equal(engine.state, GAME_STATE.PLAYING)
})

test('renderer draws new pickups, traps and effect aura with fallback canvas glyphs', () => {
  const calls = []
  const context = new Proxy({}, {
    get(target, property) {
      if (!(property in target)) target[property] = (...args) => calls.push([property, ...args])
      return target[property]
    }
  })
  const renderer = new Renderer(context, 390, 844)
  const layout = renderer.getLayout(GAME_STATE.PLAYING)
  ;['shield-bubble', 'light-feather', 'hourglass'].forEach((type) => {
    renderer.drawPickup({ type, x: 180, y: 360, radius: 12, phase: 0, collected: false, collectElapsed: 0 }, layout, 1, CONFIG)
  })
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'windmill' })
  trap.state = 'active'
  trap.active = true
  renderer.drawTrap(trap, layout, 1)
  renderer.drawActiveEffectCounter({ activeEffects: { shieldHits: 1 } }, layout)
  assert.ok(calls.some(([method]) => method === 'arc'))
  assert.ok(calls.some(([method]) => method === 'bezierCurveTo'))
  assert.ok(calls.some(([method]) => method === 'fillText'))
})

test('renderer loads cropped item and trap sprites and calls them when available', () => {
  const calls = []
  const context = new Proxy({}, {
    get(target, property) {
      if (!(property in target)) target[property] = (...args) => calls.push([property, ...args])
      return target[property]
    }
  })
  const images = []
  const renderer = new Renderer(context, 390, 844, {
    imageFactory: () => {
      const image = {}
      images.push(image)
      return image
    }
  })
  assert.equal(images[0].src, '/assets/bird-flap.png')
  images[0].onload()
  assert.equal(images.length, 25)
  images.slice(1).forEach((image) => image.onload())
  assert.ok(renderer.sprites['shield-bubble'])
  assert.ok(renderer.sprites['electric-gate'])
  const layout = renderer.getLayout(GAME_STATE.PLAYING)
  renderer.drawPickup({ type: 'shield-bubble', x: 180, y: 360, radius: 12, phase: 0, collected: false, collectElapsed: 0 }, layout, 1, CONFIG)
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'electric-gate' })
  trap.state = 'active'
  renderer.drawTrap(trap, layout, 1)
  const windmillChannel = createChannel()
  const windmill = createTrapForChannel(windmillChannel[0], windmillChannel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'windmill' })
  windmill.state = 'active'
  windmill.angle = 0.8
  renderer.drawTrap(windmill, layout, 1)
  assert.ok(calls.filter(([method]) => method === 'drawImage').length >= 3)
  assert.ok(calls.some(([method]) => method === 'rotate'))
  assert.ok(calls.some(([method]) => method === 'lineTo'))
})
