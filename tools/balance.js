'use strict'

const fs = require('node:fs')
const assert = require('node:assert/strict')
const GameEngine = require('../game/engine')
const { GAME_STATE } = require('../game/config')
const { ITEM_DEFINITIONS } = require('../game/items')
const { TRAP_DEFINITIONS } = require('../game/trap-config')
const { getGravityMultiplier } = require('../game/item-effects')

function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Only control input is tap(). Track the next opening, with a reaction delay
// and a small, reproducible aiming error independent of the world RNG.
function pilot(engine, error) {
  const { bird, obstacles, meteorGates, activeEffects, config } = engine
  const target = obstacles.find(p => p.x + p.width > bird.x - bird.radius) ||
    meteorGates.find(g => g.scoreX > bird.x - 44)
  if (!target) return
  const center = target.corridor ? target.corridor.centerY : target.gapY
  const gravity = config.gravity * getGravityMultiplier(activeEffects, config)
  const rise = engine.getFlapVelocity() ** 2 / (2 * gravity)
  if (bird.velocityY >= 0 && bird.y + bird.velocityY * 0.04 > center + rise * 0.48 + error) engine.tap()
}

const countByType = defs => Object.fromEntries(Object.keys(defs).map(k => [k, 0]))
const increment = (table, name) => { table[name] = (table[name] || 0) + 1 }

function runSeries(seed = 20261219, count = 50) {
  const hits = {}, deaths = {}, items = countByType(ITEM_DEFINITIONS)
  const traps = countByType(TRAP_DEFINITIONS)
  const collected = countByType(ITEM_DEFINITIONS)
  const peak = { obstacles: 0, meteorGates: 0, traps: 0, pickups: 0 }
  let cause, revives = 0, cloudGates = 0, spaceGates = 0, coinsSeen = 0, flags = 0
  const engine = new GameEngine({
    random: seeded(seed),
    onDamage: event => {
      increment(hits, event.cause)
      if (event.lives === 0) {
        increment(deaths, event.cause)
        cause = event.cause
      }
    },
    onPowerUp: event => {
      if (event.type in collected) increment(collected, event.type)
    },
    onRevive: () => { revives++ }
  })
  const runs = []
  for (let round = 0; round < count; round++) {
    const worldSeed = seed + round
    engine.random = seeded(worldSeed)
    const controls = seeded(worldSeed ^ 0xb1d57)
    const seen = new WeakSet()
    const visible = entity => {
      if (seen.has(entity) || (entity.scoreX ?? entity.x) > engine.width) return false
      seen.add(entity)
      return true
    }
    const balance = engine.totalCoins
    engine.setViewport(390, 0, 844)
    engine.start()
    cause = null
    let ticks = 0
    while (engine.state !== GAME_STATE.GAME_OVER && ticks < 60 * 3600) {
      if (engine.state === GAME_STATE.PLAYING && ticks % 5 === 0 && controls() > 0.06) pilot(engine, (controls() - 0.5) * 28)
      engine.update(1 / 60)
      ticks++
      for (const p of engine.obstacles) {
        if (!visible(p)) continue
        cloudGates++
        if (p.styleVariant === 'flagged') flags++
      }
      for (const g of engine.meteorGates) if (visible(g)) spaceGates++
      for (const trap of engine.traps) if (visible(trap)) increment(traps, trap.type)
      for (const p of engine.pickups) {
        if (!visible(p)) continue
        if (p.type === 'coin') coinsSeen++
        else increment(items, p.type)
      }
      for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], engine[key].length)
    }
    assert.equal(engine.state, GAME_STATE.GAME_OVER, 'simulation timeout for seed ' + worldSeed)
    assert.equal(engine.totalCoins - balance, engine.runCoins)
    runs.push({ seed: worldSeed, score: engine.score, coins: engine.runCoins, seconds: +(ticks / 60).toFixed(2), level: engine.level, cause })
  }
  const scores = runs.map(run => run.score).sort((a,b) => a-b)
  const mean = key => runs.reduce((sum, run) => sum + run[key], 0) / count
  return {
    seed, count, cloudGates, spaceGates, coinsSeen, flags, hits, deaths, revives,
    meanScore: mean('score'), medianScore: (scores[Math.floor(count/2)] + scores[Math.floor((count-1)/2)]) / 2,
    maxScore: scores[count - 1], meanCoins: mean('coins'), totalCoins: engine.totalCoins,
    spaceRuns: runs.filter(r => r.level === 'space').length, items, collected, traps, peak, runs
  }
}

if (require.main === module) {
  const report = runSeries()
  fs.mkdirSync('output/review', { recursive: true })
  fs.writeFileSync('output/review/balance.json', JSON.stringify(report, null, 2) + '\n')
  const {runs, ...summary} = report
  console.log(summary)
}
module.exports = { runSeries, seeded }
