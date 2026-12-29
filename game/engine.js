'use strict'

const { CONFIG, GAME_STATE, HIT_DURATION } = require('./config')
const { worlds, stages, unlockedMark, current, storm } = require('./worlds')
const { resetMonsters, tryMonster, advanceMonsters, monsterCollision } = require('./monsters')
const { SPACE, advanceGates, meteorCollision } = require('./space')
const { getDifficulty } = require('./difficulty')
const { flap, updateBird } = require('./physics')
const { getCollision } = require('./collision')
const { advanceObstacles, seedObstacles } = require('./spawner')
const { createTrapForChannel } = require('./trap-spawner')
const { TRAP_DEFINITIONS } = require('./trap-config')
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
    this.routeMark = unlockedMark(this.bestScore, settings.routeMark)
    this.onUnlock = settings.onUnlock || function () {}
    this.totalCoins = Math.max(0, Math.floor(Number(settings.totalCoins) || 0))
    this.onDamage = settings.onDamage || function () {}
    this.onStage = settings.onStage || function () {}
    this.onScore = settings.onScore || function () {}
    this.onCoinCollect = settings.onCoinCollect || function () {}
    this.onPowerUp = event => {
      this.lastPickup = { type: event.type, time: this.elapsedSeconds }
      if (settings.onPowerUp) settings.onPowerUp(event)
    }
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
    this.level = 'cloud'
    this.destination = null
    this.startLevel = 'cloud'
    this.unlockedLevel = null
    this.lastHit = null
    this.lastPickup = null
    this.pendingLevel = null
    this.newBest = false
    this.resumeState = null
    this.transitionRemaining = 0
    this.spaceStart = 0
    this.resetRelief()
    resetMonsters(this)
    this.meteorGates = []
    this.reviveMeteorGate = null
    this.shieldedRock = null
    this.score = 0
    this.runCoins = 0
    this.committedRunCoins = 0
    this.elapsedSeconds = 0
    this.flightDistance = 0
    this.lastScoreElapsed = -1
    this.lastFlapElapsed = -1
    this.reviveElapsed = 0
    this.gameOverElapsed = Infinity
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

  resetRelief() {
    this.lastDamageTime = -Infinity
    this.reliefUntil = 0
    this.earlyStruggle = false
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
    this.introducedTrap = false
    for (let index = 1; index < this.obstacles.length; index += 1) {
      this.createChannelContent(this.obstacles[index - 1], this.obstacles[index])
    }
  }

  createChannelContent(previousObstacle, obstacle) {
    // Skip only the first probability roll. Unsafe channels postpone the spike.
    const firstSpike = !this.introducedTrap && this.score >= TRAP_DEFINITIONS['spike-piston'].minimumScore
    const trap = createTrapForChannel(
      previousObstacle,
      obstacle,
      this.bounds,
      this.config,
      this.random,
      this.score,
      firstSpike ? { force: true, type: 'spike-piston' } : undefined
    )
    if (trap) {
      this.introducedTrap = true
      this.traps.push(trap)
      return
    }
    const rewards = createChannelPickups(
      previousObstacle,
      obstacle,
      this.bounds,
      this.config,
      this.random,
      this.score,
      this.lives,
      { forceCoins: Boolean(obstacle.channelPlan && obstacle.channelPlan.forceCoins) }
    )
    this.pickups.push(...rewards)
    tryMonster(this, previousObstacle, obstacle, rewards)
  }

  // Difficulty uses the route's absolute position. Only points earned
  // since takeoff count for records, daily challenges and sharing.
  get runScore() {
    return this.score - worlds[this.startLevel].mark
  }

  canStartRoute(level) {
    return stages.some(stage => stage.id === level && stage.mark <= this.routeMark)
  }

  startRoute(level) {
    if (this.state !== GAME_STATE.READY || !this.canStartRoute(level)) return false
    this.startLevel = level
    this.start()
    if (level !== 'cloud') {
      this.score = worlds[level].mark
      this.pendingLevel = level
      this.updateTransition(SPACE.transition)
    }
    return true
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
    if (this.state === GAME_STATE.PLAYING && !this.pendingLevel && !this.transitionRemaining) {
      flap(this.bird, this.getFlapVelocity())
      this.lastFlapElapsed = this.elapsedSeconds
    }
  }

  pause() {
    if (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.REVIVING) {
      this.resumeState = this.state
      this.state = GAME_STATE.PAUSED
    }
  }

  resume() {
    if (this.state === GAME_STATE.PAUSED) this.state = this.resumeState || GAME_STATE.PLAYING
  }

  getSpeed() {
    const gust = this.level === 'ice' ? 1 + 0.07 * storm(this.elapsedSeconds) : 1
    const speed = getDifficulty(this.score, this.config).speed * gust
    return speed * getObstacleSpeedMultiplier(this.activeEffects)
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
    this.onScore(this.runScore)
    const next = worlds[this.level].next
    if (next && this.score >= next.mark) {
      this.pendingLevel = next.id
      if (next.mark > this.routeMark) {
        this.routeMark = next.mark
        this.unlockedLevel = next.id
        this.onUnlock(next.mark)
      }
    }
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

  advanceCloud(distance, delta) {
    advanceMonsters(this, distance)
    const spawnedObstacles = advanceObstacles(
      this.obstacles,
      distance,
      this.width,
      this.bounds,
      this.config,
      this.random,
      this.score,
      this.elapsedSeconds < this.reliefUntil,
      this.lives === 1 ? (this.earlyStruggle ? 54 : 20) : 0
    )
    advanceTraps(this.traps, distance, delta)
    spawnedObstacles.forEach((obstacle) => {
      const index = this.obstacles.indexOf(obstacle)
      const previousObstacle = index > 0 ? this.obstacles[index - 1] : null
      this.createChannelContent(previousObstacle, obstacle)
    })
  }

  updateTransition(delta) {
    if (this.pendingLevel) {
      this.destination = this.pendingLevel
      this.pendingLevel = null
      this.transitionRemaining = SPACE.transition
      this.onStage('transition')
    }
    this.transitionRemaining -= delta
    if (this.transitionRemaining > 1e-8) return
    this.transitionRemaining = 0
    this.level = this.destination
    this.destination = null
    resetMonsters(this)
    this.meteorGates = []
    this.reviveMeteorGate = null
    this.shieldedRock = null
    this.lastPickup = null
    this.spaceStart = this.elapsedSeconds
    this.resetRelief()
    this.obstacles = []
    this.pickups = []
    this.traps = []
    this.reviveObstacle = null
    this.reviveTrap = null
    this.bird.y = (this.bounds.top + this.bounds.bottom) / 2
    flap(this.bird, -235)
    this.lastFlapElapsed = this.elapsedSeconds
    advanceGates(this, 0)
    this.onStage(this.level)
  }

  get hitElapsed() {
    if (this.state === GAME_STATE.GAME_OVER) return this.gameOverElapsed
    const state = this.state === GAME_STATE.PAUSED ? this.resumeState : this.state
    return state === GAME_STATE.REVIVING ? this.reviveElapsed : Infinity
  }

  // Show the final hit before covering it. Settlement is still immediate.
  get resultFade() {
    return clamp((this.gameOverElapsed - HIT_DURATION) / 0.25, 0, 1)
  }

  update(deltaSeconds) {
    const delta = Math.min(this.config.maxDeltaSeconds, Math.max(0, deltaSeconds))
    if (this.state === GAME_STATE.GAME_OVER) {
      if (this.resultFade < 1) this.gameOverElapsed += delta
      return
    }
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
    if (this.pendingLevel || this.transitionRemaining > 0) {
      this.updateTransition(delta)
      return
    }
    this.elapsedSeconds += delta
    updateActiveEffects(this.activeEffects, delta)
    this.syncBirdRadius()
    this.updateCombo(delta)
    const headwindMultiplier = getHeadwindGravityMultiplier(this.bird, this.traps)
    updateBird(
      this.bird,
      delta,
      this.config.gravity * getGravityMultiplier(this.activeEffects, this.config) * headwindMultiplier * current(this.level, this.elapsedSeconds)
    )
    const distance = this.getSpeed() * delta
    this.flightDistance += distance
    advancePickups(this.pickups, distance, delta, this.config)
    if (this.level !== 'cloud') advanceGates(this, distance)
    else this.advanceCloud(distance, delta)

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
      // Resolve the cue after pickups. A lightning pickup in this frame silences the gate.
      const audible = !trap.disabled && trap.x <= this.width && trap.x >= this.bird.x - this.bird.radius
      if (audible && trap.cueState !== trap.state) this.onTrapState({ type: trap.type, state: trap.state })
      trap.cueState = audible ? trap.state : null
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

    const encounter = monsterCollision(this)
    const collision = getCollision(
      this.bird, this.obstacles, this.bounds, this.reviveObstacle, this.traps, this.reviveTrap
    ) || meteorCollision(this.bird, this.meteorGates, this.reviveMeteorGate, this.shieldedRock) || encounter
    const space = this.level !== 'cloud'
    const channels = space ? this.meteorGates : this.obstacles
    for (const channel of channels) {
      const edge = space ? channel.scoreX : channel.x + channel.width
      if (channel.scored || edge >= this.bird.x) continue
      channel.scored = true
      if (space && collision && (collision.type === 'bounds' || !this.activeEffects.ghostMaskRemaining)) continue
      this.addScoreBonus(1)
      if (this.activeEffects.rainbowRingRemaining > 0) this.addRunCoins(this.config.rainbowRingCoinBonus || 1)
    }

    if (collision && !(this.activeEffects.ghostMaskRemaining > 0 && collision.type !== 'bounds')) {
      if (collision.type !== 'bounds' && this.activeEffects.shieldCooldownRemaining > 0) return
      // Neutralise this one attacker on either shield block or loss of life.
      if (collision.monster) collision.monster.spent = true
      if (collision.type !== 'bounds' && consumeShield(this.activeEffects, this.config)) {
        this.shieldedRock = collision.meteor || null
        this.onPowerUp({
          type: 'shield-bubble-block',
          lives: this.lives,
          shieldHits: this.activeEffects.shieldHits,
          trapType: collision.trapType || null
        })
        return
      }

      const cause = collision.gate ? worlds[this.level].hazard : collision.trapType || collision.type
      this.lives = Math.max(0, this.lives - 1)
      // Use active flight time so pausing and hatching do not consume relief.
      if (this.elapsedSeconds - this.lastDamageTime <= 10) this.reliefUntil = this.elapsedSeconds + 3
      if (this.level === 'cloud' && this.score < 60 && this.lives === 1) this.earlyStruggle = true
      this.lastDamageTime = this.elapsedSeconds
      this.lastHit = { ...this.bird }
      this.onDamage({ cause, lives: this.lives, score: this.runScore, level: this.level })
      if (this.lives > 0) {
        this.state = GAME_STATE.REVIVING
        this.reviveElapsed = 0
        this.reviveMeteorGate = collision.gate || null
        this.reviveObstacle = collision.obstacle || null
        this.reviveTrap = collision.trap || (collision.obstacle && collision.obstacle.trapId
          ? this.traps.find((trap) => trap.id === collision.obstacle.trapId) || null
          : null)
        const bypass = collision.obstacle && collision.obstacle.electricGateBypass
        // Offset the automatic upward flap that follows the hatch.
        if (collision.monster) this.bird.y = collision.monster.exitY + 24
        else if (collision.gate) this.bird.y = collision.gate.corridor.centerY
        else if (bypass) this.bird.y = bypass.y + bypass.height / 2
        else if (collision.obstacle) this.bird.y = collision.obstacle.gapY
        else this.bird.y = this.bounds.top + (this.bounds.bottom - this.bounds.top) * 0.45
        this.bird.velocityY = 0
        this.bird.rotation = 0
        this.onLifeLost({ lives: this.lives, score: this.runScore })
        return
      }
      this.state = GAME_STATE.GAME_OVER
      this.gameOverElapsed = 0
      this.newBest = this.runScore > this.bestScore
      this.bestScore = Math.max(this.bestScore, this.runScore)
      const coins = this.settleRunCoins()
      this.onGameOver({
        score: this.runScore,
        bestScore: this.bestScore,
        runCoins: coins.runCoins,
        totalCoins: coins.totalCoins
      })
    }
  }
}

module.exports = GameEngine
