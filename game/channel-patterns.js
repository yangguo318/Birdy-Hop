'use strict'

const CHANNEL_PATTERN = Object.freeze({
  STEADY: 'steady',
  RAMP_START: 'ramp-start',
  RAMP_FOLLOW: 'ramp-follow',
  S_START: 's-start',
  S_RETURN: 's-return',
  CADENCE: 'cadence',
  RECOVERY: 'recovery'
})

function getPatternChance(score) {
  if (score < 10) return 0
  if (score < 20) return 0.18
  if (score < 30) return 0.26
  if (score < 40) return 0.34
  if (score < 50) return 0.4
  if (score < 100) return 0.48
  return 0.56
}

function getBaseSpacing(difficulty) {
  return difficulty && difficulty.obstacleSpacing ? difficulty.obstacleSpacing : 250
}

function createSteadyPlan(difficulty) {
  return {
    kind: CHANNEL_PATTERN.STEADY,
    spacing: getBaseSpacing(difficulty),
    forbidFlag: false,
    forbidTrap: false,
    forceCoins: false
  }
}

function createRecoveryPlan(difficulty, config) {
  return {
    kind: CHANNEL_PATTERN.RECOVERY,
    spacing: getBaseSpacing(difficulty) + (config.channelRecoverySpacingBonus || 30),
    gapHeightBonus: config.channelRecoveryGapBonus || 6,
    controlledRoute: true,
    shiftRatio: 0,
    forbidFlag: true,
    forbidTrap: true,
    forceCoins: true
  }
}

function createRoutePlan(kind, difficulty, direction, options) {
  const settings = options || {}
  return {
    kind,
    spacing: getBaseSpacing(difficulty) + (settings.spacingDelta || 0),
    gapHeightBonus: settings.gapHeightBonus || 0,
    controlledRoute: true,
    shiftRatio: settings.shiftRatio,
    direction,
    followUp: settings.followUp || null,
    forbidFlag: true,
    forbidTrap: true,
    forceCoins: false
  }
}

function getFollowUpPlan(previousObstacle, difficulty) {
  const previousPlan = previousObstacle && previousObstacle.channelPlan
  if (!previousPlan || !previousPlan.followUp) return null
  const direction = previousPlan.direction || 1
  if (previousPlan.followUp === CHANNEL_PATTERN.RAMP_FOLLOW) {
    return createRoutePlan(CHANNEL_PATTERN.RAMP_FOLLOW, difficulty, direction, { shiftRatio: 0.3 })
  }
  if (previousPlan.followUp === CHANNEL_PATTERN.S_RETURN) {
    return createRoutePlan(CHANNEL_PATTERN.S_RETURN, difficulty, -direction, { shiftRatio: 0.26 })
  }
  return null
}

function createChannelPlan(previousObstacle, difficulty, config, random, score) {
  if (!previousObstacle) return createSteadyPlan(difficulty)
  if (previousObstacle.channelPressure) return createRecoveryPlan(difficulty, config)

  const followUp = getFollowUpPlan(previousObstacle, difficulty)
  if (followUp) return followUp

  const chance = getPatternChance(score || 0)
  if (!chance) return createSteadyPlan(difficulty)
  const roll = random || Math.random
  if (roll() >= chance) return createSteadyPlan(difficulty)

  const direction = roll() < 0.5 ? -1 : 1
  const kindRoll = roll()
  if ((score || 0) >= 30 && kindRoll < 0.2) {
    return createRoutePlan(CHANNEL_PATTERN.CADENCE, difficulty, direction, {
      spacingDelta: -(config.channelTightSpacingDelta || 18),
      gapHeightBonus: config.channelTightGapBonus || 10,
      shiftRatio: 0.18
    })
  }
  if ((score || 0) >= 20 && kindRoll < 0.58) {
    return createRoutePlan(CHANNEL_PATTERN.S_START, difficulty, direction, {
      shiftRatio: 0.26,
      followUp: CHANNEL_PATTERN.S_RETURN
    })
  }
  return createRoutePlan(CHANNEL_PATTERN.RAMP_START, difficulty, direction, {
    shiftRatio: 0.3,
    followUp: CHANNEL_PATTERN.RAMP_FOLLOW
  })
}

module.exports = { CHANNEL_PATTERN, createChannelPlan, createRecoveryPlan, getPatternChance }
