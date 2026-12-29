'use strict'

const fs = require('node:fs')
const assert = require('node:assert/strict')
const GameEngine = require('../game/engine')
const { stages } = require('../game/worlds')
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
function pilot(engine, error, dodge = true) {
  const { bird, obstacles, meteorGates, activeEffects, config } = engine
  const target = obstacles.find(p => p.x + p.width > bird.x - bird.radius) ||
    meteorGates.find(g => g.scoreX > bird.x - 44)
  if (!target) return
  let center = target.corridor ? target.corridor.centerY : target.gapY
  // React to the visible arrow from half a gate away. Leave a little more
  // space when descending, since a tap can only correct in one direction.
  if (dodge) {
    const enemy = engine.monsters.find(m => !m.spent && m.x <= engine.width &&
      m.x - bird.x <= 135 && m.x - bird.x >= -18)
    if (enemy) center = enemy.dodgeY + (enemy.side < 0 ? 23 : -13)
  }
  const gravity = config.gravity * getGravityMultiplier(activeEffects, config)
  const rise = engine.getFlapVelocity() ** 2 / (2 * gravity)
  if (bird.velocityY >= 0 && bird.y + bird.velocityY * 0.04 > center + rise * 0.48 + error) engine.tap()
}

const countByType = defs => Object.fromEntries(Object.keys(defs).map(k => [k, 0]))
const increment = (table, name) => { table[name] = (table[name] || 0) + 1 }

function summarizeOpening(samples) {
  if (!samples.length) return { runs: 0 }
  function median(key) {
    const values = samples.map(s => s[key]).sort((a, b) => a - b)
    const mid = Math.floor(values.length / 2)
    return (values[mid] + values[Math.floor((values.length - 1) / 2)]) / 2
  }
  return { runs: samples.length, medianScore: median('score'), medianSeconds: +(median('tick') / 60).toFixed(2) }
}

const PROFILES = {
  novice: { interval: 7, miss: 0.12, jitter: 44 },
  regular: { interval: 5, miss: 0.06, jitter: 28 },
  expert: { interval: 4, miss: 0.04, jitter: 18 }
}

function runSeries(seed = 20261219, count = 50, profile = 'regular', limit = 1200) {
  const { interval, miss, jitter } = PROFILES[profile]
  const reached = { cloud: 0, space: 0, ocean: 0, lava: 0, ice: 0 }
  const hits = {}, deaths = {}, items = countByType(ITEM_DEFINITIONS)
  const traps = countByType(TRAP_DEFINITIONS)
  const encounters = Object.fromEntries(Object.keys(reached).map(level=>[level,{seen:0,hits:0,deaths:0}]))
  const firstTraps = [], firstMonsters = []
  const collected = countByType(ITEM_DEFINITIONS)
  const peak = { obstacles: 0, meteorGates: 0, traps: 0, pickups: 0, monsters:0 }
  let cause, revives = 0, cloudGates = 0, spaceGates = 0, coinsSeen = 0, flags = 0
  const engine = new GameEngine({
    random: seeded(seed),
    onDamage: event => {
      increment(hits, event.cause)
      if (event.cause==='monster') {
        encounters[event.level].hits++
        if (!event.lives) encounters[event.level].deaths++
      }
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
    const visited = new Set([engine.level])
    let ticks = 0
    let sawTrap = false, sawMonster = false
    while (engine.state !== GAME_STATE.GAME_OVER && ticks < 60 * limit) {
      if (engine.state === GAME_STATE.PLAYING && ticks % interval === 0 && controls() > miss) pilot(engine, (controls() - 0.5) * jitter)
      engine.update(1 / 60)
      visited.add(engine.level)
      ticks++
      for (const p of engine.obstacles) {
        if (!visible(p)) continue
        cloudGates++
        if (p.styleVariant === 'flagged') flags++
      }
      for (const g of engine.meteorGates) if (visible(g)) spaceGates++
      for (const enemy of engine.monsters) if (visible(enemy)) {
        encounters[enemy.level].seen++
        if (!sawMonster && enemy.level === 'cloud') firstMonsters.push({score: engine.score, tick: ticks})
        sawMonster = true
      }
      for (const trap of engine.traps) if (visible(trap)) {
        increment(traps, trap.type)
        if (!sawTrap) firstTraps.push({score: engine.score, tick: ticks})
        sawTrap = true
      }
      for (const p of engine.pickups) {
        if (!visible(p)) continue
        if (p.type === 'coin') coinsSeen++
        else increment(items, p.type)
      }
      for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], engine[key].length)
    }
    for (const level of visited) reached[level]++
    if (engine.state !== GAME_STATE.GAME_OVER) engine.settleRunCoins()
    assert.equal(engine.totalCoins - balance, engine.runCoins)
    runs.push({ seed: worldSeed, score: engine.score, coins: engine.runCoins, seconds: +(ticks / 60).toFixed(2), level: engine.level, cause })
  }
  const scores = runs.map(run => run.score).sort((a,b) => a-b)
  const mean = key => runs.reduce((sum, run) => sum + run[key], 0) / count
  return {
    seed, count, profile, limit, reached, timedOut: runs.filter(r => !r.cause).length,
    opening: { trap: summarizeOpening(firstTraps), monster: summarizeOpening(firstMonsters) },
    cloudGates, spaceGates, coinsSeen, flags, hits, deaths, revives,
    meanScore: mean('score'), medianScore: (scores[Math.floor(count/2)] + scores[Math.floor((count-1)/2)]) / 2,
    maxScore: scores[count - 1], meanCoins: mean('coins'), totalCoins: engine.totalCoins,
    spaceRuns: reached.space, items, collected, traps, encounters, peak, runs
  }
}

