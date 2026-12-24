'use strict'

const { ITEM_DEFINITIONS } = require('./items')

const PICKUP_TYPE = Object.freeze({
  COIN: 'coin',
  GOLDEN_EGG: 'goldenEgg',
  MAGNET: 'magnet',
  SHIELD_BUBBLE: 'shield-bubble',
  LIGHT_FEATHER: 'light-feather',
  HOURGLASS: 'hourglass',
  GHOST_MASK: 'ghost-mask',
  SHRINK_MOON: 'shrink-moon',
  UPDRAFT: 'updraft',
  LIGHTNING: 'lightning',
  SPRING_SHOE: 'spring-shoe',
  DOUBLE_STAR: 'double-star',
  PORTAL: 'portal',
  RAINBOW_RING: 'rainbow-ring',
  LUCKY_CHEST: 'lucky-chest',
  VICTORY_CROWN: 'victory-crown'
})

const ITEM_SPAWN_ORDER = Object.freeze([
  PICKUP_TYPE.GOLDEN_EGG,
  PICKUP_TYPE.MAGNET,
  PICKUP_TYPE.SHIELD_BUBBLE,
  PICKUP_TYPE.LIGHT_FEATHER,
  PICKUP_TYPE.HOURGLASS,
  PICKUP_TYPE.GHOST_MASK,
  PICKUP_TYPE.SHRINK_MOON,
  PICKUP_TYPE.UPDRAFT,
  PICKUP_TYPE.LIGHTNING,
  PICKUP_TYPE.SPRING_SHOE,
  PICKUP_TYPE.DOUBLE_STAR,
  PICKUP_TYPE.PORTAL,
  PICKUP_TYPE.RAINBOW_RING,
  PICKUP_TYPE.LUCKY_CHEST,
  PICKUP_TYPE.VICTORY_CROWN
])

const ITEM_UNLOCK_CONFIG_KEYS = Object.freeze({
  'shield-bubble': 'shieldUnlockScore',
  'light-feather': 'lightFeatherUnlockScore',
  hourglass: 'hourglassUnlockScore',
  magnet: 'magnetUnlockScore',
  'ghost-mask': 'ghostMaskUnlockScore',
  'shrink-moon': 'shrinkMoonUnlockScore',
  updraft: 'updraftUnlockScore',
  lightning: 'lightningUnlockScore',
  'spring-shoe': 'springShoeUnlockScore',
  'double-star': 'doubleStarUnlockScore',
  portal: 'portalUnlockScore',
  'rainbow-ring': 'rainbowRingUnlockScore',
  'lucky-chest': 'luckyChestUnlockScore',
  'victory-crown': 'victoryCrownUnlockScore'
})

function getCoinRouteChance(score) {
  if (score < 5) return 0.3
  if (score < 10) return 0.4
  if (score < 20) return 0.5
  if (score < 30) return 0.55
  if (score < 40) return 0.6
  return 0.65
}

function getItemChannelChance(score) {
  if (score < 10) return 0
  if (score < 20) return 0.1
  if (score < 30) return 0.14
  if (score < 40) return 0.18
  return 0.22
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value))
}

function isFlaggedChannel(previousObstacle, nextObstacle) {
  return previousObstacle.styleVariant === 'flagged' || nextObstacle.styleVariant === 'flagged'
}

function getRouteGeometry(previousObstacle, nextObstacle, bounds, radius) {
  const safeTop = bounds.top + radius + 12
  const safeBottom = bounds.bottom - radius - 12
  const startY = clamp(previousObstacle.gapY, safeTop, safeBottom)
  const endY = clamp(nextObstacle.gapY, safeTop, safeBottom)
  const shift = endY - startY
  const arcHeight = Math.min(16, Math.abs(shift) * 0.12)
  const shape = Math.abs(shift) < 24 ? 'straight' : shift < 0 ? 'rising' : 'falling'
  return { safeTop, safeBottom, startY, endY, shift, arcHeight, shape }
}

