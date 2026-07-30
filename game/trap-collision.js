'use strict'

const { getTrapGeometry } = require('./trap-motion')

function circleIntersectsRect(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width))
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height))
  const dx = circle.x - closestX
  const dy = circle.y - closestY
  return dx * dx + dy * dy <= circle.radius * circle.radius
}

function circleIntersectsCircle(first, second) {
  const dx = first.x - second.x
  const dy = first.y - second.y
  const radius = first.radius + second.radius
  return dx * dx + dy * dy <= radius * radius
}

function getTrapCollision(bird, traps, ignoredTrap) {
  for (const trap of traps || []) {
    if (!trap || trap === ignoredTrap || trap.disabled || trap.effectOnly || trap.state !== 'active') continue
    const geometry = getTrapGeometry(trap)
    if (!geometry) continue
    const hit = geometry.shape === 'circle'
      ? circleIntersectsCircle(bird, geometry)
      : geometry.height > 0 && circleIntersectsRect(bird, geometry)
    if (hit) return { type: 'trap', trap, obstacle: trap.obstacle || null, trapType: trap.type }
  }
  return null
}

module.exports = { circleIntersectsCircle, getTrapCollision }
