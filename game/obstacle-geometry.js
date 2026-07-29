'use strict'

function createElectricGateBypass(obstacle, bounds, side, definition) {
  if (!obstacle || !bounds || !definition) return null
  const gapTop = obstacle.gapY - obstacle.gapHeight / 2
  const gapBottom = obstacle.gapY + obstacle.gapHeight / 2
  const height = definition.bypassHeight
  const edge = definition.minimumPillarEdge
  const position = definition.bypassPosition
  if (side === 'top') {
    const pillarHeight = gapTop - bounds.top
    const center = bounds.top + pillarHeight * position
    const y = Math.max(bounds.top + edge, Math.min(gapTop - edge - height, center - height / 2))
    if (y + height > gapTop - edge) return null
    return { section: 'top', y, height, availableHeight: pillarHeight }
  }
  const pillarHeight = bounds.bottom - gapBottom
  const center = bounds.bottom - pillarHeight * position
  const y = Math.max(gapBottom + edge, Math.min(bounds.bottom - edge - height, center - height / 2))
  if (y < gapBottom + edge) return null
  return { section: 'bottom', y, height, availableHeight: pillarHeight }
}

function getElectricGateBypass(obstacle, bounds, definition) {
  const top = createElectricGateBypass(obstacle, bounds, 'top', definition)
  const bottom = createElectricGateBypass(obstacle, bounds, 'bottom', definition)
  if (!top) return bottom
  if (!bottom) return top
  return top.availableHeight >= bottom.availableHeight ? top : bottom
}

function getObstacleSolidRects(obstacle, bounds) {
  if (!obstacle || !bounds) return []
  const gapTop = obstacle.gapY - obstacle.gapHeight / 2
  const gapBottom = obstacle.gapY + obstacle.gapHeight / 2
  const bypass = obstacle.electricGateBypass
  const rects = []
  if (bypass && bypass.section === 'top') {
    rects.push({ section: 'top', x: obstacle.x, y: bounds.top, width: obstacle.width, height: bypass.y - bounds.top })
    rects.push({ section: 'top', x: obstacle.x, y: bypass.y + bypass.height, width: obstacle.width, height: gapTop - (bypass.y + bypass.height) })
  } else {
    rects.push({ section: 'top', x: obstacle.x, y: bounds.top, width: obstacle.width, height: gapTop - bounds.top })
  }
  if (bypass && bypass.section === 'bottom') {
    rects.push({ section: 'bottom', x: obstacle.x, y: gapBottom, width: obstacle.width, height: bypass.y - gapBottom })
    rects.push({ section: 'bottom', x: obstacle.x, y: bypass.y + bypass.height, width: obstacle.width, height: bounds.bottom - (bypass.y + bypass.height) })
  } else {
    rects.push({ section: 'bottom', x: obstacle.x, y: gapBottom, width: obstacle.width, height: bounds.bottom - gapBottom })
  }
  return rects.filter((rect) => rect.height > 0)
}

module.exports = { getElectricGateBypass, getObstacleSolidRects }
