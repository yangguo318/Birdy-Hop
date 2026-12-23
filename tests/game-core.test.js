'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const GameEngine = require('../game/engine')
const Renderer = require('../game/renderer')
const { circleIntersectsRect, getCollision, getFlagGeometry } = require('../game/collision')
const { advanceObstacles, createObstacle, selectObstacleStyle } = require('../game/spawner')
const { getDifficulty } = require('../game/difficulty')
const { CHANNEL_PATTERN, createChannelPlan } = require('../game/channel-patterns')
const {
  PICKUP_TYPE,
  advancePickups,
  attractCoins,
  collectPickups,
  createChannelPickups,
  createCoinRoute,
  getCoinRouteChance,
  getItemChannelChance
} = require('../game/pickups')
const { CONFIG, GAME_STATE } = require('../game/config')

test('engine starts, pauses and resumes through valid states', () => {
  const engine = new GameEngine({ random: () => 0.5 })
  engine.setViewport(390, 220, 820)
  assert.equal(engine.state, GAME_STATE.READY)
  engine.start()
  assert.equal(engine.state, GAME_STATE.PLAYING)
  engine.pause()
  assert.equal(engine.state, GAME_STATE.PAUSED)
  engine.resume()
  assert.equal(engine.state, GAME_STATE.PLAYING)
})

test('tap records flap timing and renderer advances a three-frame wing animation', () => {
  const engine = new GameEngine({ random: () => 0.5 })
  engine.setViewport(390, 220, 820)
  assert.equal(engine.lastFlapElapsed, -1)
  engine.start()
  assert.equal(engine.lastFlapElapsed, 0)

  const renderer = new Renderer({}, 390, 820)
  assert.equal(renderer.getBirdFlapFrame(0, engine.lastFlapElapsed), 0)
  assert.equal(renderer.getBirdFlapFrame(0.1, engine.lastFlapElapsed), 1)
  assert.equal(renderer.getBirdFlapFrame(0.2, engine.lastFlapElapsed), 2)
  assert.equal(renderer.getBirdFlapFrame(0.3, engine.lastFlapElapsed), 1)

  engine.elapsedSeconds = 0.5
  engine.tap()
  assert.equal(engine.lastFlapElapsed, 0.5)
})

test('renderer reports sprite readiness and keeps a fallback when loading fails', () => {
  const loadedImage = {}
  let loaded = null
  const loadedRenderer = new Renderer({}, 390, 820, {
    imageFactory: () => loadedImage,
    onAssetsReady: (success) => { loaded = success }
  })
  assert.equal(loadedImage.src, '/assets/bird-flap.png')
  loadedImage.onload()
  assert.equal(loaded, true)
  assert.equal(loadedRenderer.birdSprite, loadedImage)

  const failedImage = {}
  let failed = null
  const failedRenderer = new Renderer({}, 390, 820, {
    imageFactory: () => failedImage,
    onAssetsReady: (success) => { failed = success }
  })
  failedImage.onerror()
  assert.equal(failed, false)
  assert.equal(failedRenderer.birdSprite, null)

  const canvasImage = {}
  const canvasRenderer = new Renderer({}, 390, 820, {
    canvas: { createImage: () => canvasImage }
  })
  canvasImage.onload()
  assert.equal(canvasRenderer.birdSprite, canvasImage)
})

test('renderer keeps the original animated sprite as classic and uses equipped skin sprites', () => {
  const calls = []
  const context = new Proxy({}, {
    get(target, property) {
      if (!(property in target)) target[property] = (...args) => calls.push([property, ...args])
      return target[property]
    }
  })
  const renderer = new Renderer(context, 390, 844)
  const originalSprite = {}
  renderer.birdSprite = originalSprite
  renderer.drawBird({ x: 120, y: 220, rotation: 0 }, 0, 0, GAME_STATE.PLAYING, 1, 'classic')
  assert.ok(calls.some(([method, image]) => method === 'drawImage' && image === originalSprite))

  calls.length = 0
  const sunsetSprite = {}
  renderer.skinSprites.sunset = sunsetSprite
  renderer.drawBird({ x: 120, y: 220, rotation: 0 }, 0, 0, GAME_STATE.GAME_OVER, 1, 'sunset')
  assert.ok(calls.some(([method, image]) => method === 'drawImage' && image === sunsetSprite))
  assert.equal(calls.some(([method]) => method === 'lineTo'), false)
})

