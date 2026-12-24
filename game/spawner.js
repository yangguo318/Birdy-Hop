'use strict'

const { getDifficulty } = require('./difficulty')
const { createChannelPlan } = require('./channel-patterns')

function getDecorationSeed(x, gapY) {
  const value = Math.floor(Math.abs(x) * 31 + Math.abs(gapY) * 17)
  return (value % 1000) / 1000
}

function selectObstacleStyle(score, decorationSeed, config, options) {
  const settings = options || {}
  const leafScore = config.leafObstacleScore || 5
  const patchScore = config.patchObstacleScore || 10
  const difficulty = settings.difficulty || getDifficulty(score, config)
  if (score < leafScore) return 'classic'
  if (score < patchScore) return decorationSeed < 0.35 ? 'leafy' : 'classic'
  if (settings.allowFlag !== false && decorationSeed >= 0.42 && decorationSeed < 0.42 + difficulty.flagChance) return 'flagged'
  if (decorationSeed < 0.25) return 'leafy'
  if (decorationSeed < 0.42) return 'patched'
  return 'classic'
}

function getNextGap(previousObstacle, minimum, maximum, difficulty, random, plan) {
  const previousGapY = typeof previousObstacle === 'number'
    ? previousObstacle
    : previousObstacle && previousObstacle.gapY
  if (typeof previousGapY !== 'number') {
    return {
      gapY: minimum + random() * Math.max(1, maximum - minimum),
      gapShift: 0,
      gapDirection: 0,
      verticalChallenge: false
    }
  }

  if (plan && plan.controlledRoute) {
    if (!plan.shiftRatio) {
      return {
        gapY: previousGapY,
        gapShift: 0,
        gapDirection: 0,
        verticalChallenge: false
      }
    }
    const magnitude = difficulty.maxGapShift * plan.shiftRatio * (0.75 + random() * 0.25)
    const preferredDirection = plan.direction || (random() < 0.5 ? -1 : 1)
    let target = previousGapY + magnitude * preferredDirection
    if (target < minimum || target > maximum) target = previousGapY - magnitude * preferredDirection
    const gapY = Math.max(minimum, Math.min(maximum, target))
    const shift = gapY - previousGapY
    return {
      gapY,
      gapShift: Math.abs(shift),
      gapDirection: Math.sign(shift),
      verticalChallenge: false
    }
  }

  const previousWasChallenge = Boolean(previousObstacle && previousObstacle.verticalChallenge)
  const verticalChallenge = !previousWasChallenge && random() < difficulty.largeShiftChance
  const minimumRatio = verticalChallenge ? 0.75 : 0.15
  const maximumRatio = verticalChallenge ? 1 : 0.55
  const magnitude = difficulty.maxGapShift * (minimumRatio + random() * (maximumRatio - minimumRatio))
  const preferredDirection = random() < 0.5 ? -1 : 1
  let target = previousGapY + magnitude * preferredDirection
  if (target < minimum || target > maximum) target = previousGapY - magnitude * preferredDirection
  const gapY = Math.max(minimum, Math.min(maximum, target))
  const shift = gapY - previousGapY

  return {
    gapY,
    gapShift: Math.abs(shift),
    gapDirection: Math.sign(shift),
    verticalChallenge: verticalChallenge && Math.abs(shift) >= difficulty.maxGapShift * 0.7
  }
}

