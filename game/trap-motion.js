'use strict'

const { TRAP_DEFINITIONS } = require('./trap-config')

function setTrapState(trap, state) {
  trap.state = state
  trap.stateElapsed = 0
  trap.active = state === 'active'
}

function advanceTrapState(trap, deltaSeconds) {
  const definition = TRAP_DEFINITIONS[trap.type]
  if (!definition || trap.state === 'expired') return
  trap.stateElapsed += deltaSeconds
  if (trap.state === 'warning' && trap.stateElapsed >= definition.warningSeconds) {
    setTrapState(trap, 'active')
  } else if (trap.state === 'active' && Number.isFinite(definition.activeSeconds) && trap.stateElapsed >= definition.activeSeconds) {
    setTrapState(trap, 'cooldown')
  } else if (trap.state === 'cooldown' && trap.stateElapsed >= definition.cooldownSeconds) {
    setTrapState(trap, 'warning')
  }
  if (trap.type === 'windmill') {
    trap.angle += definition.angularSpeed * deltaSeconds
  }
  if (trap.type === 'pendulum-ball') {
    trap.angle += definition.angularSpeed * deltaSeconds
  }
}

function advanceTraps(traps, distance, deltaSeconds) {
  for (let index = traps.length - 1; index >= 0; index -= 1) {
    const trap = traps[index]
    trap.x -= distance
    if (trap.type === 'pendulum-ball') trap.anchorX = trap.x
    advanceTrapState(trap, deltaSeconds)
    if (trap.x < -80 || (trap.obstacle && trap.obstacle.x + trap.obstacle.width < -80)) {
      trap.state = 'expired'
      traps.splice(index, 1)
    }
  }
}

function getTrapGeometry(trap) {
  const definition = TRAP_DEFINITIONS[trap && trap.type]
  if (!trap || !definition) return null
  if (trap.type === 'windmill') {
    const offset = trap.gapHeight * 0.36 * (trap.side === 'top' ? -1 : 1)
    return { shape: 'circle', x: trap.x, y: trap.gapY + offset, radius: definition.radius }
  }
  if (trap.type === 'headwind-cloud') {
    return { shape: 'circle', x: trap.x, y: trap.gapY, radius: definition.radius }
  }
  if (trap.type === 'pendulum-ball') {
    const amplitude = definition.swingAmplitude
    const ropeLength = definition.ropeLength
    const direction = trap.side === 'top' ? 1 : -1
    const swingX = Math.sin(trap.angle || 0) * amplitude
    const ballY = trap.anchorY + direction * Math.sqrt(ropeLength ** 2 - swingX ** 2)
    return {
      shape: 'circle',
      x: trap.anchorX + swingX,
      y: ballY,
      radius: definition.radius,
      anchorX: trap.anchorX,
      anchorY: trap.anchorY
    }
  }
  if (trap.type === 'falling-boulder') {
    const progress = trap.state === 'active'
      ? Math.min(1, trap.stateElapsed / definition.fallSeconds)
      : trap.state === 'cooldown' ? 1 : 0
    return {
      shape: 'circle',
      x: trap.x,
      y: trap.startY + (trap.impactY - trap.startY) * progress,
      radius: definition.radius,
      startY: trap.startY,
      impactY: trap.impactY,
      progress
    }
  }
  if (trap.type === 'electric-gate') {
    const gapTop = trap.gapY - trap.gapHeight / 2
    const gapBottom = trap.gapY + trap.gapHeight / 2
    return {
      shape: 'rect',
      x: trap.x - definition.width / 2,
      y: gapTop + definition.capInset,
      width: definition.width,
      height: gapBottom - gapTop - definition.capInset * 2
    }
  }
  const gapTop = trap.gapY - trap.gapHeight / 2
  const gapBottom = trap.gapY + trap.gapHeight / 2
  const extendProgress = trap.state === 'active'
    ? Math.min(1, trap.stateElapsed / 0.11)
    : trap.state === 'cooldown'
      ? Math.max(0, 1 - trap.stateElapsed / 0.18)
      : 0
  const extension = definition.extension * extendProgress
  if (trap.side === 'top') {
    return { shape: 'rect', x: trap.x - definition.width / 2, y: gapTop, width: definition.width, height: extension }
  }
  return { shape: 'rect', x: trap.x - definition.width / 2, y: gapBottom - extension, width: definition.width, height: extension }
}

function getHeadwindGravityMultiplier(bird, traps) {
  let multiplier = 1
  for (const trap of traps || []) {
    if (!trap || trap.type !== 'headwind-cloud' || trap.disabled || trap.state !== 'active') continue
    const geometry = getTrapGeometry(trap)
    if (!geometry) continue
    const dx = bird.x - geometry.x
    const dy = bird.y - geometry.y
    if (dx * dx + dy * dy <= (bird.radius + geometry.radius) ** 2) {
      multiplier = Math.max(multiplier, TRAP_DEFINITIONS[trap.type].gravityMultiplier || 1)
    }
  }
  return multiplier
}

module.exports = { advanceTraps, getHeadwindGravityMultiplier, getTrapGeometry, setTrapState }
