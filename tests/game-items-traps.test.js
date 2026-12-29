'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const GameEngine = require('../game/engine')
const Renderer = require('../game/renderer')
const { CONFIG, GAME_STATE } = require('../game/config')
const {
  applyItemEffect,
  consumeShield,
  createActiveEffects,
  getBirdRadiusMultiplier,
  getCoinMultiplier,
  getFlapVelocityMultiplier,
  getGravityMultiplier,
  getObstacleSpeedMultiplier,
  getPrimaryActiveEffect,
  updateActiveEffects
} = require('../game/item-effects')
const { ITEM_DEFINITIONS } = require('../game/items')
const { PICKUP_TYPE, createChannelPickups, createItemPickup, getItemUnlockScore, collectPickups, advancePickups } = require('../game/pickups')
const { createCanvas } = require('@napi-rs/canvas')
const { notice } = require('../game/flight-art')
const { createTrapForChannel, getTrapChannelChance, getTrapType, isSafeTrapChannel } = require('../game/trap-spawner')
const { advanceTraps, getHeadwindGravityMultiplier, getTrapGeometry } = require('../game/trap-motion')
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
  assert.equal(CONFIG.obstacleSpeed, 140)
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

test('second-wave item definitions unlock in score order and refresh their effects', () => {
  const expected = [
    'ghost-mask', 'shrink-moon', 'updraft', 'lightning', 'spring-shoe',
    'double-star', 'portal', 'rainbow-ring', 'lucky-chest', 'victory-crown'
  ]
  expected.forEach((type) => assert.ok(ITEM_DEFINITIONS[type]))
  assert.equal(getItemUnlockScore('ghost-mask', CONFIG), 18)
  assert.equal(getItemUnlockScore('victory-crown', CONFIG), 68)
  const channel = createChannel()
  const crown = createChannelPickups(
    channel[0],
    channel[1],
    { top: 0, bottom: 820 },
    CONFIG,
    (() => {
      const rolls = [0, 0.999]
      return () => rolls.shift()
    })(),
    68,
    3
  )
  assert.equal(crown[0].type, PICKUP_TYPE.VICTORY_CROWN)

  const effects = createActiveEffects()
  applyItemEffect(effects, 'ghost-mask', CONFIG)
  applyItemEffect(effects, 'shrink-moon', CONFIG)
  applyItemEffect(effects, 'updraft', CONFIG)
  applyItemEffect(effects, 'spring-shoe', CONFIG)
  applyItemEffect(effects, 'double-star', CONFIG)
  assert.equal(effects.ghostMaskRemaining, CONFIG.ghostMaskDuration)
  assert.equal(getBirdRadiusMultiplier(effects, CONFIG), CONFIG.shrinkMoonRadiusMultiplier)
  assert.equal(getGravityMultiplier(effects, CONFIG), CONFIG.updraftGravityMultiplier)
  assert.equal(getFlapVelocityMultiplier(effects, CONFIG), CONFIG.springShoeFlapMultiplier)
  assert.equal(getCoinMultiplier(effects), 2)
  assert.equal(getPrimaryActiveEffect(effects).type, 'ghost-mask')
  updateActiveEffects(effects, CONFIG.ghostMaskDuration)
  assert.equal(effects.ghostMaskRemaining, 0)
})

test('trap channel chance and safe-route constraints are deterministic', () => {
  for (const [score,chance] of [[5,0],[6,0.04],[10,0.07],[30,0.1],[60,0.12],[90,0.14],[149,0.14]]) {
    assert.equal(getTrapChannelChance(score),chance)
  }
  const [previous, next] = createChannel()
  assert.equal(isSafeTrapChannel(previous, next, { safeGap: 96 }), true)
  assert.equal(isSafeTrapChannel(previous, { ...next, gapY: 550 }, { safeGap: 96 }), false)
  assert.equal(isSafeTrapChannel({ ...previous, styleVariant: 'flagged' }, next, { safeGap: 96 }), false)
  assert.equal(isSafeTrapChannel(previous, { ...next, verticalChallenge: true }, { safeGap: 96 }), false)
  assert.equal(isSafeTrapChannel(previous, { ...next, channelPlan: { forbidTrap: true } }, { safeGap: 96 }), false)
})

