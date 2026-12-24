'use strict'

// Speed interpolates between checkpoints. Geometry and encounters only
// change when new obstacles are generated, never under a flying bird.
const lateGeometry = { gapHeight: 180, maxGapShift: 110, largeShiftChance: 0.28, flagChance: 0.08 }
const DIFFICULTY_STAGES = Object.freeze([
  { score: 0, speed: 140, gapHeight: 218, maxGapShift: 50, largeShiftChance: 0, flagChance: 0 },
  { score: 30, speed: 149, gapHeight: 210, maxGapShift: 65, largeShiftChance: 0.06, flagChance: 0.03 },
  { score: 60, speed: 158, gapHeight: 202, maxGapShift: 80, largeShiftChance: 0.12, flagChance: 0.04, interval: 9, clearance: 66 },
  { score: 90, speed: 167, gapHeight: 192, maxGapShift: 95, largeShiftChance: 0.2, flagChance: 0.06, interval: 8, clearance: 63 },
  { score: 120, speed: 176, interval: 6, clearance: 60 },
  { score: 150, speed: 185, interval: 5, clearance: 55 },
  { score: 300, speed: 220, interval: 4, clearance: 51 },
  { score: 450, speed: 228, interval: 3, clearance: 48 },
  { score: 600, speed: 235, interval: 3, clearance: 44 },
  { score: 690, speed: 242, interval: 2, clearance: 43 },
  { score: 750, speed: 246, interval: 2, clearance: 42 },
  { score: 900, speed: 260, interval: 2, clearance: 38 }
].map(stage => Object.freeze({ ...lateGeometry, ...stage })))
const lastStage = DIFFICULTY_STAGES[DIFFICULTY_STAGES.length - 1]

function getDifficulty(score, config) {
  const settings = config || {}
  const safeScore = Math.max(0, Number(score) || 0)
  let index = 0
  while (index + 1 < DIFFICULTY_STAGES.length && DIFFICULTY_STAGES[index + 1].score <= safeScore) index++
  const stage = DIFFICULTY_STAGES[index]
  const next = DIFFICULTY_STAGES[index + 1]
  let speed = stage.speed
  if (next) {
    speed += (next.speed - stage.speed) * (safeScore - stage.score) / (next.score - stage.score)
  }
  const baseSpeed = settings.obstacleSpeed || DIFFICULTY_STAGES[0].speed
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
    flagChance: safeScore >= (settings.flagObstacleScore || 30) ? stage.flagChance : 0
  }
}

module.exports = { DIFFICULTY_STAGES, getDifficulty }
