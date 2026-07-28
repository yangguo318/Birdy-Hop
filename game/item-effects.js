'use strict'

const { getItemDefinition } = require('./items')

function createActiveEffects() {
  return {
    shieldHits: 0,
    shieldCooldownRemaining: 0,
    lightFeatherRemaining: 0,
    hourglassRemaining: 0,
    magnetRemaining: 0
  }
}

function updateActiveEffects(effects, deltaSeconds) {
  const delta = Math.max(0, deltaSeconds || 0)
  ;['shieldCooldownRemaining', 'lightFeatherRemaining', 'hourglassRemaining', 'magnetRemaining'].forEach((key) => {
    effects[key] = Math.max(0, (effects[key] || 0) - delta)
  })
  return effects
}

function applyItemEffect(effects, type, config) {
  const definition = getItemDefinition(type)
  if (!definition) return null
  const settings = config || {}
  if (definition.shieldHits) {
    effects.shieldHits = Math.max(effects.shieldHits || 0, definition.shieldHits)
  }
  if (definition.gravityMultiplier) {
    effects.lightFeatherRemaining = settings.lightFeatherDuration || definition.duration
  }
  if (definition.obstacleSpeedMultiplier) {
    effects.hourglassRemaining = settings.hourglassDuration || definition.duration
  }
  if (definition.magnet) {
    effects.magnetRemaining = settings.magnetDuration || definition.duration
  }
  return definition
}

function consumeShield(effects, config) {
  if (!effects || effects.shieldHits <= 0 || effects.shieldCooldownRemaining > 0) return false
  effects.shieldHits -= 1
  effects.shieldCooldownRemaining = (config && config.shieldCollisionCooldown) || 0.25
  return true
}

function getGravityMultiplier(effects) {
  return effects && effects.lightFeatherRemaining > 0 ? 0.65 : 1
}

function getObstacleSpeedMultiplier(effects) {
  return effects && effects.hourglassRemaining > 0 ? 0.6 : 1
}

module.exports = {
  applyItemEffect,
  consumeShield,
  createActiveEffects,
  getGravityMultiplier,
  getObstacleSpeedMultiplier,
  updateActiveEffects
}
