'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const GameEngine = require('../game/engine')
const Renderer = require('../game/renderer')
const { circleIntersectsRect, getCollision, getFlagGeometry } = require('../game/collision')
const { createObstacle, selectObstacleStyle } = require('../game/spawner')
const { GAME_STATE } = require('../game/config')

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
    canvas: { createImage: () => loadedImage },
    onAssetsReady: (success) => { loaded = success }
  })
  assert.equal(loadedImage.src, '/assets/bird-flap.png')
  loadedImage.onload()
  assert.equal(loaded, true)
  assert.equal(loadedRenderer.birdSprite, loadedImage)

  const failedImage = {}
  let failed = null
  const failedRenderer = new Renderer({}, 390, 820, {
    canvas: { createImage: () => failedImage },
    onAssetsReady: (success) => { failed = success }
  })
  failedImage.onerror()
  assert.equal(failed, false)
  assert.equal(failedRenderer.birdSprite, null)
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

test('final life collision enters game over and persists best score in memory', () => {
  let result = null
  const engine = new GameEngine({ random: () => 0.5, bestScore: 3, onGameOver: (value) => { result = value } })
  engine.setViewport(390, 220, 820)
  engine.start()
  engine.lives = 1
  engine.score = 5
  engine.bird.y = 819
  engine.update(0.016)
  assert.equal(engine.state, GAME_STATE.GAME_OVER)
  assert.equal(engine.lives, 0)
  assert.equal(engine.bestScore, 5)
  assert.deepEqual(result, { score: 5, bestScore: 5 })
})