test('renderer keeps the ready scene framed and expands active states to fullscreen', () => {
  const renderer = new Renderer({}, 384, 847, { safeTop: 24 })
  const ready = renderer.getLayout(GAME_STATE.READY)
  assert.equal(ready.fullscreen, false)
  assert.ok(ready.playTop > 0)
  assert.ok(ready.playBottom < 847)

  ;[GAME_STATE.PLAYING, GAME_STATE.REVIVING, GAME_STATE.PAUSED, GAME_STATE.GAME_OVER].forEach((state) => {
    const layout = renderer.getLayout(state)
    assert.equal(layout.fullscreen, true)
    assert.equal(layout.playTop, 0)
    assert.equal(layout.playBottom, 847)
  })
})

test('renderer moves ready controls to the left when the Mini Game menu capsule is present', () => {
  const renderer = new Renderer({}, 390, 844, { safeTop: 24, rightInset: 113, controlY: 40 })
  assert.deepEqual(renderer.getHeaderControlPositions(1), { soundX: 29, pauseX: 78 })
  assert.equal(renderer.getLayout(GAME_STATE.READY).controlY, 40)
})

test('renderer exposes the ready-screen settings panel controls', () => {
  const calls = []
  const context = new Proxy({}, {
    get(target, property) {
      if (!(property in target)) target[property] = (...args) => calls.push([property, ...args])
      return target[property]
    }
  })
  const renderer = new Renderer(context, 390, 844)
  const layout = renderer.getLayout(GAME_STATE.READY)
  const settings = {
    settingsOpen: true,
    soundEnabled: true,
    vibrationEnabled: false
  }
  renderer.drawHeader({ state: GAME_STATE.READY, score: 0, bestScore: 0, elapsedSeconds: 0 }, settings, layout)
  renderer.drawReady(layout, settings)
  assert.ok(renderer.getTarget('settings'))
  assert.ok(renderer.getTarget('settings-sound'))
  assert.ok(renderer.getTarget('settings-vibration'))
  assert.ok(renderer.getTarget('settings-close'))
  assert.ok(calls.some(([method, value]) => method === 'fillText' && value === '设置'))
})

test('renderer exposes the coin shop and skin purchase controls on the ready screen', () => {
  const calls = []
  const context = new Proxy({}, {
    get(target, property) {
      if (!(property in target)) target[property] = (...args) => calls.push([property, ...args])
      return target[property]
    }
  })
  const renderer = new Renderer(context, 390, 844)
  const layout = renderer.getLayout(GAME_STATE.READY)
  const settings = {
    shopOpen: true,
    totalCoins: 25,
    ownedSkins: ['classic'],
    selectedSkin: 'classic'
  }
  renderer.drawHeader({ state: GAME_STATE.READY, score: 0, bestScore: 0, elapsedSeconds: 0 }, settings, layout)
  renderer.drawReady(layout, settings)
  assert.ok(renderer.getTarget('shop'))
  assert.ok(renderer.getTarget('skin-buy:sunset'))
  assert.ok(renderer.getTarget('skin-buy:sky'))
  assert.ok(renderer.getTarget('skin-buy:mint'))
  assert.ok(renderer.getTarget('shop-close'))
  assert.ok(renderer.getTarget('shop-prev'))
  assert.ok(renderer.getTarget('shop-next'))

  renderer.targets = []
  renderer.drawReady(layout, { ...settings, shopPage: 2 })
  assert.ok(renderer.getTarget('skin-buy:watermelon'))
  assert.ok(calls.some(([method, value]) => method === 'fillText' && value === '金币商店'))
})

