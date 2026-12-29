'use strict'

// Interpolate speed and pillar spacing. Only newly generated pillars
// take the new spacing, so visible obstacles never move closer together.
const lateGeometry = { gapHeight: 180, maxGapShift: 150, largeShiftChance: 0.3, flagChance: 0.08, spacingDrop: 34 }
const DIFFICULTY_STAGES = Object.freeze([
  { score: 0, speed: 140, spacingDrop: 0, gapHeight: 218, maxGapShift: 62, largeShiftChance: 0, flagChance: 0 },
  { score: 10, speed: 146, spacingDrop: 6, gapHeight: 212, maxGapShift: 76, largeShiftChance: 0.06, flagChance: 0.03 },
  // Introduce a single intercept before the faster, narrower sections.
  { score: 15, speed: 149, spacingDrop: 10, gapHeight: 210, maxGapShift: 88, largeShiftChance: 0.09, flagChance: 0.03, interval: 18, offset: 28 },
  { score: 30, speed: 156, spacingDrop: 16, gapHeight: 202, maxGapShift: 108, largeShiftChance: 0.16, flagChance: 0.04, interval: 16, offset: 28 },
  { score: 60, speed: 166, spacingDrop: 22, gapHeight: 192, maxGapShift: 128, largeShiftChance: 0.24, flagChance: 0.06, interval: 15, offset: 27 },
  { score: 90, speed: 175, spacingDrop: 28, maxGapShift: 142, interval: 14, offset: 26 },
  { score: 120, speed: 180, interval: 14, offset: 26 },
  { score: 150, speed: 185, interval: 10, offset: 25 },
  { score: 240, speed: 206, interval: 9, offset: 24 },
  { score: 300, speed: 220, interval: 9, offset: 24 },
  { score: 450, speed: 228, interval: 8, offset: 23 },
  { score: 600, speed: 235, interval: 8, offset: 21 },
  { score: 690, speed: 242, interval: 7, offset: 19 },
  { score: 750, speed: 246, interval: 6, offset: 17 },
  { score: 900, speed: 260, interval: 5, offset: 14 }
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
  let spacingDrop = stage.spacingDrop
  if (next) {
    const progress = (safeScore - stage.score) / (next.score - stage.score)
    speed += (next.speed - stage.speed) * progress
    spacingDrop += (next.spacingDrop - stage.spacingDrop) * progress
  }
  const baseSpeed = settings.obstacleSpeed || DIFFICULTY_STAGES[0].speed
  const maximumSpeed = settings.maximumObstacleSpeed || lastStage.speed
  const baseGapHeight = settings.gapHeight || DIFFICULTY_STAGES[0].gapHeight
  const minimumGapHeight = settings.minimumGapHeight || lastStage.gapHeight
  const baseSpacing = settings.obstacleSpacing || 250

  return {
    stageScore: stage.score,
    monsterInterval: stage.interval || 0,
    monsterOffset: stage.offset || 0,
    speed: Math.min(maximumSpeed, baseSpeed + speed - DIFFICULTY_STAGES[0].speed),
    gapHeight: Math.max(minimumGapHeight, baseGapHeight - (DIFFICULTY_STAGES[0].gapHeight - stage.gapHeight)),
    obstacleSpacing: Math.max(settings.minimumObstacleSpacing || 200, baseSpacing - Math.round(spacingDrop)),
    maxGapShift: stage.maxGapShift,
    largeShiftChance: stage.largeShiftChance,
    flagChance: safeScore >= (settings.flagObstacleScore || 10) ? stage.flagChance : 0
  }
}

module.exports = { DIFFICULTY_STAGES, getDifficulty }