// Compare each checkpoint with the same lives, no inherited power-ups and
// identical control errors. Ice has no exit, so use 150 earned points there too.
function benchmarkRoutes(seed = 20261219, count = 200, profile = 'regular', dodge = true) {
  const { interval, miss, jitter } = PROFILES[profile]
  const results = stages.map(({ id, mark }) => {
    let passed = 0, seen = 0, hits = 0, score = 0
    const visible = new WeakSet()
    const deaths = {}
    const engine = new GameEngine({
      routeMark: mark,
      random: seeded(seed),
      onDamage: ({ lives, cause }) => {
        if (cause === 'monster') hits++
        if (!lives) increment(deaths, cause)
      }
    })
    for (let round = 0; round < count; round++) {
      const controls = seeded((seed + round) ^ 0xb1d57)
      engine.random = seeded(seed + round)
      engine.setViewport(390, 0, 844)
      assert.ok(engine.startRoute(id))
      for (let tick = 0; engine.state !== GAME_STATE.GAME_OVER && engine.runScore < 150; tick++) {
        assert.ok(tick < 60 * 600, id + ' benchmark timeout')
        if (engine.state === GAME_STATE.PLAYING && tick % interval === 0 && controls() > miss) {
          pilot(engine, (controls() - 0.5) * jitter, dodge)
        }
        engine.update(1 / 60)
        for (const m of engine.monsters) {
          if (m.x <= engine.width && !visible.has(m)) {
            visible.add(m)
            seen++
          }
        }
      }
      score += engine.runScore
      if (engine.runScore >= 150) passed++
    }
    return { id, passed, percentage: +(100 * passed / count).toFixed(1),
      meanScore: +(score / count).toFixed(2), seen, hits, deaths }
  })
  return { seed, count, profile, dodge, results }
}

function simulate() {
  const groups = [runSeries(20261219, 150, 'novice'), runSeries(20261219, 200), runSeries(20261219, 150, 'expert')]
  const summary = groups.map(g => ({
    profile: g.profile, runs: g.count, median: g.medianScore,
    meanCoins: +g.meanCoins.toFixed(2), pillars: g.deaths.obstacle || 0,
    ...g.reached, timedOut: g.timedOut
  }))
  console.table(summary)
  return { profiles: PROFILES, summary, groups }
}

if (require.main === module && process.argv.includes('--routes')) {
  const reports = [benchmarkRoutes(), benchmarkRoutes(20271219), benchmarkRoutes(20261219, 200, 'regular', false)]
  for (const report of reports) {
    console.log(report.seed, report.profile, report.count, report.dodge ? 'dodge' : 'follow openings only')
    console.table(report.results.map(({ deaths, ...stats }) => stats))
  }
  fs.mkdirSync('output/review', { recursive: true })
  fs.writeFileSync('output/review/balance-routes.json', JSON.stringify(reports, null, 2) + '\n')
  // Compare equal starts, pooling both seed batches to reduce sampling noise.
  const dodging = reports.filter(report => report.dodge)
  const progression = stages.map(({ id }, i) => ({
    id,
    passed: dodging.reduce((sum, report) => sum + report.results[i].passed, 0),
    meanScore: dodging.reduce((sum, report) => sum + report.results[i].meanScore, 0) / dodging.length
  }))
  for (let i = 1; i < progression.length; i++) {
    const prev = progression[i - 1], next = progression[i]
    assert.ok(next.passed < prev.passed && next.meanScore < prev.meanScore,
      next.id + ' should be harder than ' + prev.id + ' across both seed batches')
  }
} else if (require.main === module) {
  const report = simulate()
  fs.mkdirSync('output/review', { recursive: true })
  fs.writeFileSync('output/review/balance-50.json', JSON.stringify(runSeries(), null, 2) + '\n')
  fs.writeFileSync('output/review/balance-500.json', JSON.stringify(report, null, 2) + '\n')
}
module.exports = { runSeries, seeded, simulate, pilot, benchmarkRoutes }
