'use strict'

function circleIntersectsRect(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width))
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height))
  const dx = circle.x - closestX
  const dy = circle.y - closestY
  return dx * dx + dy * dy <= circle.radius * circle.radius
}

function hasCollision(bird, obstacles, bounds) {
  if (bird.y - bird.radius <= bounds.top || bird.y + bird.radius >= bounds.bottom) {
    return true
  }

  return obstacles.some((obstacle) => {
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
    return circleIntersectsRect(bird, topRect) || circleIntersectsRect(bird, bottomRect)
  })
}

module.exports = { circleIntersectsRect, hasCollision }
