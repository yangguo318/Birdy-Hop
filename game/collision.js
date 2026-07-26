'use strict'

function circleIntersectsRect(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width))
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height))
  const dx = circle.x - closestX
  const dy = circle.y - closestY
  return dx * dx + dy * dy <= circle.radius * circle.radius
}

function getCollision(bird, obstacles, bounds) {
  if (bird.y - bird.radius <= bounds.top || bird.y + bird.radius >= bounds.bottom) {
    return { type: 'bounds' }
  }

  for (const obstacle of obstacles) {
    const topRect = {
      x: obstacle.x,
      y: bounds.top,
      width: obstacle.width,
      height: Math.max(0, obstacle.gapY - obstacle.gapHeight / 2 - bounds.top)
    }
    const bottomY = obstacle.gapY + obstacle.gapHeight / 2
    const bottomRect = {
      x: obstacle.x,
      y: bottomY,
      width: obstacle.width,
      height: Math.max(0, bounds.bottom - bottomY)
    }
    if (circleIntersectsRect(bird, topRect)) return { type: 'obstacle', obstacle, section: 'top' }
    if (circleIntersectsRect(bird, bottomRect)) return { type: 'obstacle', obstacle, section: 'bottom' }
  }

  return null
}

function hasCollision(bird, obstacles, bounds) {
  return Boolean(getCollision(bird, obstacles, bounds))
}

module.exports = { circleIntersectsRect, getCollision, hasCollision }