test('extended traps unlock in a readable progression and keep their unique geometry', () => {
  assert.equal(getTrapType(5, () => 0.99),null)
  for (const [score,type] of [[6,'spike-piston'],[10,'electric-gate'],[18,'windmill'],
    [26,'headwind-cloud'],[34,'falling-boulder'],[45,'pendulum-ball']]) {
    assert.equal(getTrapType(score, () => 0.99),type)
    assert.notEqual(getTrapType(score-1, () => 0.99),type)
  }

  const bounds = { top: 0, bottom: 820 }
  const channel = createChannel()
  const headwind = createTrapForChannel(channel[0], channel[1], bounds, CONFIG, () => 0, 24, {
    force: true,
    type: 'headwind-cloud'
  })
  const boulder = createTrapForChannel(createChannel()[0], createChannel()[1], bounds, CONFIG, () => 0, 30, {
    force: true,
    type: 'falling-boulder'
  })
  const pendulum = createTrapForChannel(createChannel()[0], createChannel()[1], bounds, CONFIG, () => 0, 36, {
    force: true,
    type: 'pendulum-ball'
  })

  assert.equal(getTrapGeometry(headwind).shape, 'circle')
  assert.equal(headwind.effectOnly, true)
  assert.equal(getTrapGeometry(boulder).y, boulder.startY)
  assert.ok(boulder.impactY > boulder.startY)
  assert.equal(getTrapGeometry(pendulum).x, pendulum.anchorX)
  assert.equal(getTrapGeometry(pendulum).anchorX, pendulum.x)
})

test('headwind changes flight gravity without dealing damage, while boulder and pendulum collide', () => {
  const bounds = { top: 0, bottom: 820 }
  const headwindChannel = createChannel()
  const headwind = createTrapForChannel(headwindChannel[0], headwindChannel[1], bounds, CONFIG, () => 0, 24, {
    force: true,
    type: 'headwind-cloud'
  })
  headwind.state = 'active'
  headwind.active = true
  const headwindGeometry = getTrapGeometry(headwind)
  const bird = { x: headwindGeometry.x, y: headwindGeometry.y, radius: 16 }
  assert.equal(getHeadwindGravityMultiplier(bird, [headwind]), 1.32)
  assert.equal(getTrapCollision(bird, [headwind]), null)
  headwind.disabled = true
  assert.equal(getHeadwindGravityMultiplier(bird, [headwind]), 1)

  const boulderChannel = createChannel()
  const boulder = createTrapForChannel(boulderChannel[0], boulderChannel[1], bounds, CONFIG, () => 0, 30, {
    force: true,
    type: 'falling-boulder'
  })
  boulder.state = 'active'
  boulder.active = true
  boulder.stateElapsed = 1
  const boulderGeometry = getTrapGeometry(boulder)
  assert.equal(getTrapCollision({ x: boulderGeometry.x, y: boulderGeometry.y, radius: 16 }, [boulder]).trapType, 'falling-boulder')

  const pendulumChannel = createChannel()
  const pendulum = createTrapForChannel(pendulumChannel[0], pendulumChannel[1], bounds, CONFIG, () => 0, 36, {
    force: true,
    type: 'pendulum-ball'
  })
  pendulum.state = 'active'
  pendulum.active = true
  const pendulumGeometry = getTrapGeometry(pendulum)
  assert.equal(getTrapCollision({ x: pendulumGeometry.x, y: pendulumGeometry.y, radius: 16 }, [pendulum]).trapType, 'pendulum-ball')
  const anchorX = pendulum.anchorX
  advanceTraps([pendulum], 18, 0.2)
  assert.equal(pendulum.anchorX, anchorX - 18)
})

