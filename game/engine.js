'use strict'

const { CONFIG, GAME_STATE } = require('./config')
const { getDifficulty } = require('./difficulty')
const { flap, updateBird } = require('./physics')
const { getCollision } = require('./collision')
const { advanceObstacles, seedObstacles } = require('./spawner')
const { createTrapForChannel } = require('./trap-spawner')
const { advanceTraps, getHeadwindGravityMultiplier } = require('./trap-motion')
const {
  applyItemEffect,
  consumeShield,
  createActiveEffects,
  getBirdRadiusMultiplier,
  getCoinMultiplier,
  getFlapVelocityMultiplier,
  getGravityMultiplier,
  getObstacleSpeedMultiplier,
  updateActiveEffects
} = require('./item-effects')
const { getItemDefinition } = require('./items')
const {
  PICKUP_TYPE,
  advancePickups,
  attractCoins,
  collectPickups,
  createChannelPickups
} = require('./pickups')

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value))
}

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
    this.onRevive = settings.onRevive || function () {}
    this.onTrapState = settings.onTrapState || function () {}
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
    this.reviveTrap = null
    this.activeEffects = createActiveEffects()
    this.comboCount = 0
    this.comboRemaining = 0
    this.comboMultiplier = 1
    this.lives = this.config.initialLives || 3
    this.traps = []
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
    this.pickups = []
    this.traps = []
    for (let index = 1; index < this.obstacles.length; index += 1) {
      this.createChannelContent(this.obstacles[index - 1], this.obstacles[index])
    }
  }

  createChannelContent(previousObstacle, obstacle) {
    const trap = createTrapForChannel(
      previousObstacle,
      obstacle,
      this.bounds,
      this.config,
      this.random,
      this.score
    )
    if (trap) {
      this.traps.push(trap)
      return
    }
    this.pickups.push(...createChannelPickups(
      previousObstacle,
      obstacle,
      this.bounds,
      this.config,
      this.random,
      this.score,
      this.lives,
      { forceCoins: Boolean(obstacle.channelPlan && obstacle.channelPlan.forceCoins) }
    ))
  }

  start() {
    if (this.state !== GAME_STATE.READY) return
    this.state = GAME_STATE.PLAYING
    flap(this.bird, this.getFlapVelocity())
    this.lastFlapElapsed = this.elapsedSeconds
  }

  tap() {
    if (this.state === GAME_STATE.READY) {
      this.start()
      return
    }
    if (this.state === GAME_STATE.PLAYING) {
      flap(this.bird, this.getFlapVelocity())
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
    return getDifficulty(this.score, this.config).speed * getObstacleSpeedMultiplier(this.activeEffects)
  }

  getFlapVelocity() {
    return this.config.flapVelocity * getFlapVelocityMultiplier(this.activeEffects, this.config)
  }

  syncBirdRadius() {
    if (!this.bird) return
    this.bird.radius = this.config.birdRadius * getBirdRadiusMultiplier(this.activeEffects, this.config)
  }

  updateCombo(deltaSeconds) {
    if (this.comboRemaining <= 0) return
    this.comboRemaining = Math.max(0, this.comboRemaining - deltaSeconds)
    if (this.comboRemaining === 0) {
      this.comboCount = 0
      this.comboMultiplier = 1
    }
  }

  collectCoinReward(count) {
    const amount = Math.max(0, Math.floor(count || 0))
    if (!amount) return 0
    if (this.score >= (this.config.comboUnlockScore || Infinity)) {
      this.comboCount += amount
      this.comboRemaining = this.config.comboWindow || 1.8
      const step = Math.max(1, this.config.comboStep || 3)
      const maximum = Math.max(1, this.config.comboMaximumMultiplier || 3)
      this.comboMultiplier = Math.min(maximum, 1 + Math.floor((this.comboCount - 1) / step))
    }
    return amount * this.comboMultiplier * getCoinMultiplier(this.activeEffects)
  }

  addRunCoins(count) {
    const amount = Math.max(0, Math.floor(count || 0))
    if (!amount) return 0
    this.runCoins += amount
    this.onCoinCollect({ count: amount, runCoins: this.runCoins })
    return amount
  }

  addScoreBonus(amount) {
    const scoreBonus = Math.max(0, Math.floor(amount || 0))
    if (!scoreBonus) return 0
    this.score += scoreBonus
    this.lastScoreElapsed = this.elapsedSeconds
    this.onScore(this.score)
    return scoreBonus
  }

  applyImmediateItemEffect(pickup, definition) {
    if (!definition) return null
    const result = {}
    if (definition.impulseVelocity) {
      this.bird.velocityY = Math.min(this.bird.velocityY, definition.impulseVelocity)
      result.lifted = true
    }
    if (definition.portal) {
      const minimum = this.bounds.top + this.bird.radius + 8
      const maximum = this.bounds.bottom - this.bird.radius - 8
      this.bird.y = clamp(pickup.targetY || this.bird.y, minimum, maximum)
      this.bird.velocityY = 0
      this.bird.rotation = 0
      result.portalTargetY = this.bird.y
    }
    if (definition.scoreBonus) result.scoreBonus = this.addScoreBonus(definition.scoreBonus)
    if (definition.coinBonus) result.coinBonus = this.addRunCoins(definition.coinBonus)
    if (definition.luckyChest) result.reward = this.openLuckyChest(pickup)
    return result
  }

  openLuckyChest(pickup) {
    const rewards = ['shield-bubble', 'light-feather', 'updraft', 'double-star', 'coins']
    if (this.lives < (this.config.initialLives || 3)) rewards.unshift(PICKUP_TYPE.GOLDEN_EGG)
    const index = Math.min(rewards.length - 1, Math.floor(this.random() * rewards.length))
    const reward = rewards[index]
    if (reward === 'coins') {
      return { type: reward, coinBonus: this.addRunCoins(this.config.luckyChestCoinReward || 4) }
    }
    if (reward === PICKUP_TYPE.GOLDEN_EGG) {
      this.lives = Math.min(this.config.initialLives || 3, this.lives + 1)
      return { type: reward, lives: this.lives }
    }
    const definition = applyItemEffect(this.activeEffects, reward, this.config)
    this.syncBirdRadius()
    const immediate = this.applyImmediateItemEffect(pickup, definition)
    return { type: reward, immediate }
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
        flap(this.bird, this.getFlapVelocity())
        this.lastFlapElapsed = this.elapsedSeconds
        this.onRevive()
      }
      return
    }
    if (this.state !== GAME_STATE.PLAYING) return
    this.elapsedSeconds += delta
    updateActiveEffects(this.activeEffects, delta)
    this.syncBirdRadius()
    this.updateCombo(delta)
    const headwindMultiplier = getHeadwindGravityMultiplier(this.bird, this.traps)
    updateBird(
      this.bird,
      delta,
      this.config.gravity * getGravityMultiplier(this.activeEffects, this.config) * headwindMultiplier
    )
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
    const trapStates = new Map(this.traps.map((trap) => [trap, trap.state]))
    advanceTraps(this.traps, distance, delta)
    this.traps.forEach((trap) => {
      if (trapStates.get(trap) !== trap.state) this.onTrapState({ type: trap.type, state: trap.state })
    })
    this.traps.forEach((trap) => {
      trap.disabled = this.activeEffects.lightningRemaining > 0
    })
    spawnedObstacles.forEach((obstacle) => {
      const index = this.obstacles.indexOf(obstacle)
      const previousObstacle = index > 0 ? this.obstacles[index - 1] : null
      this.createChannelContent(previousObstacle, obstacle)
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
        collectedCoins += this.collectCoinReward(1)
        return
      }
      if (pickup.type === PICKUP_TYPE.GOLDEN_EGG) {
        this.lives = Math.min(this.config.initialLives || 3, this.lives + 1)
        this.onPowerUp({ type: pickup.type, lives: this.lives, magnetRemaining: this.activeEffects.magnetRemaining })
        return
      }
      const definition = applyItemEffect(this.activeEffects, pickup.type, this.config) || getItemDefinition(pickup.type)
      this.syncBirdRadius()
      const immediate = this.applyImmediateItemEffect(pickup, definition)
      this.onPowerUp({
        type: pickup.type,
        lives: this.lives,
        shieldHits: this.activeEffects.shieldHits,
        magnetRemaining: this.activeEffects.magnetRemaining,
        lightFeatherRemaining: this.activeEffects.lightFeatherRemaining,
        hourglassRemaining: this.activeEffects.hourglassRemaining,
        immediate
      })
    })
    this.traps.forEach((trap) => {
      trap.disabled = this.activeEffects.lightningRemaining > 0
    })
    if (collectedCoins > 0) this.addRunCoins(collectedCoins)

    if (this.reviveObstacle && (
      !this.obstacles.includes(this.reviveObstacle) ||
      this.reviveObstacle.x + this.reviveObstacle.width < this.bird.x - this.bird.radius
    )) {
      this.reviveObstacle = null
    }
    if (this.reviveTrap && (
      !this.traps.includes(this.reviveTrap) ||
      this.reviveTrap.x + 24 < this.bird.x - this.bird.radius
    )) {
      this.reviveTrap = null
    }

    let rainbowCoins = 0
    this.obstacles.forEach((obstacle) => {
      if (!obstacle.scored && obstacle.x + obstacle.width < this.bird.x) {
        obstacle.scored = true
        this.score += 1
        this.lastScoreElapsed = this.elapsedSeconds
        this.onScore(this.score)
        if (this.activeEffects.rainbowRingRemaining > 0) {
          rainbowCoins += this.config.rainbowRingCoinBonus || 1
        }
      }
    })
    if (rainbowCoins > 0) this.addRunCoins(rainbowCoins)

    const collision = getCollision(
      this.bird,
      this.obstacles,
      this.bounds,
      this.reviveObstacle,
      this.traps,
      this.reviveTrap
    )
    if (collision && !(this.activeEffects.ghostMaskRemaining > 0 && collision.type !== 'bounds')) {
      if (collision.type !== 'bounds' && this.activeEffects.shieldCooldownRemaining > 0) return
      if (collision.type !== 'bounds' && consumeShield(this.activeEffects, this.config)) {
        this.onPowerUp({
          type: 'shield-bubble-block',
          lives: this.lives,
          shieldHits: this.activeEffects.shieldHits,
          trapType: collision.trapType || null
        })
        return
      }
      this.lives = Math.max(0, this.lives - 1)
      if (this.lives > 0) {
        this.state = GAME_STATE.REVIVING
        this.reviveElapsed = 0
        this.reviveObstacle = collision.obstacle || null
        this.reviveTrap = collision.trap || (collision.obstacle && collision.obstacle.trapId
          ? this.traps.find((trap) => trap.id === collision.obstacle.trapId) || null
          : null)
        const bypass = collision.obstacle && collision.obstacle.electricGateBypass
        this.bird.y = bypass
          ? bypass.y + bypass.height / 2
          : collision.obstacle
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