test('renderer draws pickups, collection burst and active magnet status', () => {
  const calls = []
  const context = new Proxy({}, {
    get(target, property) {
      if (!(property in target)) {
        target[property] = (...args) => calls.push([property, ...args])
      }
      return target[property]
    }
  })
  const renderer = new Renderer(context, 390, 844)
  const layout = renderer.getLayout(GAME_STATE.PLAYING)
  const coin = { type: 'coin', x: 180, y: 360, radius: 9, phase: 0, collected: false, collectElapsed: 0 }

  renderer.drawPickup(coin, layout, 1, CONFIG)
  assert.ok(calls.filter(([method]) => method === 'arc').length >= 3)
  assert.ok(calls.some(([method]) => method === 'fill'))
  assert.ok(calls.some(([method]) => method === 'stroke'))

  calls.length = 0
  coin.collected = true
  coin.collectElapsed = CONFIG.coinCollectDuration / 2
  renderer.drawPickup(coin, layout, 1, CONFIG)
  assert.ok(calls.filter(([method]) => method === 'lineTo').length >= 4)

  calls.length = 0
  renderer.drawPickup({ ...coin, type: PICKUP_TYPE.GOLDEN_EGG, collected: false }, layout, 1, CONFIG)
  assert.ok(calls.some(([method]) => method === 'bezierCurveTo'))

  calls.length = 0
  renderer.drawPickup({ ...coin, type: PICKUP_TYPE.MAGNET, collected: false }, layout, 1, CONFIG)
  assert.ok(calls.some(([method]) => method === 'bezierCurveTo'))

  calls.length = 0
  renderer.drawCoinCounter({ runCoins: 12 }, layout)
  assert.ok(calls.some(([method, value]) => method === 'fillText' && value === '12'))

  calls.length = 0
  const gameOverLayout = renderer.getLayout(GAME_STATE.GAME_OVER)
  renderer.drawGameOver({ score: 8, bestScore: 8, runCoins: 12, totalCoins: 37 }, gameOverLayout)
  assert.ok(calls.some(([method, value]) => method === 'fillText' && value === '本局金币'))
  assert.ok(calls.some(([method, value]) => method === 'fillText' && value === '累计金币'))
  assert.ok(calls.some(([method, value]) => method === 'fillText' && value === '37'))
  assert.ok(renderer.getTarget('replay'))
  assert.ok(renderer.getTarget('share'))

  calls.length = 0
  renderer.drawActiveEffectCounter({ activeEffects: { magnetRemaining: 4.2 } }, layout)
  assert.ok(calls.some(([method, value]) => method === 'fillText' && value === '5s'))
  renderer.drawMagnetAura({ x: 100, y: 200 }, layout, 1)
  assert.ok(calls.filter(([method]) => method === 'arc').length >= 2)
})

test('background clouds drift at independent speeds and wrap inside the playfield', () => {
  const renderer = new Renderer({}, 384, 847, { safeTop: 24 })
  const layout = renderer.getLayout(GAME_STATE.PLAYING)
  const field = { x: 0, y: layout.playTop, width: 384, height: layout.playBottom - layout.playTop }
  assert.equal(renderer.clouds.length, 5)

  const slowCloud = renderer.clouds[3]
  const fastCloud = renderer.clouds[1]
  const slowStart = renderer.getCloudPosition(slowCloud, field, 0, layout.scale)
  const slowNext = renderer.getCloudPosition(slowCloud, field, 1, layout.scale)
  const fastStart = renderer.getCloudPosition(fastCloud, field, 0, layout.scale)
  const fastNext = renderer.getCloudPosition(fastCloud, field, 1, layout.scale)
  assert.ok(slowNext.x < slowStart.x)
  assert.ok(fastNext.x < fastStart.x)
  assert.ok(fastStart.x - fastNext.x > slowStart.x - slowNext.x)
  assert.notEqual(slowNext.y, slowStart.y)

  const wrapped = renderer.getCloudPosition(fastCloud, field, 1000, layout.scale)
  const margin = 42 * fastCloud.scale * layout.scale
  assert.ok(wrapped.x >= field.x - margin)
  assert.ok(wrapped.x <= field.x + field.width + margin)
})

test('circle rectangle collision includes edge contact', () => {
  const circle = { x: 10, y: 10, radius: 5 }
  assert.equal(circleIntersectsRect(circle, { x: 15, y: 5, width: 10, height: 10 }), true)
  assert.equal(circleIntersectsRect(circle, { x: 16, y: 5, width: 10, height: 10 }), false)
})

test('obstacle gaps stay within playable vertical margins', () => {
  const bounds = { top: 200, bottom: 800 }
  const config = {
    gapHeight: 180,
    verticalMargin: 72,
    obstacleWidth: 62
  }
  const low = createObstacle(400, bounds, config, () => 0)
  const high = createObstacle(400, bounds, config, () => 1)
  assert.ok(low.gapY - low.gapHeight / 2 >= bounds.top + config.verticalMargin)
  assert.ok(high.gapY + high.gapHeight / 2 <= bounds.bottom - config.verticalMargin)
})

test('obstacle decoration variants unlock without changing geometry', () => {
  const config = {
    gapHeight: 180,
    verticalMargin: 72,
    obstacleWidth: 48,
    leafObstacleScore: 5,
    patchObstacleScore: 10,
    flagObstacleScore: 20
  }
  assert.equal(selectObstacleStyle(4, 0.1, config), 'classic')
  assert.equal(selectObstacleStyle(5, 0.1, config), 'leafy')
  assert.equal(selectObstacleStyle(5, 0.9, config), 'classic')
  assert.equal(selectObstacleStyle(10, 0.3, config), 'patched')
  assert.equal(selectObstacleStyle(20, 0.44, config), 'flagged')
  assert.equal(selectObstacleStyle(19, 0.44, config), 'classic')

  const first = createObstacle(400, { top: 200, bottom: 800 }, config, () => 0.5, undefined, 10)
  const second = createObstacle(400, { top: 200, bottom: 800 }, config, () => 0.5, undefined, 10)
  assert.equal(first.width, 48)
  assert.equal(first.gapY, second.gapY)
  assert.equal(first.styleVariant, second.styleVariant)
  assert.equal(first.decorationSeed, second.decorationSeed)
})

