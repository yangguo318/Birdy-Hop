'use strict'

const { CONFIG, GAME_STATE } = require('./config')
const { getDifficulty } = require('./difficulty')
const { flap, updateBird } = require('./physics')
const { getCollision } = require('./collision')
const { advanceObstacles, seedObstacles } = require('./spawner')
const {
  PICKUP_TYPE,
  advancePickups,
  attractCoins,
  collectPickups,
  createChannelPickups,
  seedChannelPickups
} = require('./pickups')

class GameEngine {
  constructor(options) {
    const settings = options || {}
    this.config = settings.config || CONFIG
    this.random = settings.random || Math.random
    this.bestScore = settings.bestScore || 0
    this.totalCoins = Math.max(0, Math.floor(Number(settings.totalCoins) || 0))
    this.onScore = settings.onScore || function () {}
    this.onCoinCollect = settings.onCoinCollect || function () {}
    this.onPowerUp = settings.onPowerUp || function () {}
    this.onLifeLost = settings.onLifeLost || function () {}
    this.onGameOver = settings.onGameOver || function () {}
    this.width = 390
    this.bounds = { top: 228, bottom: 810 }
    this.reset()
  }

  setViewport(width, top, bottom) {
    this.width = width
    this.bounds = { top, bottom }
    this.reset()
  }

  reset() {
    this.state = GAME_STATE.READY
    this.score = 0
    this.runCoins = 0
    this.committedRunCoins = 0
    this.elapsedSeconds = 0
    this.lastScoreElapsed = -1
    this.lastFlapElapsed = -1
    this.reviveElapsed = 0
    this.reviveObstacle = null
    this.activeEffects = { magnetRemaining: 0 }
    this.lives = this.config.initialLives || 3
    this.resetRound()
  }

  resetRound() {
    this.bird = {
      x: this.width * 0.25,
      y: this.bounds.top + (this.bounds.bottom - this.bounds.top) * 0.45,
      velocityY: 0,
      rotation: 0,
      radius: this.config.birdRadius
    }
    this.obstacles = seedObstacles(this.width, this.bounds, this.config, this.random, this.score)
    this.pickups = seedChannelPickups(
      this.obstacles,
      this.bounds,
      this.config,
      this.random,
      this.score,
      this.lives
    )
  }

  start() {
    if (this.state !== GAME_STATE.READY) return
    this.state = GAME_STATE.PLAYING
    flap(this.bird, this.config.flapVelocity)
    this.lastFlapElapsed = this.elapsedSeconds
  }

  tap() {
    if (this.state === GAME_STATE.READY) {
      this.start()
      return
    }
    if (this.state === GAME_STATE.PLAYING) {
      flap(this.bird, this.config.flapVelocity)
      this.lastFlapElapsed = this.elapsedSeconds
    }
  }

  pause() {
    if (this.state === GAME_STATE.PLAYING) this.state = GAME_STATE.PAUSED
  }

  resume() {
    if (this.state === GAME_STATE.PAUSED) this.state = GAME_STATE.PLAYING
  }

  getSpeed() {
    return getDifficulty(this.score, this.config).speed
  }

  settleRunCoins() {
    const addedCoins = Math.max(0, this.runCoins - this.committedRunCoins)
    if (addedCoins > 0) this.totalCoins += addedCoins
    this.committedRunCoins = this.runCoins
    return { addedCoins, runCoins: this.runCoins, totalCoins: this.totalCoins }
  }

