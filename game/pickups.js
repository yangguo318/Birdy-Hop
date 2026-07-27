'use strict'

const PICKUP_TYPE = Object.freeze({
  COIN: 'coin'
})

function getCoinRouteChance(score) {
  if (score < 5) return 0.3
  if (score < 10) return 0.4
  if (score < 20) return 0.5
  if (score < 30) return 0.55
  if (score < 40) return 0.6
  return 0.65
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value))
}

function createCoinRoute(previousObstacle, nextObstacle, bounds, config, random, score) {
  if (!previousObstacle || !nextObstacle) return []
  if (previousObstacle.styleVariant === 'flagged' || nextObstacle.styleVariant === 'flagged') return []

  const roll = random || Math.random
  if (roll() >= getCoinRouteChance(score || 0)) return []

  const minimumCount = config.coinRouteMinCount || 3
  const maximumCount = config.coinRouteMaxCount || 5
  const count = minimumCount + Math.floor(roll() * (maximumCount - minimumCount + 1))
  const radius = config.coinRadius || 9
  const edgePadding = config.coinRouteEdgePadding || 38
  const startX = previousObstacle.x + previousObstacle.width + edgePadding
  const endX = nextObstacle.x - edgePadding
  if (endX <= startX) return []

  const safeTop = bounds.top + radius + 12
  const safeBottom = bounds.bottom - radius - 12
  const startY = clamp(previousObstacle.gapY, safeTop, safeBottom)
  const endY = clamp(nextObstacle.gapY, safeTop, safeBottom)
  const shift = endY - startY
  const arcHeight = Math.min(16, Math.abs(shift) * 0.12)
  const shape = Math.abs(shift) < 24 ? 'straight' : shift < 0 ? 'rising' : 'falling'

  return Array.from({ length: count }, (_, index) => {
    const t = count === 1 ? 0.5 : index / (count - 1)
    const linearY = startY + shift * t
    const curve = shape === 'straight' ? 0 : Math.sign(shift) * arcHeight * Math.sin(Math.PI * t)
    return {
      type: PICKUP_TYPE.COIN,
      x: startX + (endX - startX) * t,
      y: clamp(linearY + curve, safeTop, safeBottom),
      radius,
      routeShape: shape,
      phase: index * 0.85 + (nextObstacle.decorationSeed || 0) * Math.PI,
      collected: false,
      collectElapsed: 0
    }
  })
}

function seedCoinRoutes(obstacles, bounds, config, random, score) {
  const pickups = []
  for (let index = 1; index < obstacles.length; index += 1) {
    pickups.push(...createCoinRoute(obstacles[index - 1], obstacles[index], bounds, config, random, score))
  }
  return pickups
}

function advancePickups(pickups, distance, deltaSeconds, config) {
  const collectDuration = config.coinCollectDuration || 0.32
  for (let index = pickups.length - 1; index >= 0; index -= 1) {
    const pickup = pickups[index]
    pickup.x -= distance
    if (pickup.collected) pickup.collectElapsed += deltaSeconds
    if (pickup.x + pickup.radius < -24 || (pickup.collected && pickup.collectElapsed >= collectDuration)) {
      pickups.splice(index, 1)
    }
  }
}

function collectPickups(pickups, bird) {
  const collected = []
  pickups.forEach((pickup) => {
    if (pickup.collected || pickup.type !== PICKUP_TYPE.COIN) return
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

module.exports = {
  PICKUP_TYPE,
  advancePickups,
  collectPickups,
  createCoinRoute,
  getCoinRouteChance,
  seedCoinRoutes
}