test('difficulty increases through score stages and stays inside hard caps', () => {
  const expectedStages = [
    { score: 0, speed: 150, gapHeight: 180, obstacleSpacing: 250, maxGapShift: 70, largeShiftChance: 0, flagChance: 0 },
    { score: 5, speed: 155, gapHeight: 178, obstacleSpacing: 250, maxGapShift: 85, largeShiftChance: 0.05, flagChance: 0 },
    { score: 10, speed: 165, gapHeight: 174, obstacleSpacing: 250, maxGapShift: 100, largeShiftChance: 0.12, flagChance: 0 },
    { score: 20, speed: 175, gapHeight: 170, obstacleSpacing: 250, maxGapShift: 115, largeShiftChance: 0.2, flagChance: 0.05 },
    { score: 30, speed: 185, gapHeight: 166, obstacleSpacing: 250, maxGapShift: 130, largeShiftChance: 0.28, flagChance: 0.08 },
    { score: 40, speed: 195, gapHeight: 162, obstacleSpacing: 250, maxGapShift: 145, largeShiftChance: 0.36, flagChance: 0.12 },
    { score: 50, speed: 200, gapHeight: 160, obstacleSpacing: 250, maxGapShift: 155, largeShiftChance: 0.42, flagChance: 0.15 }
  ]

  expectedStages.forEach((expected) => {
    const difficulty = getDifficulty(expected.score, CONFIG)
    Object.entries(expected).forEach(([key, value]) => {
      if (key !== 'score') assert.equal(difficulty[key], value)
    })
  })

  let previous = getDifficulty(0, CONFIG)
  for (let score = 1; score <= 100; score += 1) {
    const current = getDifficulty(score, CONFIG)
    assert.ok(current.speed >= previous.speed)
    assert.ok(current.gapHeight <= previous.gapHeight)
    assert.equal(current.obstacleSpacing, previous.obstacleSpacing)
    assert.ok(current.maxGapShift >= previous.maxGapShift)
    assert.ok(current.largeShiftChance >= previous.largeShiftChance)
    assert.ok(current.flagChance >= previous.flagChance)
    previous = current
  }
  assert.ok(previous.speed > 205 && previous.speed < 212)
  assert.equal(previous.gapHeight, 160)
  assert.equal(previous.obstacleSpacing, 250)
})

test('high-score spawns keep readable spacing while flagged gaps stay fair and never repeat', () => {
  const bounds = { top: 0, bottom: 820 }
  const obstacles = [{
    x: 100,
    gapY: 410,
    gapHeight: 180,
    width: CONFIG.obstacleWidth,
    scored: false,
    styleVariant: 'classic'
  }]
  advanceObstacles(obstacles, 0, 390, bounds, CONFIG, () => 0.5, 50)
  assert.equal(obstacles.length, 2)
  assert.equal(obstacles[1].x - obstacles[0].x, 250)

  let flagged = null
  for (let x = 200; x < 1200 && !flagged; x += 1) {
    const candidate = createObstacle(x, bounds, CONFIG, () => 0.5, undefined, 50)
    if (candidate.styleVariant === 'flagged') flagged = candidate
  }
  assert.ok(flagged)
  assert.equal(flagged.gapHeight, getDifficulty(50, CONFIG).gapHeight + CONFIG.flagGapBonus)
  assert.ok(flagged.gapY - flagged.gapHeight / 2 >= bounds.top + CONFIG.verticalMargin)
  assert.ok(flagged.gapY + flagged.gapHeight / 2 <= bounds.bottom - CONFIG.verticalMargin)

  const next = createObstacle(flagged.x + 250, bounds, CONFIG, () => 0.5, flagged, 50)
  assert.notEqual(next.styleVariant, 'flagged')
})

