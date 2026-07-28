'use strict'

const { getTrapCollision } = require('./trap-collision')

function circleIntersectsRect(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width))
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height))
  const dx = circle.x - closestX
  const dy = circle.y - closestY
  return dx * dx + dy * dy <= circle.radius * circle.radius
}

function getFlagGeometry(obstacle) {
  if (!obstacle || obstacle.styleVariant !== 'flagged') return null
  const gapTop = obstacle.gapY - obstacle.gapHeight / 2
  const gapBottom = obstacle.gapY + obstacle.gapHeight / 2
  const section = obstacle.flagSection || 'top'
  const anchorY = section === 'top' ? gapTop + 24 : gapBottom - 24
  const poleX = obstacle.x - 7
  return {
    section,
    pole: { x: poleX - 2, y: anchorY - 16, width: 4, height: 32 },
    points: [
      { x: poleX, y: anchorY - 10 },
      { x: poleX - 30, y: anchorY },
      { x: poleX, y: anchorY + 10 }
    ]
  }
}

function distanceToSegmentSquared(point, start, end) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return (point.x - start.x) ** 2 + (point.y - start.y) ** 2
  const ratio = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared))
  const closestX = start.x + ratio * dx
  const closestY = start.y + ratio * dy
  return (point.x - closestX) ** 2 + (point.y - closestY) ** 2
}

function pointInTriangle(point, points) {
  const [a, b, c] = points
  const sign = (first, second, third) => (first.x - third.x) * (second.y - third.y) - (second.x - third.x) * (first.y - third.y)
  const d1 = sign(point, a, b)
  const d2 = sign(point, b, c)
  const d3 = sign(point, c, a)
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0
  return !(hasNegative && hasPositive)
}

function circleIntersectsTriangle(circle, points) {
  if (pointInTriangle(circle, points)) return true
  const radiusSquared = circle.radius * circle.radius
  return points.some((point, index) => distanceToSegmentSquared(circle, point, points[(index + 1) % points.length]) <= radiusSquared)
}

function getCollision(bird, obstacles, bounds, ignoredObstacle, traps, ignoredTrap) {
  if (bird.y - bird.radius <= bounds.top || bird.y + bird.radius >= bounds.bottom) {
    return { type: 'bounds' }
  }

  const trapCollision = getTrapCollision(bird, traps, ignoredTrap)
  if (trapCollision) return trapCollision

  for (const obstacle of obstacles) {
    if (obstacle === ignoredObstacle) continue
    const flag = getFlagGeometry(obstacle)
    if (flag && (circleIntersectsRect(bird, flag.pole) || circleIntersectsTriangle(bird, flag.points))) {
      return { type: 'flag', obstacle, section: flag.section }
    }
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

function hasCollision(bird, obstacles, bounds, ignoredObstacle, traps, ignoredTrap) {
  return Boolean(getCollision(bird, obstacles, bounds, ignoredObstacle, traps, ignoredTrap))
}

module.exports = { circleIntersectsRect, circleIntersectsTriangle, getCollision, getFlagGeometry, hasCollision }
