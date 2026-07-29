'use strict'

const ITEM_DEFINITIONS = Object.freeze({
  'shield-bubble': Object.freeze({
    category: 'survival',
    rarity: 'common',
    duration: 0,
    sprite: 'shield-bubble',
    shieldHits: 1,
    minimumScore: 8
  }),
  'light-feather': Object.freeze({
    category: 'movement',
    rarity: 'common',
    duration: 5,
    gravityMultiplier: 0.65,
    sprite: 'light-feather',
    effect: 'lightFeatherRemaining',
    durationConfig: 'lightFeatherDuration',
    minimumScore: 12
  }),
  hourglass: Object.freeze({
    category: 'tempo',
    rarity: 'common',
    duration: 4,
    obstacleSpeedMultiplier: 0.6,
    sprite: 'hourglass',
    effect: 'hourglassRemaining',
    durationConfig: 'hourglassDuration',
    minimumScore: 16
  }),
  goldenEgg: Object.freeze({
    category: 'survival',
    rarity: 'rare',
    duration: 0,
    sprite: 'golden-egg',
    restoreLife: 1,
    minimumScore: 0
  }),
  magnet: Object.freeze({
    category: 'collection',
    rarity: 'rare',
    duration: 5,
    sprite: 'magnet',
    magnet: true,
    effect: 'magnetRemaining',
    durationConfig: 'magnetDuration',
    minimumScore: 10
  }),
  'ghost-mask': Object.freeze({
    category: 'survival',
    rarity: 'rare',
    duration: 3.5,
    sprite: 'ghost-mask',
    effect: 'ghostMaskRemaining',
    durationConfig: 'ghostMaskDuration',
    minimumScore: 18
  }),
  'shrink-moon': Object.freeze({
    category: 'movement',
    rarity: 'common',
    duration: 5,
    sprite: 'shrink-moon',
    effect: 'shrinkMoonRemaining',
    durationConfig: 'shrinkMoonDuration',
    minimumScore: 22
  }),
  updraft: Object.freeze({
    category: 'movement',
    rarity: 'common',
    duration: 2.4,
    sprite: 'updraft',
    effect: 'updraftRemaining',
    durationConfig: 'updraftDuration',
    impulseVelocity: -290,
    minimumScore: 26
  }),
  lightning: Object.freeze({
    category: 'control',
    rarity: 'rare',
    duration: 3,
    sprite: 'lightning',
    effect: 'lightningRemaining',
    durationConfig: 'lightningDuration',
    minimumScore: 30
  }),
  'spring-shoe': Object.freeze({
    category: 'movement',
    rarity: 'common',
    duration: 5,
    sprite: 'spring-shoe',
    effect: 'springShoeRemaining',
    durationConfig: 'springShoeDuration',
    minimumScore: 34
  }),
  'double-star': Object.freeze({
    category: 'collection',
    rarity: 'rare',
    duration: 6,
    sprite: 'double-star',
    effect: 'doubleStarRemaining',
    durationConfig: 'doubleStarDuration',
    minimumScore: 38
  }),
  portal: Object.freeze({
    category: 'movement',
    rarity: 'rare',
    duration: 0,
    sprite: 'portal',
    portal: true,
    minimumScore: 46
  }),
  'rainbow-ring': Object.freeze({
    category: 'collection',
    rarity: 'rare',
    duration: 5,
    sprite: 'rainbow-ring',
    effect: 'rainbowRingRemaining',
    durationConfig: 'rainbowRingDuration',
    minimumScore: 50
  }),
  'lucky-chest': Object.freeze({
    category: 'surprise',
    rarity: 'rare',
    duration: 0,
    sprite: 'lucky-chest',
    luckyChest: true,
    minimumScore: 58
  }),
  'victory-crown': Object.freeze({
    category: 'reward',
    rarity: 'rare',
    duration: 0,
    sprite: 'victory-crown',
    scoreBonus: 3,
    coinBonus: 6,
    minimumScore: 68
  })
})

function getItemDefinition(type) {
  return ITEM_DEFINITIONS[type] || null
}

module.exports = { ITEM_DEFINITIONS, getItemDefinition }
