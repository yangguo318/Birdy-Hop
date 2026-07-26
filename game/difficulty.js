'use strict'

const DIFFICULTY_STAGES = Object.freeze([
  Object.freeze({ score: 0, speed: 150, gapHeight: 180, maxGapShift: 70, largeShiftChance: 0, flagChance: 0 }),
  Object.freeze({ score: 5, speed: 155, gapHeight: 178, maxGapShift: 85, largeShiftChance: 0.05, flagChance: 0 }),
  Object.freeze({ score: 10, speed: 165, gapHeight: 174, maxGapShift: 100, largeShiftChance: 0.12, flagChance: 0 }),
  Object.freeze({ score: 20, speed: 175, gapHeight: 170, maxGapShift: 115, largeShiftChance: 0.2, flagChance: 0.05 }),
  Object.freeze({ score: 30, speed: 185, gapHeight: 166, maxGapShift: 130, largeShiftChance: 0.28, flagChance: 0.08 }),
  Object.freeze({ score: 40, speed: 195, gapHeight: 162, maxGapShift: 145, largeShiftChance: 0.36, flagChance: 0.12 }),
  Object.freeze({ score: 50, speed: 200, gapHeight: 160, maxGapShift: 155, largeShiftChance: 0.42, flagChance: 0.15 })
])

function getDifficulty(score, config) {
  const settings = config || {}
  const safeScore = Math.max(0, Number(score) || 0)
  let stage = DIFFICULTY_STAGES[0]
  for (const candidate of DIFFICULTY_STAGES) {
    if (candidate.score > safeScore) break
    stage = candidate
  }

  const baseSpeed = settings.obstacleSpeed || 150
  const maximumSpeed = settings.maximumObstacleSpeed || DIFFICULTY_STAGES[DIFFICULTY_STAGES.length - 1].speed
  const baseGapHeight = settings.gapHeight || DIFFICULTY_STAGES[0].gapHeight
  const minimumGapHeight = settings.minimumGapHeight || DIFFICULTY_STAGES[DIFFICULTY_STAGES.length - 1].gapHeight
  const baseSpacing = settings.obstacleSpacing || 250

  return {
    stageScore: stage.score,
    speed: Math.min(maximumSpeed, baseSpeed + stage.speed - DIFFICULTY_STAGES[0].speed),
    gapHeight: Math.max(minimumGapHeight, baseGapHeight - (DIFFICULTY_STAGES[0].gapHeight - stage.gapHeight)),
    obstacleSpacing: baseSpacing,
    maxGapShift: stage.maxGapShift,
    largeShiftChance: stage.largeShiftChance,
    flagChance: safeScore >= (settings.flagObstacleScore || 20) ? stage.flagChance : 0
  }
}

module.exports = { DIFFICULTY_STAGES, getDifficulty }
