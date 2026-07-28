'use strict'

const ITEM_DEFINITIONS = Object.freeze({
  'shield-bubble': Object.freeze({
    category: 'survival',
    rarity: 'common',
    duration: 0,
    sprite: 'shield-bubble',
    shieldHits: 1
  }),
  'light-feather': Object.freeze({
    category: 'movement',
    rarity: 'common',
    duration: 5,
    gravityMultiplier: 0.65,
    sprite: 'light-feather'
  }),
  hourglass: Object.freeze({
    category: 'tempo',
    rarity: 'common',
    duration: 4,
    obstacleSpeedMultiplier: 0.6,
    sprite: 'hourglass'
  }),
  goldenEgg: Object.freeze({
    category: 'survival',
    rarity: 'rare',
    duration: 0,
    sprite: 'golden-egg',
    restoreLife: 1
  }),
  magnet: Object.freeze({
    category: 'collection',
    rarity: 'rare',
    duration: 5,
    sprite: 'magnet',
    magnet: true
  })
})

function getItemDefinition(type) {
  return ITEM_DEFINITIONS[type] || null
}

module.exports = { ITEM_DEFINITIONS, getItemDefinition }