test('new channel content is created beyond the right edge before it becomes visible', () => {
  const bounds = { top: 0, bottom: 820 }
  const obstacles = [
    { id: 'obstacle-a', x: 310, width: 48, gapY: 410, gapHeight: 180, styleVariant: 'classic' },
    { id: 'obstacle-b', x: 560, width: 48, gapY: 420, gapHeight: 180, styleVariant: 'classic' }
  ]
  // Keep the new gap unflagged so a trap can be attached to it.
  const spawned = advanceObstacles(obstacles, 0, 390, bounds, { ...CONFIG, flagObstacleScore: 30 }, () => 0.5, 20)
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

test('new items alter collision, flight, traps and portal position', () => {
  const engine = new GameEngine({ random: () => 0.9 })
  engine.setViewport(390, 0, 820)
  engine.start()
  engine.obstacles = [{ x: engine.bird.x - 10, gapY: 520, gapHeight: 180, width: 48, scored: false, styleVariant: 'classic' }]
  engine.bird.y = 200
  engine.activeEffects.ghostMaskRemaining = 1
  engine.update(0)
  assert.equal(engine.state, GAME_STATE.PLAYING)
  engine.activeEffects.ghostMaskRemaining = 0
  engine.update(0)
  assert.equal(engine.state, GAME_STATE.REVIVING)

  engine.reset()
  engine.setViewport(390, 0, 820)
  engine.start()
  engine.obstacles = [{ x: 500, gapY: 410, gapHeight: 700, width: 48, scored: false, styleVariant: 'classic' }]
  engine.pickups = [{ type: PICKUP_TYPE.UPDRAFT, x: engine.bird.x, y: engine.bird.y, radius: 16, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(engine.activeEffects.updraftRemaining, CONFIG.updraftDuration)
  assert.ok(engine.bird.velocityY <= -290)
  engine.pickups = [{ type: PICKUP_TYPE.SHRINK_MOON, x: engine.bird.x, y: engine.bird.y, radius: 16, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(engine.bird.radius, CONFIG.birdRadius * CONFIG.shrinkMoonRadiusMultiplier)
  engine.activeEffects.springShoeRemaining = 1
  engine.tap()
  assert.equal(engine.bird.velocityY, CONFIG.flapVelocity * CONFIG.springShoeFlapMultiplier)

  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'windmill' })
  trap.state = 'active'
  trap.active = true
  trap.x = engine.bird.x
  engine.obstacles = []
  engine.traps = [trap]
  engine.bird.y = getTrapGeometry(trap).y
  engine.activeEffects.lightningRemaining = 1
  engine.update(0)
  assert.equal(trap.disabled, true)
  assert.equal(engine.state, GAME_STATE.PLAYING)

  engine.activeEffects.lightningRemaining = 0
  trap.disabled = false
  engine.pickups = [{ type: PICKUP_TYPE.LIGHTNING, x: engine.bird.x, y: engine.bird.y, radius: 16, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(trap.disabled, true)
  assert.equal(engine.state, GAME_STATE.PLAYING)

  engine.traps = []
  engine.pickups = [{ type: PICKUP_TYPE.PORTAL, x: engine.bird.x, y: engine.bird.y, radius: 20, targetY: 600, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(engine.bird.y, 600)
})

test('rainbow rewards clears while chest, crown and combo reward collection', () => {
  const engine = new GameEngine({ random: () => 0.99 })
  engine.setViewport(390, 0, 820)
  engine.start()
  engine.activeEffects.rainbowRingRemaining = 1
  engine.obstacles = [{ x: engine.bird.x - 60, gapY: 410, gapHeight: 700, width: 48, scored: false, styleVariant: 'classic' }]
  engine.update(0)
  assert.equal(engine.score, 1)
  assert.equal(engine.runCoins, CONFIG.rainbowRingCoinBonus)

  engine.obstacles = [{ x: 500, gapY: 410, gapHeight: 700, width: 48, scored: false, styleVariant: 'classic' }]
  engine.pickups = [{ type: PICKUP_TYPE.LUCKY_CHEST, x: engine.bird.x, y: engine.bird.y, radius: 20, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(engine.runCoins, CONFIG.rainbowRingCoinBonus + CONFIG.luckyChestCoinReward)

  engine.pickups = [{ type: PICKUP_TYPE.VICTORY_CROWN, x: engine.bird.x, y: engine.bird.y, radius: 20, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(engine.score, 1 + ITEM_DEFINITIONS['victory-crown'].scoreBonus)
  assert.equal(engine.runCoins, CONFIG.rainbowRingCoinBonus + CONFIG.luckyChestCoinReward + ITEM_DEFINITIONS['victory-crown'].coinBonus)

  engine.score = CONFIG.comboUnlockScore
  engine.activeEffects.rainbowRingRemaining = 0
  engine.pickups = Array.from({ length: 4 }, () => ({
    type: PICKUP_TYPE.COIN,
    x: engine.bird.x,
    y: engine.bird.y,
    radius: CONFIG.coinRadius,
    collected: false,
    collectElapsed: 0
  }))
  const beforeCombo = engine.runCoins
  engine.update(0)
  assert.equal(engine.comboMultiplier, 2)
  assert.equal(engine.runCoins - beforeCombo, 5)
  engine.activeEffects.doubleStarRemaining = 1
  engine.pickups = [{ type: PICKUP_TYPE.COIN, x: engine.bird.x, y: engine.bird.y, radius: CONFIG.coinRadius, collected: false, collectElapsed: 0 }]
  engine.update(0)
  assert.equal(engine.runCoins - beforeCombo, 9)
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

test('all power-ups fade at the contact pose with no jump, rotation or zoom', () => {
  const ctx=createCanvas(390,844).getContext('2d')
  const r=new Renderer(ctx,390,844)
  const layout=r.getLayout(GAME_STATE.PLAYING)
  const poses=[]
  ctx.drawImage=()=>{
    const {a,b,c,d,e,f}=ctx.getTransform()
    poses.push({matrix:[a,b,c,d,e,f],alpha:ctx.globalAlpha})
  }
  for (const type of Object.keys(ITEM_DEFINITIONS)) {
    r.sprites[type]={}
    const item={type,x:150,y:300,radius:16,phase:0.5}
    const items=[item]
    r.drawPickup(item,layout,0.25,CONFIG)
    const before=poses.pop()
    collectPickups(items,{x:150,y:300,radius:16})
    for (const age of [0,0.125,0.25,0.375]) {
      if (age) advancePickups(items,25,0.125,CONFIG)
      r.drawPickup(item,layout,0.25+age,CONFIG)
      const after=poses.pop()
      assert.deepEqual(after.matrix,before.matrix,type)
      assert.ok(Math.abs(after.alpha-(1-age/CONFIG.itemCollectDuration))<0.005)
    }
    advancePickups(items,25,0.125,CONFIG)
    assert.equal(items.length,0)
  }
})

test('pickup notices stay in place before fading', () => {
  const ctx=createCanvas(390,240).getContext('2d')
  const layout=new Renderer(ctx,390,844).getLayout(GAME_STATE.PLAYING)
  function frame(elapsedSeconds) {
    ctx.clearRect(0,0,390,240)
    notice(ctx,{level:'cloud',lastPickup:{type:'magnet',time:1},elapsedSeconds},layout,390)
    return Buffer.from(ctx.getImageData(0,0,390,240).data)
  }
  const start=frame(1)
  assert.ok(start.some(value=>value>0))
  assert.ok(start.equals(frame(1.6)))
  assert.ok(!frame(2.2).some(value=>value>0))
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
  ;['shield-bubble', 'light-feather', 'hourglass', 'ghost-mask', 'shrink-moon', 'updraft', 'lightning', 'spring-shoe', 'double-star', 'portal', 'rainbow-ring', 'lucky-chest', 'victory-crown'].forEach((type) => {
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

test('HUD shows next expiry alongside shield and reserves space for a combo', () => {
  const calls=[]
  const ctx = new Proxy({},{
    get(target,key) { return target[key] || ((...args)=>calls.push([key,...args])) }
  })
  const renderer=new Renderer(ctx,320,568)
  const layout=renderer.getLayout(GAME_STATE.PLAYING)
  const e={activeEffects:{shieldHits:1,magnetRemaining:2,hourglassRemaining:0.8},comboMultiplier:2,comboRemaining:1}
  for (const type of ['shield-bubble','magnet','hourglass']) renderer.sprites[type]={type}
  renderer.drawActiveEffectCounter(e,layout)
  const shown=()=>calls.filter(([name])=>name==='drawImage').map(([,image])=>image.type)
  assert.deepEqual(shown(),['hourglass','shield-bubble'])
  assert.ok(calls.some(([method,text])=>method==='fillText' && text==='1s'))
  calls.length=0
  e.comboRemaining=0
  renderer.drawActiveEffectCounter(e,layout)
  assert.deepEqual(shown(),['hourglass','shield-bubble','magnet'])
})

test('trap cues follow visible threats, including lightning collected on the activation frame', () => {
  const events=[]
  const engine=new GameEngine({random:()=>0.4,onTrapState:e=>events.push(e.state)})
  engine.setViewport(390,0,820)
  engine.start()
  const gate=createTrapForChannel(...createChannel(),engine.bounds,CONFIG,()=>0,70,{force:true,type:'electric-gate'})
  engine.traps=[gate]
  gate.x=410
  engine.update(0)
  assert.deepEqual(events,[])
  gate.x=320
  engine.update(0)
  engine.update(0)
  assert.deepEqual(events,['warning'])
  const bird=engine.bird
  gate.stateElapsed=0.72
  engine.pickups=[{type:'lightning',x:bird.x,y:bird.y,radius:18,phase:0}]
  engine.update(0)
  assert.equal(gate.state,'active')
  assert.equal(gate.disabled,true)
  assert.deepEqual(events,['warning'])
  engine.activeEffects.lightningRemaining=0
  engine.update(0)
  assert.deepEqual(events,['warning','active'])
  gate.x=bird.x-60
  gate.stateElapsed=1
  engine.update(0)
  assert.deepEqual(events,['warning','active'])
})

test('electric gate caps stay fixed across heights, disabled gates have no warning or current', () => {
  const images=[]
  let arcs=0, warnings=0
  const ctx=new Proxy({
    drawImage(...args) { images.push(args) }
  },{get(target,property) { return target[property] || (()=>{}) }})
  const r=new Renderer(ctx,390,844)
  r.sprites['electric-gate']={width:240,height:77}
  r.drawElectricArc=()=>arcs++
  r.drawTrapAlert=()=>warnings++
  const gate=createTrapForChannel(...createChannel(),{top:0,bottom:820},CONFIG,()=>0,70,{force:true,type:'electric-gate'})
  const layout=r.getLayout(GAME_STATE.PLAYING)
  r.drawTrap(gate,layout,1)
  gate.obstacle.gapHeight+=60
  gate.gapHeight+=60
  gate.state='active'
  r.drawTrap(gate,layout,2)
  assert.equal(images.length,4)
  assert.deepEqual(images[0].slice(-2),images[2].slice(-2))
  assert.equal(images[0][5]-images[2][5],30)
  gate.disabled=true
  r.drawTrap(gate,layout,3)
  gate.state='warning'
  r.drawTrap(gate,layout,4)
  assert.equal(arcs,2)
  assert.equal(warnings,1)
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
  assert.equal(images.length, 49)
  images.slice(1).forEach((image) => image.onload())
  assert.ok(renderer.sprites['shield-bubble'])
  assert.ok(renderer.sprites.goldenEgg)
  assert.ok(renderer.sprites.title)
  assert.ok(renderer.sprites.archipelago)
  assert.ok(renderer.sprites.vistas)
  assert.equal(renderer.backgrounds.cloud.src, 'assets/landscapes/cloud.jpg')
  assert.equal(renderer.sprites.clouds.src,'assets/landscapes/clouds.png')
  assert.equal(renderer.sprites.parallax.src,'assets/landscapes/parallax.png')
  assert.equal(renderer.sprites.monsters.src, 'assets/hazards/monsters.png')
  assert.ok(renderer.sprites['electric-gate'])
  assert.ok(renderer.skinSprites.sunset)
  const layout = renderer.getLayout(GAME_STATE.PLAYING)
  renderer.drawPickup({ type: 'shield-bubble', x: 180, y: 360, radius: 12, phase: 0, collected: false, collectElapsed: 0 }, layout, 1, CONFIG)
  renderer.drawPickup({ type: PICKUP_TYPE.GOLDEN_EGG, x: 210, y: 360, radius: 12, phase: 0, collected: false, collectElapsed: 0 }, layout, 1, CONFIG)
  const channel = createChannel()
  const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'electric-gate' })
  trap.state = 'active'
  renderer.drawTrap(trap, layout, 1)
  const windmillChannel = createChannel()
  const windmill = createTrapForChannel(windmillChannel[0], windmillChannel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 20, { force: true, type: 'windmill' })
  windmill.state = 'active'
  windmill.angle = 0.8
  renderer.drawTrap(windmill, layout, 1)
  ;['headwind-cloud', 'falling-boulder', 'pendulum-ball'].forEach((type) => {
    const channel = createChannel()
    const trap = createTrapForChannel(channel[0], channel[1], { top: 0, bottom: 820 }, CONFIG, () => 0, 40, {
      force: true,
      type
    })
    trap.state = type === 'falling-boulder' ? 'active' : 'warning'
    trap.active = trap.state === 'active'
    trap.stateElapsed = type === 'falling-boulder' ? 1 : 0
    renderer.drawTrap(trap, layout, 1.2)
  })
  assert.ok(calls.filter(([method]) => method === 'drawImage').length >= 3)
  assert.ok(calls.some(([method]) => method === 'rotate'))
  assert.ok(calls.some(([method]) => method === 'lineTo'))
})
