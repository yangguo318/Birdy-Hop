'use strict'

const { tryMonster, advanceMonsters } = require('./monsters')
const { worlds, moveHazards } = require('./worlds')
const { circleIntersectsCircle } = require('./trap-collision')
const { PICKUP_TYPE, createItemPickup } = require('./pickups')

// Distances between gate centres, in logical pixels. Tighten only new
// formations, keeping the two entry gates wide and the late corridor clear.
const routes = {
  space: { entry:256, late:234, minShift:32, restEvery:4 },
  ocean: { entry:248, late:230, minShift:36, restEvery:6 },
  lava:  { entry:244, late:226, minShift:48, restEvery:6 },
  ice:   { entry:240, late:224, minShift:56, restEvery:6 }
}
// Introduce the next route's turns before adding the ocean current.
const lateSpaceTurns = { minShift:routes.ocean.minShift, restEvery:5 }

const SPACE = Object.freeze({
  threshold: 150, transition: 0.8, spacing: routes.space.entry, maxShift: 82, minHeight: 164
})

function gateSpacing(level, progress) {
  const {entry,late}=routes[level]
  const t=Math.max(0,Math.min(1,progress/120))
  return Math.round(entry+(late-entry)*t)
}

function safeCorridor(gate, bounds, radius) {
  const { centerY, height } = gate.corridor
  if (height < Math.max(SPACE.minHeight, 2 * radius + 132) ||
      centerY - height / 2 < bounds.top || centerY + height / 2 > bounds.bottom) return false
  // Test the entire horizontal strip swept by a bird, including both edges.
  return gate.meteors.every(rock => Math.abs(rock.y - centerY) - rock.radius >= height / 2 - 0.001)
}

function createGate(previous, x, score, bounds, birdRadius, random, level = 'space', relief = false) {
  const index = previous ? previous.index + 1 : 1
  const progress = score - SPACE.threshold
  const advanced = level !== 'space'
  const finish = level !== 'ice' && progress >= 145
  // Show the denser formation before narrowing its opening.
  const tier = progress < 10 || index <= 2 ? 0 : progress < 30 ? 1 : 2
  const opening = progress < 20 || index <= 2 ? 0 : progress < 45 ? 1 : 2
  const rest = finish || relief
  const heights = advanced ? [190, 172, SPACE.minHeight] : [204, 180, SPACE.minHeight]
  const height = Math.max(heights[opening], rest ? 188 : 0, 2 * birdRadius + 132)
  const middle = (bounds.top + bounds.bottom) / 2
  const last = previous ? previous.corridor.centerY : middle
  const margin = Math.min((bounds.bottom - bounds.top) / 2, height / 2 + 110)
  const turns = level === 'space' && progress >= 60 ? lateSpaceTurns : routes[level]
  const recovery = rest || index % turns.restEvery === 0 || index === 1
  const lateLimit = progress < 60 ? 72 : progress < 90 ? 78 : SPACE.maxShift
  const shiftLimit = [40, 62, lateLimit][tier]
  let shift = recovery ? 0 : Math.round((2 * random() - 1) * shiftLimit)
  if (!recovery && tier > 0) {
    // Avoid a flat late game, but respect the same maximum vertical step.
    shift = (shift < 0 ? -1 : 1) * Math.min(shiftLimit, turns.minShift + Math.floor(Math.abs(shift)*0.72))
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
    index, rest, recovery, scoreX: x, scored: false, corridor: { centerY, height }, meteors, direction,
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
  advanceMonsters(engine, distance)
  const level = engine.level || 'space'
  const gates = engine.meteorGates
  for (const gate of gates) {
    gate.scoreX -= distance
    for (const rock of gate.meteors) rock.x -= distance
    moveHazards(gate, level, engine.elapsedSeconds)
  }
  const blocked = engine.shieldedRock
  if (blocked && !circleIntersectsCircle(engine.bird, blocked)) engine.shieldedRock = null
  if (engine.reviveMeteorGate && clearedGate(engine.reviveMeteorGate, engine.bird.x - engine.bird.radius)) {
    engine.reviveMeteorGate = null
  }
  while (gates.length && clearedGate(gates[0], -12)) gates.shift()
  let previous = gates[gates.length - 1]
  const progress = engine.score - worlds[level].mark
  const spacing = gateSpacing(level, progress)
  // Keep the next approach offscreen without buffering a full extra gate.
  while (!previous || previous.scoreX < engine.width + spacing / 2) {
    const x = previous ? previous.scoreX + spacing : Math.max(325, engine.width * 0.93)
    const gate = createGate(previous, x, progress + SPACE.threshold, engine.bounds, engine.config.birdRadius, engine.random, level, engine.elapsedSeconds < engine.reliefUntil)
    moveHazards(gate, level, engine.elapsedSeconds)
    gates.push(gate)
    engine.pickups.push(...gateRewards(gate, engine.lives, engine.bounds, engine.config, engine.random))
    tryMonster(engine, previous, gate)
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

module.exports = { SPACE, gateSpacing, safeCorridor, createGate, advanceGates, meteorCollision }