test('vertical challenge gaps grow with score, reverse at bounds and never repeat', () => {
  const bounds = { top: 0, bottom: 820 }
  const previous = {
    x: 250,
    gapY: 410,
    gapHeight: 160,
    width: 48,
    styleVariant: 'classic',
    verticalChallenge: false
  }
  const challengeValues = [0, 1, 0]
  const challenge = createObstacle(500, bounds, CONFIG, () => challengeValues.shift(), previous, 50)
  assert.equal(challenge.verticalChallenge, true)
  assert.equal(challenge.gapShift, 155)
  assert.equal(challenge.gapDirection, -1)
  assert.notEqual(selectObstacleStyle(50, 0.45, CONFIG, { allowFlag: false }), 'flagged')

  const gentleValues = [1, 0]
  const gentle = createObstacle(750, bounds, CONFIG, () => gentleValues.shift(), challenge, 50)
  assert.equal(gentle.verticalChallenge, false)
  assert.ok(gentle.gapShift <= getDifficulty(50, CONFIG).maxGapShift * 0.55)

  const minimumGapY = bounds.top + CONFIG.verticalMargin + getDifficulty(50, CONFIG).gapHeight / 2
  const nearTop = { ...previous, gapY: minimumGapY }
  const reverseValues = [0, 1, 0]
  const reversed = createObstacle(500, bounds, CONFIG, () => reverseValues.shift(), nearTop, 50)
  assert.equal(reversed.verticalChallenge, true)
  assert.equal(reversed.gapDirection, 1)
  assert.ok(reversed.gapY > nearTop.gapY)
})

test('channel patterns add readable routes and reserve a recovery channel after pressure', () => {
  const difficulty = getDifficulty(40, CONFIG)
  const pressured = {
    gapY: 410,
    gapHeight: 162,
    channelPressure: 'trap',
    channelPlan: { kind: CHANNEL_PATTERN.STEADY }
  }
  const recovery = createChannelPlan(pressured, difficulty, CONFIG, () => 0, 40)
  assert.equal(recovery.kind, CHANNEL_PATTERN.RECOVERY)
  assert.equal(recovery.spacing, 280)
  assert.equal(recovery.forceCoins, true)
  assert.equal(recovery.forbidFlag, true)
  assert.equal(recovery.forbidTrap, true)

  const start = createChannelPlan({ gapY: 410, channelPlan: null }, difficulty, CONFIG, () => 0, 40)
  assert.equal(start.kind, CHANNEL_PATTERN.CADENCE)
  assert.equal(start.spacing, 232)
  assert.equal(start.gapHeightBonus, 10)
  assert.equal(start.forbidTrap, true)
})

test('recovery channels are wide, level, and receive a forced coin route', () => {
  const bounds = { top: 0, bottom: 820 }
  const obstacles = [{
    id: 'obstacle-a',
    x: 310,
    width: 48,
    gapY: 410,
    gapHeight: 162,
    styleVariant: 'classic',
    channelPressure: 'vertical'
  }]
  const spawned = advanceObstacles(obstacles, 0, 390, bounds, CONFIG, () => 0, 40)
  assert.equal(spawned.length, 1)
  assert.equal(spawned[0].channelPlan.kind, CHANNEL_PATTERN.RECOVERY)
  assert.equal(spawned[0].x - obstacles[0].x, 280)
  assert.equal(spawned[0].gapY, obstacles[0].gapY)
  assert.notEqual(spawned[0].styleVariant, 'flagged')

  const coins = createChannelPickups(obstacles[0], spawned[0], bounds, CONFIG, () => 0, 40, 3, { forceCoins: true })
  assert.ok(coins.length >= CONFIG.coinRouteMinCount)
  assert.ok(coins.every((pickup) => pickup.type === PICKUP_TYPE.COIN))
})

test('coin route probability grows with score and routes follow adjacent gap heights', () => {
  assert.equal(getCoinRouteChance(0), 0.3)
  assert.equal(getCoinRouteChance(5), 0.4)
  assert.equal(getCoinRouteChance(10), 0.5)
  assert.equal(getCoinRouteChance(30), 0.6)
  assert.equal(getCoinRouteChance(40), 0.65)

  const bounds = { top: 0, bottom: 820 }
  const previous = { x: 100, gapY: 460, gapHeight: 180, width: 48, styleVariant: 'classic' }
  const next = { x: 350, gapY: 330, gapHeight: 180, width: 48, styleVariant: 'leafy', decorationSeed: 0.25 }
  const rolls = [0.1, 0.99]
  const coins = createCoinRoute(previous, next, bounds, CONFIG, () => rolls.shift(), 0)

  assert.equal(coins.length, 5)
  assert.equal(coins[0].x, previous.x + previous.width + CONFIG.coinRouteEdgePadding)
  assert.equal(coins.at(-1).x, next.x - CONFIG.coinRouteEdgePadding)
  assert.equal(coins[0].y, previous.gapY)
  assert.equal(coins.at(-1).y, next.gapY)
  assert.ok(coins.every((coin) => coin.routeShape === 'rising' && coin.collected === false))
  assert.ok(coins.every((coin, index) => index === 0 || coin.x > coins[index - 1].x))

  const flagged = { ...next, styleVariant: 'flagged' }
  assert.deepEqual(createCoinRoute(previous, flagged, bounds, CONFIG, () => 0, 50), [])
})