function createObstacle(x, bounds, config, random, previousObstacle, score, channelPlan) {
  const difficulty = getDifficulty(score, config)
  const plan = channelPlan || null
  const baseGapHeight = difficulty.gapHeight + (plan && plan.gapHeightBonus ? plan.gapHeightBonus : 0)
  const halfGap = baseGapHeight / 2
  const minimum = bounds.top + config.verticalMargin + halfGap
  const maximum = bounds.bottom - config.verticalMargin - halfGap
  const nextGap = getNextGap(previousObstacle, minimum, maximum, difficulty, random, plan)
  const gapY = nextGap.gapY
  const decorationSeed = getDecorationSeed(x, gapY)
  const flagSafeMargin = config.flagSafeVerticalMargin || 24
  const flagMaxGapShift = config.flagMaxGapShift || 90
  const isSafeFlagPosition = gapY >= minimum + flagSafeMargin && gapY <= maximum - flagSafeMargin
  const isSafeFlagShift = nextGap.gapShift <= flagMaxGapShift
  const allowFlag = (!plan || !plan.forbidFlag) &&
    (!previousObstacle || previousObstacle.styleVariant !== 'flagged') && isSafeFlagPosition && isSafeFlagShift
  const styleVariant = selectObstacleStyle(score || 0, decorationSeed, config, { allowFlag, difficulty })
  // Leave room for a full wing beat when turning into a steep opening.
  const turnBonus = Math.min(34, Math.max(0, nextGap.gapShift - 70) * 0.54)
  const gapHeight = baseGapHeight + turnBonus + (styleVariant === 'flagged' ? (config.flagGapBonus || 8) : 0)
  const finalHalfGap = gapHeight / 2
  const finalGapY = Math.max(
    bounds.top + config.verticalMargin + finalHalfGap,
    Math.min(bounds.bottom - config.verticalMargin - finalHalfGap, gapY)
  )

  return {
    id: `obstacle-${Math.round(x)}-${Math.round(finalGapY)}`,
    x,
    gapY: finalGapY,
    gapHeight,
    gapShift: nextGap.gapShift,
    gapDirection: nextGap.gapDirection,
    verticalChallenge: nextGap.verticalChallenge,
    channelPlan: plan,
    channelPressure: nextGap.verticalChallenge ? 'vertical' : (styleVariant === 'flagged' ? 'flag' : null),
    width: config.obstacleWidth,
    scored: false,
    styleVariant,
    decorationSeed,
    flagSection: styleVariant === 'flagged'
      ? (decorationSeed < 0.42 + difficulty.flagChance / 2 ? 'top' : 'bottom')
      : undefined
  }
}

function seedObstacles(viewportWidth, bounds, config, random, score) {
  const difficulty = getDifficulty(score, config)
  const firstX = Math.max(viewportWidth * 0.78, 310)
  const first = createObstacle(firstX, bounds, config, random, undefined, score)
  if (!score) {
    const startY = bounds.top + (bounds.bottom - bounds.top) * 0.45
    first.gapY = Math.max(startY - 58, Math.min(startY + 58, first.gapY))
  }
  const plan = createChannelPlan(first, difficulty, config, random, score)
  const second = createObstacle(firstX + plan.spacing, bounds, config, random, first, score, plan)
  return [first, second]
}

function advanceObstacles(obstacles, distance, viewportWidth, bounds, config, random, score, recovery = false, extraRoom = 0) {
  const difficulty = getDifficulty(score, config)
  const spawned = []
  obstacles.forEach((obstacle) => {
    obstacle.x -= distance
  })

  while (obstacles.length && obstacles[0].x + obstacles[0].width < -8) {
    obstacles.shift()
  }

  const last = obstacles[obstacles.length - 1]
  // Keep one full channel beyond the right edge so pickups and traps are
  // decided off-screen and never pop into view beside the bird.
  if (!last || last.x < viewportWidth + difficulty.obstacleSpacing) {
    const plan = createChannelPlan(last, difficulty, config, random, score, recovery)
    // Give a struggling player more room without changing existing gaps.
    if (extraRoom) plan.gapHeightBonus = (plan.gapHeightBonus || 0) + extraRoom
    const x = last ? last.x + plan.spacing : viewportWidth + 40
    const obstacle = createObstacle(x, bounds, config, random, last, score, plan)
    obstacles.push(obstacle)
    spawned.push(obstacle)
  }
  return spawned
}

module.exports = { advanceObstacles, createObstacle, getDecorationSeed, getNextGap, seedObstacles, selectObstacleStyle }