function getRouteY(geometry, t) {
  const linearY = geometry.startY + geometry.shift * t
  const curve = geometry.shape === 'straight'
    ? 0
    : Math.sign(geometry.shift) * geometry.arcHeight * Math.sin(Math.PI * t)
  return clamp(linearY + curve, geometry.safeTop, geometry.safeBottom)
}

function createCoinRoute(previousObstacle, nextObstacle, bounds, config, random, score, options) {
  if (!previousObstacle || !nextObstacle) return []
  if (isFlaggedChannel(previousObstacle, nextObstacle)) return []

  const roll = random || Math.random
  const settings = options || {}
  if (!settings.force && roll() >= getCoinRouteChance(score || 0)) return []

  const minimumCount = config.coinRouteMinCount || 3
  const maximumCount = config.coinRouteMaxCount || 5
  const count = minimumCount + Math.floor(roll() * (maximumCount - minimumCount + 1))
  const radius = config.coinRadius || 9
  const edgePadding = config.coinRouteEdgePadding || 38
  const startX = previousObstacle.x + previousObstacle.width + edgePadding
  const endX = nextObstacle.x - edgePadding
  if (endX <= startX) return []

  const geometry = getRouteGeometry(previousObstacle, nextObstacle, bounds, radius)

  return Array.from({ length: count }, (_, index) => {
    const t = count === 1 ? 0.5 : index / (count - 1)
    return {
      type: PICKUP_TYPE.COIN,
      x: startX + (endX - startX) * t,
      y: getRouteY(geometry, t),
      radius,
      routeShape: geometry.shape,
      phase: index * 0.85 + (nextObstacle.decorationSeed || 0) * Math.PI,
      collected: false,
      collectElapsed: 0
    }
  })
}

function createItemPickup(type, previousObstacle, nextObstacle, bounds, config) {
  if (!previousObstacle || !nextObstacle || isFlaggedChannel(previousObstacle, nextObstacle)) return null
  const definition = ITEM_DEFINITIONS[type] || {}
  const radius = type === PICKUP_TYPE.SHIELD_BUBBLE
    ? config.shieldItemRadius || 20
    : type === PICKUP_TYPE.LIGHT_FEATHER
      ? config.featherItemRadius || 16
      : type === PICKUP_TYPE.HOURGLASS
        ? config.hourglassItemRadius || 16
        : definition.portal || type === PICKUP_TYPE.LUCKY_CHEST || type === PICKUP_TYPE.VICTORY_CROWN
          ? config.largeItemRadius || 20
          : config.specialItemRadius || config.itemRadius || 15
  const geometry = getRouteGeometry(previousObstacle, nextObstacle, bounds, radius)
  return {
    type,
    x: (previousObstacle.x + previousObstacle.width + nextObstacle.x) / 2,
    y: getRouteY(geometry, 0.5),
    targetY: clamp(nextObstacle.gapY, geometry.safeTop, geometry.safeBottom),
    targetGapHeight: nextObstacle.gapHeight,
    radius,
    routeShape: geometry.shape,
    phase: (nextObstacle.decorationSeed || 0) * Math.PI,
    collected: false,
    collectElapsed: 0
  }
}

function getItemUnlockScore(type, config) {
  const definition = ITEM_DEFINITIONS[type]
  if (!definition) return Infinity
  const key = ITEM_UNLOCK_CONFIG_KEYS[type]
  return key && typeof config[key] === 'number' ? config[key] : definition.minimumScore || 0
}

