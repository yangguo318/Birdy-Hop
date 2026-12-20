'use strict'

const { getItemDefinition } = require('./items')

const TIMED_EFFECT_KEYS = Object.freeze([
  'lightFeatherRemaining',
  'hourglassRemaining',
  'magnetRemaining',
  'ghostMaskRemaining',
  'shrinkMoonRemaining',
  'updraftRemaining',
  'lightningRemaining',
  'springShoeRemaining',
  'doubleStarRemaining',
  'rainbowRingRemaining'
])

const ACTIVE_EFFECT_PRIORITY = Object.freeze([
  ['shield-bubble', 'shieldHits'],
  ['ghost-mask', 'ghostMaskRemaining'],
  ['lightning', 'lightningRemaining'],
  ['rainbow-ring', 'rainbowRingRemaining'],
  ['double-star', 'doubleStarRemaining'],
  ['updraft', 'updraftRemaining'],
  ['shrink-moon', 'shrinkMoonRemaining'],
  ['spring-shoe', 'springShoeRemaining'],
  ['light-feather', 'lightFeatherRemaining'],
  ['hourglass', 'hourglassRemaining'],
  ['magnet', 'magnetRemaining']
])

function createActiveEffects() {
  return {
    shieldHits: 0,
    shieldCooldownRemaining: 0,
    lightFeatherRemaining: 0,
    hourglassRemaining: 0,
    magnetRemaining: 0,
    ghostMaskRemaining: 0,
    shrinkMoonRemaining: 0,
    updraftRemaining: 0,
    lightningRemaining: 0,
    springShoeRemaining: 0,
    doubleStarRemaining: 0,
    rainbowRingRemaining: 0
  }
}

function updateActiveEffects(effects, deltaSeconds) {
  const delta = Math.max(0, deltaSeconds || 0)
  ;['shieldCooldownRemaining', ...TIMED_EFFECT_KEYS].forEach((key) => {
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
  if (definition.effect) {
    effects[definition.effect] = settings[definition.durationConfig] || definition.duration
  }
  return definition
}

function consumeShield(effects, config) {
  if (!effects || effects.shieldHits <= 0 || effects.shieldCooldownRemaining > 0) return false
  effects.shieldHits -= 1
  effects.shieldCooldownRemaining = (config && config.shieldCollisionCooldown) || 0.25
  return true
}

function getGravityMultiplier(effects, config) {
  if (!effects) return 1
  let multiplier = effects.lightFeatherRemaining > 0 ? 0.65 : 1
  if (effects.updraftRemaining > 0) {
    multiplier = Math.min(multiplier, (config && config.updraftGravityMultiplier) || 0.42)
  }
  return multiplier
}

function getObstacleSpeedMultiplier(effects) {
  return effects && effects.hourglassRemaining > 0 ? 0.6 : 1
}

function getBirdRadiusMultiplier(effects, config) {
  return effects && effects.shrinkMoonRemaining > 0
    ? (config && config.shrinkMoonRadiusMultiplier) || 0.68
    : 1
}

function getFlapVelocityMultiplier(effects, config) {
  return effects && effects.springShoeRemaining > 0
    ? (config && config.springShoeFlapMultiplier) || 1.22
    : 1
}

function getCoinMultiplier(effects) {
  return effects && effects.doubleStarRemaining > 0 ? 2 : 1
}

function getPrimaryActiveEffect(effects) {
  if (!effects) return null
  for (const [type, key] of ACTIVE_EFFECT_PRIORITY) {
    if (key === 'shieldHits' ? effects[key] > 0 : effects[key] > 0) {
      return { type, key, remaining: key === 'shieldHits' ? 0 : effects[key] }
    }
  }
  return null
}

module.exports = {
  ACTIVE_EFFECT_PRIORITY,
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
}
