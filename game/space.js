'use strict'

const { worlds, moveHazards } = require('./worlds')
const { circleIntersectsCircle } = require('./trap-collision')
const { PICKUP_TYPE, createItemPickup } = require('./pickups')

const SPACE = Object.freeze({
  threshold: 150, transition: 0.8, spacing: 270, maxShift: 82, minHeight: 164,
  initialSpeed: 178, maximumSpeed: 205
})

function spaceSpeed(score) {
  const steps = Math.max(0, Math.floor((score - SPACE.threshold) / 12))
  return Math.min(SPACE.maximumSpeed, SPACE.initialSpeed + 3 * steps)
}

function safeCorridor(gate, bounds, radius) {
  const { centerY, height } = gate.corridor
  if (height < Math.max(SPACE.minHeight, 2 * radius + 132) ||
      centerY - height / 2 < bounds.top || centerY + height / 2 > bounds.bottom) return false
  // Test the entire horizontal strip swept by a bird, including both edges.
  return gate.meteors.every(rock => Math.abs(rock.y - centerY) - rock.radius >= height / 2 - 0.001)
}

function createGate(previous, x, score, bounds, birdRadius, random, level = 'space') {
  const index = previous ? previous.index + 1 : 1
  const tier = score < 175 || index <= 2 ? 0 : score < 220 ? 1 : 2
  const advanced = level !== 'space'
  const height = Math.max((advanced ? [190, 172, SPACE.minHeight] : [204, 180, SPACE.minHeight])[tier], 2 * birdRadius + 132)
  const middle = (bounds.top + bounds.bottom) / 2
  const last = previous ? previous.corridor.centerY : middle
  const margin = Math.min((bounds.bottom - bounds.top) / 2, height / 2 + 110)
  const recovery = index % (advanced ? 6 : 4) === 0 || index === 1
  let shift = recovery ? 0 : Math.round((2 * random() - 1) * [40, 62, SPACE.maxShift][tier])
  if (advanced && !recovery && tier > 0) {
    // Avoid a flat late game, but respect the same maximum vertical step.
    const minShift = level === 'ice' ? 48 : level === 'lava' ? 38 : 24
    shift = (shift < 0 ? -1 : 1) * Math.min(SPACE.maxShift, minShift + Math.floor(Math.abs(shift)*0.72))
  }
  if (previous && previous.streak >= 2 && Math.sign(shift) === previous.direction) shift *= -1
  const centerY = Math.max(bounds.top + margin, Math.min(bounds.bottom - margin, last + shift))
  const direction = Math.sign(centerY - last)
  const meteors = []
  const extraSide = random() < 0.5 ? -1 : 1
  for (const side of [-1, 1]) {
    const radius = 22 + Math.floor(random() * 17)
    const y = centerY + side * (height / 2 + radius)
    const offset = Math.round((random() - 0.5) * 30)
    meteors.push({ x: x + offset, y, radius, variant: (index + side + 3) % 3 })
    if (tier === 2 || (tier === 1 && side === extraSide)) {
      meteors.push({ x: x + (offset < 0 ? 52 : -52), y: y + side * 48, radius: 22, variant: 2 })
    }
  }
  const gate = {
    index, scoreX: x, scored: false, corridor: { centerY, height }, meteors, direction,
    streak: direction && previous && previous.direction === direction ? previous.streak + 1 : 1
  }
  if (!safeCorridor(gate, bounds, birdRadius)) throw new Error('Invalid meteor corridor')
  return gate
}

function gateRewards(gate, lives, bounds, config, random) {
  const { centerY, height } = gate.corridor
  const roll = random()
  if (roll < 0.2) {
    const choices = ['magnet', 'shield-bubble', 'light-feather', 'hourglass']
    if (lives < config.initialLives && height >= 180) {
      choices.push(PICKUP_TYPE.GOLDEN_EGG)
      if (lives === 1) choices.push(PICKUP_TYPE.GOLDEN_EGG)
    }
    const type = choices[Math.floor(random() * choices.length)]
    const anchor = { x: gate.scoreX, width: 0, gapY: centerY, gapHeight: height }
    return [createItemPickup(type, anchor, anchor, bounds, config)]
  }
  if (roll >= 0.8) return []
  return [-1, 0, 1].map(i => ({
    type: PICKUP_TYPE.COIN, x: gate.scoreX + i * 39, y: centerY - (i === 0 ? 9 : 0),
    radius: config.coinRadius, phase: i * 0.8, collected: false, collectElapsed: 0
  }))
}

function clearedGate(gate, x) {
  return gate.meteors.every(rock => rock.x + rock.radius < x)
}

function advanceGates(engine, distance) {
  const gates = engine.meteorGates
  for (const gate of gates) {
    gate.scoreX -= distance
    for (const rock of gate.meteors) rock.x -= distance
    moveHazards(gate, engine.level || 'space', engine.elapsedSeconds)
  }
  const blocked = engine.shieldedRock
  if (blocked && !circleIntersectsCircle(engine.bird, blocked)) engine.shieldedRock = null
  if (engine.reviveMeteorGate && clearedGate(engine.reviveMeteorGate, engine.bird.x - engine.bird.radius)) {
    engine.reviveMeteorGate = null
  }
  while (gates.length && clearedGate(gates[0], -12)) gates.shift()
  let previous = gates[gates.length - 1]
  while (!previous || previous.scoreX < engine.width + SPACE.spacing) {
    const spacing = { ocean:258, lava:248, ice:242 }[engine.level] || SPACE.spacing
    const x = previous ? previous.scoreX + spacing : Math.max(325, engine.width * 0.93)
    const localScore = engine.score - (worlds[engine.level] || worlds.space).mark + SPACE.threshold
    const gate = createGate(previous, x, localScore, engine.bounds, engine.config.birdRadius, engine.random, engine.level)
    moveHazards(gate, engine.level || 'space', engine.elapsedSeconds)
    gates.push(gate)
    engine.pickups.push(...gateRewards(gate, engine.lives, engine.bounds, engine.config, engine.random))
    previous = gate
  }
}

function meteorCollision(bird, gates, ignored, shieldedRock) {
  for (const gate of gates) {
    if (gate === ignored) continue
    for (const meteor of gate.meteors) {
      if (meteor !== shieldedRock && circleIntersectsCircle(bird, meteor)) return { type: 'meteor', gate, meteor }
    }
  }
  return null
}

module.exports = { SPACE, spaceSpeed, safeCorridor, createGate, advanceGates, meteorCollision }