test('item channels unlock by score and never mix power-ups with coin routes or flags', () => {
  assert.equal(getItemChannelChance(9), 0)
  assert.equal(getItemChannelChance(10), 0.1)
  assert.equal(getItemChannelChance(20), 0.14)
  assert.equal(getItemChannelChance(30), 0.18)
  assert.equal(getItemChannelChance(40), 0.22)

  const bounds = { top: 0, bottom: 820 }
  const previous = { x: 100, gapY: 450, gapHeight: 180, width: 48, styleVariant: 'classic' }
  const next = { x: 350, gapY: 360, gapHeight: 180, width: 48, styleVariant: 'leafy', decorationSeed: 0.2 }
  const eggRolls = [0.01, 0.1]
  const eggChannel = createChannelPickups(previous, next, bounds, CONFIG, () => eggRolls.shift(), 10, 2)
  assert.equal(eggChannel.length, 1)
  assert.equal(eggChannel[0].type, PICKUP_TYPE.GOLDEN_EGG)

  const magnetChannel = createChannelPickups(previous, next, bounds, CONFIG, () => 0.01, 10, 3)
  assert.equal(magnetChannel.length, 1)
  assert.equal(magnetChannel[0].type, PICKUP_TYPE.MAGNET)

  const coinRolls = [0.1, 0.5]
  const coinChannel = createChannelPickups(previous, next, bounds, CONFIG, () => coinRolls.shift(), 10, 2)
  assert.ok(coinChannel.length >= 3)
  assert.ok(coinChannel.every((pickup) => pickup.type === PICKUP_TYPE.COIN))

  const flagged = { ...next, styleVariant: 'flagged' }
  assert.deepEqual(createChannelPickups(previous, flagged, bounds, CONFIG, () => 0, 50, 1), [])
})

test('magnet attracts only active coins inside its range', () => {
  const pickups = [
    { type: PICKUP_TYPE.COIN, x: 100, y: 0, radius: 9, collected: false },
    { type: PICKUP_TYPE.COIN, x: 200, y: 0, radius: 9, collected: false },
    { type: PICKUP_TYPE.GOLDEN_EGG, x: 100, y: 0, radius: 12, collected: false }
  ]
  const attracted = attractCoins(pickups, { x: 0, y: 0 }, 0.1, CONFIG)
  assert.equal(attracted, 1)
  assert.equal(pickups[0].x, 48)
  assert.equal(pickups[1].x, 200)
  assert.equal(pickups[2].x, 100)
})

test('coins collect once, animate out and freeze outside active play', () => {
  const coin = { type: 'coin', x: 100, y: 200, radius: 9, collected: false, collectElapsed: 0 }
  const bird = { x: 100, y: 200, radius: 16 }
  const pickups = [coin]

  assert.equal(collectPickups(pickups, bird).length, 1)
  assert.equal(collectPickups(pickups, bird).length, 0)
  advancePickups(pickups, 5, 0.16, CONFIG)
  assert.equal(coin.x, 95)
  assert.equal(pickups.length, 1)
  advancePickups(pickups, 0, 0.17, CONFIG)
  assert.equal(pickups.length, 0)

  let collectedEvent = null
  const engine = new GameEngine({
    random: () => 0.9,
    onCoinCollect: (event) => { collectedEvent = event }
  })
  engine.setViewport(390, 0, 820)
  engine.start()
  engine.obstacles = [{ x: 500, gapY: 410, gapHeight: 700, width: 48, scored: false, styleVariant: 'classic' }]
  engine.pickups = [{
    type: 'coin',
    x: engine.bird.x,
    y: engine.bird.y,
    radius: CONFIG.coinRadius,
    collected: false,
    collectElapsed: 0
  }]
  engine.update(0)
  assert.equal(engine.runCoins, 1)
  assert.deepEqual(collectedEvent, { count: 1, runCoins: 1 })
  engine.update(0)
  assert.equal(engine.runCoins, 1)

  const frozenCoin = engine.pickups[0]
  const frozenX = frozenCoin.x
  engine.state = GAME_STATE.REVIVING
  engine.update(0.1)
  assert.equal(frozenCoin.x, frozenX)
  assert.equal(frozenCoin.collectElapsed, 0)
})

