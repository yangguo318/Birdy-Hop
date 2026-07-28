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
}

function advanceTraps(traps, distance, deltaSeconds) {
  for (let index = traps.length - 1; index >= 0; index -= 1) {
    const trap = traps[index]
    trap.x -= distance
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
    const offset = trap.gapHeight * 0.28 * (trap.side === 'top' ? -1 : 1)
    return { shape: 'circle', x: trap.x, y: trap.gapY + offset, radius: definition.radius }
  }
  if (trap.type === 'electric-gate') {
    const gapTop = trap.gapY - trap.gapHeight / 2
    const gapBottom = trap.gapY + trap.gapHeight / 2
    const gateHeight = definition.gateHeight
    const beamY = trap.side === 'top' ? gapTop + 18 : gapBottom - gateHeight - 18
    return {
      shape: 'rect',
      x: trap.x - definition.width / 2,
      y: beamY,
      width: definition.width,
      height: gateHeight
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

module.exports = { advanceTraps, getTrapGeometry, setTrapState }