function createChannelPickups(previousObstacle, nextObstacle, bounds, config, random, score, lives, options) {
  if (!previousObstacle || !nextObstacle || isFlaggedChannel(previousObstacle, nextObstacle)) return []
  const roll = random || Math.random
  const settings = options || {}
  const currentScore = score || 0
  if (settings.forceCoins) {
    return createCoinRoute(previousObstacle, nextObstacle, bounds, config, roll, currentScore, { force: true })
  }
  const contentRoll = roll()
  const itemChance = getItemChannelChance(currentScore)
  if (contentRoll < itemChance) {
    const eligibleTypes = ITEM_SPAWN_ORDER.filter((type) => {
      if (type === PICKUP_TYPE.GOLDEN_EGG && lives >= (config.initialLives || 3)) return false
      return currentScore >= getItemUnlockScore(type, config)
    })
    if (lives === 1) eligibleTypes.push(PICKUP_TYPE.GOLDEN_EGG)
    if (eligibleTypes.length) {
      const typeIndex = eligibleTypes.length === 1 ? 0 : Math.floor(roll() * eligibleTypes.length)
      const pickup = createItemPickup(eligibleTypes[typeIndex], previousObstacle, nextObstacle, bounds, config)
      return pickup ? [pickup] : []
    }
  }
  if (contentRoll < itemChance + getCoinRouteChance(currentScore)) {
    return createCoinRoute(previousObstacle, nextObstacle, bounds, config, roll, currentScore, { force: true })
  }
  return []
}

function seedCoinRoutes(obstacles, bounds, config, random, score) {
  const pickups = []
  for (let index = 1; index < obstacles.length; index += 1) {
    pickups.push(...createCoinRoute(obstacles[index - 1], obstacles[index], bounds, config, random, score))
  }
  return pickups
}

function seedChannelPickups(obstacles, bounds, config, random, score, lives) {
  const pickups = []
  for (let index = 1; index < obstacles.length; index += 1) {
    pickups.push(...createChannelPickups(
      obstacles[index - 1],
      obstacles[index],
      bounds,
      config,
      random,
      score,
      lives
    ))
  }
  return pickups
}

function advancePickups(pickups, distance, deltaSeconds, config) {
  for (let index = pickups.length - 1; index >= 0; index -= 1) {
    const pickup = pickups[index]
    const collectDuration = pickup.type === PICKUP_TYPE.COIN
      ? config.coinCollectDuration || 0.32
      : config.itemCollectDuration || 0.42
    // Collected power-ups fade at the point of contact. Coins still drift away.
    if (!pickup.collected || pickup.type === PICKUP_TYPE.COIN) pickup.x -= distance
    if (pickup.collected) pickup.collectElapsed += deltaSeconds
    if (pickup.x + pickup.radius < -24 || (pickup.collected && pickup.collectElapsed >= collectDuration)) {
      pickups.splice(index, 1)
    }
  }
}

function collectPickups(pickups, bird, canCollect) {
  const collected = []
  pickups.forEach((pickup) => {
    if (pickup.collected || (canCollect && !canCollect(pickup))) return
    const dx = pickup.x - bird.x
    const dy = pickup.y - bird.y
    const collisionRadius = pickup.radius + bird.radius
    if (dx * dx + dy * dy > collisionRadius * collisionRadius) return
    pickup.collected = true
    pickup.collectElapsed = 0
    collected.push(pickup)
  })
  return collected
}

function attractCoins(pickups, bird, deltaSeconds, config) {
  const range = config.magnetRange || 138
  const speed = config.magnetPullSpeed || 520
  let attracted = 0
  pickups.forEach((pickup) => {
    if (pickup.collected || pickup.type !== PICKUP_TYPE.COIN) return
    const dx = bird.x - pickup.x
    const dy = bird.y - pickup.y
    const distance = Math.sqrt(dx * dx + dy * dy)
    if (distance <= 0 || distance > range) return
    const step = Math.min(distance, speed * deltaSeconds)
    pickup.x += dx / distance * step
    pickup.y += dy / distance * step
    attracted += 1
  })
  return attracted
}

module.exports = {
  PICKUP_TYPE,
  advancePickups,
  attractCoins,
  collectPickups,
  createChannelPickups,
  createCoinRoute,
  createItemPickup,
  getItemUnlockScore,
  getCoinRouteChance,
  getItemChannelChance,
  seedChannelPickups,
  seedCoinRoutes
}
