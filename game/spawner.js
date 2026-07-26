'use strict'

function getDecorationSeed(x, gapY) {
  const value = Math.floor(Math.abs(x) * 31 + Math.abs(gapY) * 17)
  return (value % 1000) / 1000
}

function selectObstacleStyle(score, decorationSeed, config) {
  const leafScore = config.leafObstacleScore || 5
  const patchScore = config.patchObstacleScore || 10
  const flagScore = config.flagObstacleScore || 20
  if (score < leafScore) return 'classic'
  if (score < patchScore) return decorationSeed < 0.35 ? 'leafy' : 'classic'
  if (score >= flagScore && decorationSeed >= 0.42 && decorationSeed < 0.47) return 'flagged'
  if (decorationSeed < 0.25) return 'leafy'
  if (decorationSeed < 0.42) return 'patched'
  return 'classic'
}

function createObstacle(x, bounds, config, random, previousGapY, score) {
  const halfGap = config.gapHeight / 2
  const minimum = bounds.top + config.verticalMargin + halfGap
  const maximum = bounds.bottom - config.verticalMargin - halfGap
  const target = minimum + random() * Math.max(1, maximum - minimum)
  const maxShift = 120
  const gapY = typeof previousGapY === 'number'
    ? Math.max(minimum, Math.min(maximum, previousGapY + Math.max(-maxShift, Math.min(maxShift, target - previousGapY))))
    : target
  const decorationSeed = getDecorationSeed(x, gapY)
  const styleVariant = selectObstacleStyle(score || 0, decorationSeed, config)

  return {
    x,
    gapY,
    gapHeight: config.gapHeight,
    width: config.obstacleWidth,
    scored: false,
    styleVariant,
    decorationSeed,
    flagSection: styleVariant === 'flagged' ? (decorationSeed < 0.445 ? 'top' : 'bottom') : undefined
  }
}

function seedObstacles(viewportWidth, bounds, config, random, score) {
  const firstX = Math.max(viewportWidth * 0.78, 310)
  const first = createObstacle(firstX, bounds, config, random, undefined, score)
  const second = createObstacle(firstX + config.obstacleSpacing, bounds, config, random, first.gapY, score)
  return [first, second]
}

function advanceObstacles(obstacles, distance, viewportWidth, bounds, config, random, score) {
  obstacles.forEach((obstacle) => {
    obstacle.x -= distance
  })

  while (obstacles.length && obstacles[0].x + obstacles[0].width < -8) {
    obstacles.shift()
  }

  const last = obstacles[obstacles.length - 1]
  if (!last || last.x < viewportWidth - config.obstacleSpacing) {
    const previousGapY = last ? last.gapY : undefined
    const x = last ? last.x + config.obstacleSpacing : viewportWidth + 40
    obstacles.push(createObstacle(x, bounds, config, random, previousGapY, score))
  }
}

module.exports = { advanceObstacles, createObstacle, getDecorationSeed, seedObstacles, selectObstacleStyle }
