'use strict'

const { TRAP_DEFINITIONS } = require('./trap-config')
const { getElectricGateBypass } = require('./obstacle-geometry')

function getTrapChannelChance(score) {
  if (score < TRAP_DEFINITIONS['spike-piston'].minimumScore) return 0
  if (score < 30) return 0.04
  if (score < 60) return 0.07
  if (score < 90) return 0.1
  if (score < 120) return 0.12
  return 0.14
}

function getTrapType(score, random) {
  const candidates = Object.keys(TRAP_DEFINITIONS).filter((type) => score >= TRAP_DEFINITIONS[type].minimumScore)
  if (!candidates.length) return null
  const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length))
  return candidates[index]
}

function isSafeTrapChannel(previousObstacle, nextObstacle, definition) {
  if (!previousObstacle || !nextObstacle) return false
  if (previousObstacle.styleVariant === 'flagged' || nextObstacle.styleVariant === 'flagged') return false
  if (previousObstacle.trapId || nextObstacle.trapId) return false
  if (nextObstacle.verticalChallenge || (nextObstacle.channelPlan && nextObstacle.channelPlan.forbidTrap)) return false
  if (Math.abs((nextObstacle.gapY || 0) - (previousObstacle.gapY || 0)) > 90) return false
  return Math.min(previousObstacle.gapHeight, nextObstacle.gapHeight) >= definition.safeGap + 32
}

function createTrapForChannel(previousObstacle, nextObstacle, bounds, config, random, score, options) {
  if (!previousObstacle || !nextObstacle) return null
  const roll = random || Math.random
  const currentScore = score || 0
  const settings = options || {}
  if (settings.force !== true && roll() >= getTrapChannelChance(currentScore)) return null
  const type = settings.type || getTrapType(currentScore, roll)
  const definition = TRAP_DEFINITIONS[type]
  if (!definition || !isSafeTrapChannel(previousObstacle, nextObstacle, definition)) return null
  const electricGateBypass = type === 'electric-gate'
    ? getElectricGateBypass(nextObstacle, bounds, definition)
    : null
  if (type === 'electric-gate' && !electricGateBypass) return null
  const gapY = (previousObstacle.gapY + nextObstacle.gapY) / 2
  const gapHeight = Math.min(previousObstacle.gapHeight, nextObstacle.gapHeight)
  const channelCenterX = (previousObstacle.x + previousObstacle.width + nextObstacle.x) / 2
  const side = electricGateBypass ? electricGateBypass.section : (roll() < 0.5 ? 'top' : 'bottom')
  const trap = {
    id: `trap-${nextObstacle.id || Math.round(nextObstacle.x)}-${type}`,
    type,
    obstacleId: nextObstacle.id,
    obstacle: nextObstacle,
    x: type === 'electric-gate' ? nextObstacle.x + nextObstacle.width / 2 : channelCenterX,
    y: gapY,
    gapY,
    gapHeight,
    side,
    state: 'warning',
    stateElapsed: 0,
    angle: 0,
    active: false,
    phase: roll()
  }
  if (type === 'headwind-cloud') {
    trap.effectOnly = true
  } else if (type === 'falling-boulder') {
    trap.startY = side === 'top' ? bounds.top - definition.radius * 2 : bounds.bottom + definition.radius * 2
    trap.impactY = side === 'top'
      ? nextObstacle.gapY - nextObstacle.gapHeight / 2 + definition.impactInset
      : nextObstacle.gapY + nextObstacle.gapHeight / 2 - definition.impactInset
  } else if (type === 'pendulum-ball') {
    trap.anchorY = side === 'top'
      ? nextObstacle.gapY - nextObstacle.gapHeight / 2 - 10
      : nextObstacle.gapY + nextObstacle.gapHeight / 2 + 10
    trap.anchorX = trap.x
    trap.angle = trap.phase * Math.PI * 2
  }
  nextObstacle.trapId = trap.id
  nextObstacle.channelPressure = 'trap'
  if (electricGateBypass) nextObstacle.electricGateBypass = electricGateBypass
  return trap
}

function seedTraps(obstacles, bounds, config, random, score) {
  const traps = []
  for (let index = 1; index < obstacles.length; index += 1) {
    const trap = createTrapForChannel(obstacles[index - 1], obstacles[index], bounds, config, random, score)
    if (trap) traps.push(trap)
  }
  return traps
}

module.exports = { createTrapForChannel, getTrapChannelChance, getTrapType, isSafeTrapChannel, seedTraps }