  update(deltaSeconds) {
    const delta = Math.min(this.config.maxDeltaSeconds, Math.max(0, deltaSeconds))
    if (this.state === GAME_STATE.REVIVING) {
      this.reviveElapsed += delta
      if (this.reviveElapsed >= (this.config.reviveDuration || 1.55)) {
        this.state = GAME_STATE.PLAYING
        flap(this.bird, this.config.flapVelocity)
        this.lastFlapElapsed = this.elapsedSeconds
      }
      return
    }
    if (this.state !== GAME_STATE.PLAYING) return
    this.elapsedSeconds += delta
    this.activeEffects.magnetRemaining = Math.max(0, this.activeEffects.magnetRemaining - delta)
    updateBird(this.bird, delta, this.config.gravity)
    const distance = this.getSpeed() * delta
    const spawnedObstacles = advanceObstacles(
      this.obstacles,
      distance,
      this.width,
      this.bounds,
      this.config,
      this.random,
      this.score
    )
    advancePickups(this.pickups, distance, delta, this.config)
    spawnedObstacles.forEach((obstacle) => {
      const index = this.obstacles.indexOf(obstacle)
      const previousObstacle = index > 0 ? this.obstacles[index - 1] : null
      this.pickups.push(...createChannelPickups(
        previousObstacle,
        obstacle,
        this.bounds,
        this.config,
        this.random,
        this.score,
        this.lives
      ))
    })

    if (this.activeEffects.magnetRemaining > 0) {
      attractCoins(this.pickups, this.bird, delta, this.config)
    }
    const collectedPickups = collectPickups(this.pickups, this.bird, (pickup) => {
      return pickup.type !== PICKUP_TYPE.GOLDEN_EGG || this.lives < (this.config.initialLives || 3)
    })
    let collectedCoins = 0
    collectedPickups.forEach((pickup) => {
      if (pickup.type === PICKUP_TYPE.COIN) {
        collectedCoins += 1
        return
      }
      if (pickup.type === PICKUP_TYPE.GOLDEN_EGG) {
        this.lives = Math.min(this.config.initialLives || 3, this.lives + 1)
        this.onPowerUp({ type: pickup.type, lives: this.lives, magnetRemaining: this.activeEffects.magnetRemaining })
        return
      }
      if (pickup.type === PICKUP_TYPE.MAGNET) {
        this.activeEffects.magnetRemaining = this.config.magnetDuration || 5
        this.onPowerUp({ type: pickup.type, lives: this.lives, magnetRemaining: this.activeEffects.magnetRemaining })
      }
    })
    if (collectedCoins > 0) {
      this.runCoins += collectedCoins
      this.onCoinCollect({ count: collectedCoins, runCoins: this.runCoins })
    }

    if (this.reviveObstacle && (
      !this.obstacles.includes(this.reviveObstacle) ||
      this.reviveObstacle.x + this.reviveObstacle.width < this.bird.x - this.bird.radius
    )) {
      this.reviveObstacle = null
    }

    this.obstacles.forEach((obstacle) => {
      if (!obstacle.scored && obstacle.x + obstacle.width < this.bird.x) {
        obstacle.scored = true
        this.score += 1
        this.lastScoreElapsed = this.elapsedSeconds
        this.onScore(this.score)
      }
    })

    const collision = getCollision(this.bird, this.obstacles, this.bounds, this.reviveObstacle)
    if (collision) {
      this.lives = Math.max(0, this.lives - 1)
      if (this.lives > 0) {
        this.state = GAME_STATE.REVIVING
        this.reviveElapsed = 0
        this.reviveObstacle = collision.obstacle || null
        this.bird.y = collision.obstacle
          ? collision.obstacle.gapY
          : this.bounds.top + (this.bounds.bottom - this.bounds.top) * 0.45
        this.bird.velocityY = 0
        this.bird.rotation = 0
        this.onLifeLost({ lives: this.lives, score: this.score })
        return
      }
      this.state = GAME_STATE.GAME_OVER
      this.bestScore = Math.max(this.bestScore, this.score)
      const coins = this.settleRunCoins()
      this.onGameOver({
        score: this.score,
        bestScore: this.bestScore,
        runCoins: coins.runCoins,
        totalCoins: coins.totalCoins
      })
    }
  }
}

module.exports = GameEngine
