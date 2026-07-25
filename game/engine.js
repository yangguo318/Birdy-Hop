'use strict'

const { CONFIG, GAME_STATE } = require('./config')
const { flap, updateBird } = require('./physics')
const { hasCollision } = require('./collision')
const { advanceObstacles, seedObstacles } = require('./spawner')

class GameEngine {
  constructor(options) {
    const settings = options || {}
    this.config = settings.config || CONFIG
    this.random = settings.random || Math.random
    this.bestScore = settings.bestScore || 0
    this.onScore = settings.onScore || function () {}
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
    this.elapsedSeconds = 0
    this.lastScoreElapsed = -1
    this.lastFlapElapsed = -1
    this.bird = {
      x: this.width * 0.25,
      y: this.bounds.top + (this.bounds.bottom - this.bounds.top) * 0.45,
      velocityY: 0,
      rotation: 0,
      radius: this.config.birdRadius
    }
    this.obstacles = seedObstacles(this.width, this.bounds, this.config, this.random)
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
    const steps = Math.floor(this.score / this.config.speedStepScore)
    const ratio = Math.min(this.config.maxSpeedRatio, 1 + steps * this.config.speedStepRatio)
    return this.config.obstacleSpeed * ratio
  }

  update(deltaSeconds) {
    if (this.state !== GAME_STATE.PLAYING) return
    const delta = Math.min(this.config.maxDeltaSeconds, Math.max(0, deltaSeconds))
    this.elapsedSeconds += delta
    updateBird(this.bird, delta, this.config.gravity)
    advanceObstacles(this.obstacles, this.getSpeed() * delta, this.width, this.bounds, this.config, this.random)

    this.obstacles.forEach((obstacle) => {
      if (!obstacle.scored && obstacle.x + obstacle.width < this.bird.x) {
        obstacle.scored = true
        this.score += 1
        this.lastScoreElapsed = this.elapsedSeconds
        this.onScore(this.score)
      }
    })

    if (hasCollision(this.bird, this.obstacles, this.bounds)) {
      this.state = GAME_STATE.GAME_OVER
      this.bestScore = Math.max(this.bestScore, this.score)
      this.onGameOver({ score: this.score, bestScore: this.bestScore })
    }
  }
}

module.exports = GameEngine