test('coin settlement persists only the uncommitted run balance', () => {
  const engine = new GameEngine({ random: () => 0.9, totalCoins: 20 })
  engine.runCoins = 3
  assert.deepEqual(engine.settleRunCoins(), { addedCoins: 3, runCoins: 3, totalCoins: 23 })
  assert.deepEqual(engine.settleRunCoins(), { addedCoins: 0, runCoins: 3, totalCoins: 23 })
  engine.runCoins = 5
  assert.deepEqual(engine.settleRunCoins(), { addedCoins: 2, runCoins: 5, totalCoins: 25 })

  engine.reset()
  assert.equal(engine.runCoins, 0)
  assert.equal(engine.committedRunCoins, 0)
  assert.equal(engine.totalCoins, 25)
})

test('golden egg restores one life while magnet refreshes and freezes its effect', () => {
  const powerUps = []
  const engine = new GameEngine({ random: () => 0.9, onPowerUp: (event) => powerUps.push(event) })
  engine.setViewport(390, 0, 820)
  engine.start()
  engine.obstacles = [{ x: 500, gapY: 410, gapHeight: 700, width: 48, scored: false, styleVariant: 'classic' }]
  engine.lives = 2
  engine.pickups = [{
    type: PICKUP_TYPE.GOLDEN_EGG,
    x: engine.bird.x,
    y: engine.bird.y,
    radius: CONFIG.itemRadius,
    collected: false,
    collectElapsed: 0
  }]
  engine.update(0)
  assert.equal(engine.lives, 3)
  assert.equal(powerUps[0].type, PICKUP_TYPE.GOLDEN_EGG)

  const blockedEgg = {
    type: PICKUP_TYPE.GOLDEN_EGG,
    x: engine.bird.x,
    y: engine.bird.y,
    radius: CONFIG.itemRadius,
    collected: false,
    collectElapsed: 0
  }
  engine.pickups = [blockedEgg]
  engine.update(0)
  assert.equal(blockedEgg.collected, false)
  assert.equal(engine.lives, 3)

  engine.pickups = [{
    type: PICKUP_TYPE.MAGNET,
    x: engine.bird.x,
    y: engine.bird.y,
    radius: CONFIG.itemRadius,
    collected: false,
    collectElapsed: 0
  }]
  engine.activeEffects.magnetRemaining = 1
  engine.update(0)
  assert.equal(engine.activeEffects.magnetRemaining, CONFIG.magnetDuration)
  assert.equal(powerUps[1].type, PICKUP_TYPE.MAGNET)

  engine.pickups = [{
    type: PICKUP_TYPE.COIN,
    x: engine.bird.x + 100,
    y: engine.bird.y,
    radius: CONFIG.coinRadius,
    collected: false,
    collectElapsed: 0
  }]
  const originalDistance = engine.pickups[0].x - engine.bird.x
  engine.update(0.034)
  assert.ok(engine.pickups[0].x - engine.bird.x < originalDistance)
  const frozenRemaining = engine.activeEffects.magnetRemaining
  const frozenX = engine.pickups[0].x
  engine.pause()
  engine.update(0.5)
  assert.equal(engine.activeEffects.magnetRemaining, frozenRemaining)
  assert.equal(engine.pickups[0].x, frozenX)

  engine.state = GAME_STATE.REVIVING
  engine.reviveElapsed = 0
  engine.update(0.1)
  assert.equal(engine.activeEffects.magnetRemaining, frozenRemaining)
  assert.equal(engine.pickups[0].x, frozenX)
})

test('flag cloth and pole consume a life and revive at the same obstacle', () => {
  const obstacle = {
    x: 135,
    gapY: 450,
    gapHeight: 180,
    width: 48,
    scored: false,
    styleVariant: 'flagged',
    decorationSeed: 0.44,
    flagSection: 'top'
  }
  const flag = getFlagGeometry(obstacle)
  assert.ok(flag.points[1].x < obstacle.x)
  assert.equal(getCollision({ x: flag.points[1].x, y: flag.points[1].y, radius: 3 }, [obstacle], { top: 0, bottom: 820 }).type, 'flag')
  assert.equal(getCollision({ x: flag.pole.x, y: flag.pole.y + 8, radius: 3 }, [obstacle], { top: 0, bottom: 820 }).type, 'flag')

  const engine = new GameEngine({ random: () => 0.5 })
  engine.setViewport(390, 0, 820)
  engine.start()
  obstacle.x = engine.bird.x + 35
  engine.obstacles = [obstacle]
  const movingFlag = getFlagGeometry(obstacle)
  engine.bird.y = movingFlag.points[1].y
  engine.update(0.016)
  assert.equal(engine.state, GAME_STATE.REVIVING)
  assert.equal(engine.lives, 2)
  assert.equal(engine.bird.y, obstacle.gapY)
  assert.equal(engine.obstacles[0], obstacle)
})

