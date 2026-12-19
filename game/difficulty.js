'use strict'

// Keep the training curve, then raise scroll speed across biome boundaries.
// A monster interval of zero disables spawns. Clearance is for the bird centre.
const lateGeometry = { gapHeight: 160, maxGapShift: 155, largeShiftChance: 0.42, flagChance: 0.15 }
const DIFFICULTY_STAGES = Object.freeze([
  Object.freeze({ score: 0, speed: 150, gapHeight: 180, maxGapShift: 70, largeShiftChance: 0, flagChance: 0 }),
  Object.freeze({ score: 5, speed: 155, gapHeight: 178, maxGapShift: 85, largeShiftChance: 0.05, flagChance: 0 }),
  Object.freeze({ score: 10, speed: 165, gapHeight: 174, maxGapShift: 100, largeShiftChance: 0.12, flagChance: 0 }),
  Object.freeze({ score: 20, speed: 175, gapHeight: 170, maxGapShift: 115, largeShiftChance: 0.2, flagChance: 0.05 }),
  Object.freeze({ score: 30, speed: 185, gapHeight: 166, maxGapShift: 130, largeShiftChance: 0.28, flagChance: 0.08, interval: 9, clearance: 64 }),
  Object.freeze({ score: 40, speed: 195, gapHeight: 162, maxGapShift: 145, largeShiftChance: 0.36, flagChance: 0.12, interval: 9, clearance: 64 }),
  ...[
    { score: 50,  speed: 200, interval: 8, clearance: 61 },
    { score: 90,  speed: 205, interval: 6, clearance: 58 },
    { score: 150, speed: 212, interval: 5, clearance: 55 },
    { score: 300, speed: 220, interval: 4, clearance: 54 },
    { score: 450, speed: 228, interval: 3, clearance: 52 },
    { score: 600, speed: 235, interval: 3, clearance: 47 },
    { score: 750, speed: 246, interval: 2, clearance: 42 },
    { score: 900, speed: 260, interval: 2, clearance: 38 }
  ].map(stage => Object.freeze({ ...lateGeometry, ...stage }))
])
const lastStage = DIFFICULTY_STAGES[DIFFICULTY_STAGES.length - 1]

function getDifficulty(score, config) {
  const settings = config || {}
  const safeScore = Math.max(0, Number(score) || 0)
  let index = 0
  while (index + 1 < DIFFICULTY_STAGES.length && DIFFICULTY_STAGES[index + 1].score <= safeScore) index++
  const stage = DIFFICULTY_STAGES[index]
  const next = DIFFICULTY_STAGES[index + 1]
  let speed = stage.speed
  if (stage.score >= 50 && next) {
    speed += (next.speed - stage.speed) * (safeScore - stage.score) / (next.score - stage.score)
  }
  const baseSpeed = settings.obstacleSpeed || 150
  const maximumSpeed = settings.maximumObstacleSpeed || lastStage.speed
  const baseGapHeight = settings.gapHeight || DIFFICULTY_STAGES[0].gapHeight
  const minimumGapHeight = settings.minimumGapHeight || lastStage.gapHeight
  const baseSpacing = settings.obstacleSpacing || 250

  return {
    stageScore: stage.score,
    monsterInterval: stage.interval || 0,
    monsterClearance: stage.clearance || 0,
    speed: Math.min(maximumSpeed, baseSpeed + speed - DIFFICULTY_STAGES[0].speed),
    gapHeight: Math.max(minimumGapHeight, baseGapHeight - (DIFFICULTY_STAGES[0].gapHeight - stage.gapHeight)),
    obstacleSpacing: baseSpacing,
    maxGapShift: stage.maxGapShift,
    largeShiftChance: stage.largeShiftChance,
    flagChance: safeScore >= (settings.flagObstacleScore || 20) ? stage.flagChance : 0
  }
}

module.exports = { DIFFICULTY_STAGES, getDifficulty }
