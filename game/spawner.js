'use strict'

function createObstacle(x, bounds, config, random, previousGapY) {
  const halfGap = config.gapHeight / 2
  const minimum = bounds.top + config.verticalMargin + halfGap
  const maximum = bounds.bottom - config.verticalMargin - halfGap
  const target = minimum + random() * Math.max(1, maximum - minimum)
  const maxShift = 120
  const gapY = typeof previousGapY === 'number'
    ? Math.max(minimum, Math.min(maximum, previousGapY + Math.max(-maxShift, Math.min(maxShift, target - previousGapY))))
    : target

  return {
    x,
    gapY,
    gapHeight: config.gapHeight,
    width: config.obstacleWidth,
    scored: false
  }
}

function seedObstacles(viewportWidth, bounds, config, random) {
  const firstX = Math.max(viewportWidth * 0.78, 310)
  const first = createObstacle(firstX, bounds, config, random)
  const second = createObstacle(firstX + config.obstacleSpacing, bounds, config, random, first.gapY)
  return [first, second]
}

function advanceObstacles(obstacles, distance, viewportWidth, bounds, config, random) {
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
    obstacles.push(createObstacle(x, bounds, config, random, previousGapY))
  }
}

module.exports = { advanceObstacles, createObstacle, seedObstacles }