test('score increments once after clearing an obstacle', () => {
  let scoreEvents = 0
  const engine = new GameEngine({ random: () => 0.5, onScore: () => { scoreEvents += 1 } })
  engine.setViewport(390, 220, 820)
  engine.start()
  engine.bird.y = 520
  engine.bird.velocityY = 0
  engine.obstacles = [{ x: 20, gapY: 520, gapHeight: 500, width: 62, scored: false }]
  engine.update(0.016)
  assert.equal(engine.score, 1)
  engine.update(0.016)
  assert.equal(engine.score, 1)
  assert.equal(scoreEvents, 1)
})

test('pillar collision revives inside the same frozen obstacle gap', () => {
  let lifeLost = null
  let gameOver = null
  const engine = new GameEngine({
    random: () => 0.5,
    onLifeLost: (value) => { lifeLost = value },
    onGameOver: (value) => { gameOver = value }
  })
  engine.setViewport(390, 0, 820)
  assert.equal(engine.lives, 3)
  engine.start()
  engine.score = 4
  engine.bird.y = 250
  const collidedObstacle = { x: 90, gapY: 450, gapHeight: 180, width: 48, scored: false }
  engine.obstacles = [collidedObstacle]
  const obstacleList = engine.obstacles
  engine.update(0.016)

  assert.equal(engine.state, GAME_STATE.REVIVING)
  assert.equal(engine.lives, 2)
  assert.deepEqual(lifeLost, { lives: 2, score: 4 })
  assert.equal(gameOver, null)
  assert.equal(engine.score, 4)
  assert.equal(engine.bird.y, collidedObstacle.gapY)
  assert.equal(engine.obstacles, obstacleList)
  assert.equal(engine.obstacles[0], collidedObstacle)

  const frozenX = collidedObstacle.x
  engine.update(0.034)
  assert.equal(collidedObstacle.x, frozenX)
  while (engine.state === GAME_STATE.REVIVING) engine.update(0.034)
  assert.equal(engine.state, GAME_STATE.PLAYING)
  assert.ok(engine.bird.velocityY < 0)
  engine.update(0.016)
  assert.equal(engine.state, GAME_STATE.PLAYING)
  assert.ok(collidedObstacle.x < frozenX)
})

test('revive protection ignores only the collided obstacle until the bird clears it', () => {
  const engine = new GameEngine({ random: () => 0.5 })
  engine.setViewport(390, 0, 820)
  engine.start()
  const collidedObstacle = { x: 90, gapY: 450, gapHeight: 180, width: 48, scored: false }
  engine.obstacles = [collidedObstacle]
  engine.bird.y = 250
  engine.update(0.016)
  assert.equal(engine.state, GAME_STATE.REVIVING)
  assert.equal(engine.reviveObstacle, collidedObstacle)

  while (engine.state === GAME_STATE.REVIVING) engine.update(0.034)
  engine.bird.y = 250
  engine.bird.velocityY = 0
  engine.update(0.016)
  assert.equal(engine.state, GAME_STATE.PLAYING)
  assert.equal(engine.lives, 2)

  const otherObstacle = { x: collidedObstacle.x, gapY: 450, gapHeight: 180, width: 48, scored: false }
  engine.obstacles.push(otherObstacle)
  engine.bird.y = 250
  engine.bird.velocityY = 0
  engine.update(0.016)
  assert.equal(engine.state, GAME_STATE.REVIVING)
  assert.equal(engine.lives, 1)
  assert.equal(engine.reviveObstacle, otherObstacle)
})

test('final life collision enters game over and persists best score in memory', () => {
  let result = null
  const engine = new GameEngine({ random: () => 0.5, bestScore: 3, totalCoins: 10, onGameOver: (value) => { result = value } })
  engine.setViewport(390, 220, 820)
  engine.start()
  engine.lives = 1
  engine.score = 5
  engine.runCoins = 4
  engine.bird.y = 819
  engine.update(0.016)
  assert.equal(engine.state, GAME_STATE.GAME_OVER)
  assert.equal(engine.lives, 0)
  assert.equal(engine.bestScore, 5)
  assert.deepEqual(result, { score: 5, bestScore: 5, runCoins: 4, totalCoins: 14 })
})
