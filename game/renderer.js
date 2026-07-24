'use strict'

const { GAME_STATE } = require('./config')

const COLORS = Object.freeze({
  paper: '#f6dfb8',
  cream: '#fff4db',
  ink: '#171512',
  sky: '#49bce8',
  skySoft: '#75cff0',
  mint: '#9ed8ae',
  coral: '#ef6551',
  yellow: '#f8c52f',
  blue: '#2d9bd3',
  green: '#169a72',
  white: '#fff8e9'
})

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height
}

class Renderer {
  constructor(ctx, width, height, options) {
    this.ctx = ctx
    this.width = width
    this.height = height
    this.safeTop = (options && options.safeTop) || 0
    this.targets = []
    this.texture = this.createTexture(150)
    this.clouds = [
      { x: 0.13, y: 0.2, scale: 0.78 },
      { x: 0.61, y: 0.43, scale: 0.92 },
      { x: 0.83, y: 0.72, scale: 0.66 }
    ]
  }

  createTexture(count) {
    let seed = 1847
    return Array.from({ length: count }, () => {
      seed = (seed * 48271) % 2147483647
      const x = seed / 2147483647
      seed = (seed * 48271) % 2147483647
      return { x, y: seed / 2147483647 }
    })
  }

  getLayout() {
    const top = this.safeTop
    const playTop = Math.max(top + 180, this.height * 0.255)
    return {
      controlY: top + 22,
      titleY: top + 82,
      statsY: top + 102,
      playTop,
      playBottom: this.height - 16
    }
  }

  addTarget(action, rect) {
    this.targets.push({ action, rect })
  }

  getTarget(action) {
    const target = this.targets.find((item) => item.action === action)
    return target ? target.rect : null
  }

  getActionAt(x, y) {
    for (let index = this.targets.length - 1; index >= 0; index -= 1) {
      if (inside(this.targets[index].rect, x, y)) return this.targets[index].action
    }
    return null
  }

  render(engine, settings) {
    const ctx = this.ctx
    const layout = this.getLayout()
    this.targets = []
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.fillStyle = COLORS.paper
    ctx.fillRect(0, 0, this.width, this.height)
    this.drawTexture(0, 0, this.width, this.height, 0.09)
    this.drawHeader(engine, settings, layout)
    this.drawPlayField(engine, layout)

    if (engine.state === GAME_STATE.READY) this.drawReady(layout)
    if (engine.state === GAME_STATE.PAUSED) this.drawPaused(layout)
    if (engine.state === GAME_STATE.GAME_OVER) this.drawGameOver(engine, layout)
  }

  drawTexture(x, y, width, height, alpha) {
    const ctx = this.ctx
    ctx.save()
    ctx.fillStyle = `rgba(80, 57, 31, ${alpha})`
    this.texture.forEach((point, index) => {
      const size = index % 5 === 0 ? 1.1 : 0.65
      ctx.fillRect(x + point.x * width, y + point.y * height, size, size)
    })
    ctx.restore()
  }

  drawHeader(engine, settings, layout) {
    const ctx = this.ctx
    this.drawCircleButton(this.width - 70, layout.controlY, 19, 'sound', settings.soundEnabled)
    this.drawCircleButton(this.width - 25, layout.controlY, 19, 'pause', true)
    this.addTarget('sound', { x: this.width - 92, y: layout.controlY - 22, width: 44, height: 44 })
    this.addTarget('pause', { x: this.width - 47, y: layout.controlY - 22, width: 44, height: 44 })

    ctx.save()
    ctx.font = '900 38px sans-serif'
    ctx.textBaseline = 'alphabetic'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 7
    ctx.strokeStyle = COLORS.ink
    ctx.fillStyle = COLORS.yellow
    ctx.strokeText('BIRDY', 18, layout.titleY)
    ctx.fillText('BIRDY', 18, layout.titleY)
    const birdyWidth = ctx.measureText('BIRDY').width
    ctx.fillStyle = COLORS.coral
    ctx.strokeText('HOP', 25 + birdyWidth, layout.titleY)
    ctx.fillText('HOP', 25 + birdyWidth, layout.titleY)
    ctx.restore()

    const gap = 8
    const side = 14
    const cardWidth = (this.width - side * 2 - gap * 2) / 3
    const values = [
      { label: 'SCORE', value: String(engine.score), color: COLORS.coral },
      { label: 'BEST', value: String(engine.bestScore), color: COLORS.green },
      { label: 'TIME', value: this.formatTime(engine.elapsedSeconds), color: COLORS.blue }
    ]
    values.forEach((item, index) => {
      this.drawStatCard(side + index * (cardWidth + gap), layout.statsY, cardWidth, 60, item)
    })
  }

  formatTime(seconds) {
    const whole = Math.floor(seconds)
    const minutes = String(Math.floor(whole / 60)).padStart(2, '0')
    const remaining = String(whole % 60).padStart(2, '0')
    return `${minutes}:${remaining}`
  }

  drawStatCard(x, y, width, height, item) {
    const ctx = this.ctx
    ctx.save()
    roundedRect(ctx, x, y, width, height, 12)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.ink
    ctx.font = '800 13px sans-serif'
    ctx.fillText(item.label, x + width / 2, y + 20)
    ctx.fillStyle = item.color
    ctx.font = item.label === 'TIME' ? '800 21px sans-serif' : '900 25px sans-serif'
    ctx.fillText(item.value, x + width / 2, y + 49)
    ctx.restore()
  }

  drawCircleButton(x, y, radius, icon, enabled) {
    const ctx = this.ctx
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.strokeStyle = enabled ? COLORS.ink : '#928574'
    ctx.fillStyle = enabled ? COLORS.ink : '#928574'
    ctx.lineWidth = 3
    ctx.lineCap = 'round'

    if (icon === 'pause') {
      ctx.fillRect(x - 6, y - 8, 4, 16)
      ctx.fillRect(x + 3, y - 8, 4, 16)
    } else {
      ctx.beginPath()
      ctx.moveTo(x - 8, y - 4)
      ctx.lineTo(x - 3, y - 4)
      ctx.lineTo(x + 3, y - 9)
      ctx.lineTo(x + 3, y + 9)
      ctx.lineTo(x - 3, y + 4)
      ctx.lineTo(x - 8, y + 4)
      ctx.closePath()
      ctx.fill()
      if (enabled) {
        ctx.beginPath()
        ctx.arc(x + 4, y, 7, -0.8, 0.8)
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.moveTo(x - 10, y - 10)
        ctx.lineTo(x + 10, y + 10)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  drawPlayField(engine, layout) {
    const ctx = this.ctx
    const x = 10
    const y = layout.playTop
    const width = this.width - 20
    const height = layout.playBottom - layout.playTop
    ctx.save()
    roundedRect(ctx, x, y, width, height, 30)
    ctx.clip()
    ctx.fillStyle = COLORS.sky
    ctx.fillRect(x, y, width, height)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fillRect(x, y, width, height * 0.36)
    this.drawTexture(x, y, width, height, 0.07)

    this.clouds.forEach((cloud) => {
      this.drawCloud(x + cloud.x * width, y + cloud.y * height, cloud.scale)
    })
    engine.obstacles.forEach((obstacle) => this.drawObstacle(obstacle, layout))
    this.drawBottomClouds(layout)
    this.drawBird(engine.bird)
    ctx.restore()

    ctx.save()
    roundedRect(ctx, x, y, width, height, 30)
    ctx.lineWidth = 4
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.restore()
  }

  drawCloud(x, y, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.beginPath()
    ctx.arc(-18, 5, 14, Math.PI * 0.65, Math.PI * 1.95)
    ctx.arc(-2, -3, 18, Math.PI, Math.PI * 1.85)
    ctx.arc(17, 5, 13, Math.PI * 1.15, Math.PI * 0.2)
    ctx.quadraticCurveTo(0, 22, -24, 14)
    ctx.closePath()
    ctx.fillStyle = COLORS.white
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.restore()
  }

  drawBottomClouds(layout) {
    const ctx = this.ctx
    const y = layout.playBottom
    ctx.save()
    ctx.fillStyle = COLORS.white
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(10, y)
    ctx.lineTo(10, y - 55)
    ctx.arc(32, y - 50, 25, Math.PI, Math.PI * 1.9)
    ctx.arc(67, y - 31, 35, Math.PI * 1.2, Math.PI * 2)
    ctx.arc(112, y - 18, 27, Math.PI * 1.15, Math.PI * 2)
    ctx.lineTo(150, y)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(this.width - 155, y)
    ctx.arc(this.width - 120, y - 22, 34, Math.PI, Math.PI * 1.95)
    ctx.arc(this.width - 75, y - 36, 38, Math.PI * 1.05, Math.PI * 1.95)
    ctx.arc(this.width - 26, y - 43, 29, Math.PI * 1.08, Math.PI * 2)
    ctx.lineTo(this.width - 10, y)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  drawObstacle(obstacle, layout) {
    const ctx = this.ctx
    const capHeight = 21
    const capOverhang = 7
    const gapTop = obstacle.gapY - obstacle.gapHeight / 2
    const gapBottom = obstacle.gapY + obstacle.gapHeight / 2
    const topHeight = gapTop - layout.playTop
    const bottomHeight = layout.playBottom - gapBottom
    ctx.save()
    ctx.fillStyle = COLORS.mint
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 3
    if (topHeight > 0) {
      ctx.fillRect(obstacle.x, layout.playTop - 3, obstacle.width, topHeight + 3)
      ctx.strokeRect(obstacle.x, layout.playTop - 3, obstacle.width, topHeight + 3)
      roundedRect(ctx, obstacle.x - capOverhang, gapTop - capHeight, obstacle.width + capOverhang * 2, capHeight, 3)
      ctx.fillStyle = COLORS.coral
      ctx.fill()
      ctx.stroke()
    }
    if (bottomHeight > 0) {
      ctx.fillStyle = COLORS.mint
      ctx.fillRect(obstacle.x, gapBottom, obstacle.width, bottomHeight + 3)
      ctx.strokeRect(obstacle.x, gapBottom, obstacle.width, bottomHeight + 3)
      roundedRect(ctx, obstacle.x - capOverhang, gapBottom, obstacle.width + capOverhang * 2, capHeight, 3)
      ctx.fillStyle = COLORS.coral
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  drawBird(bird) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(bird.x, bird.y)
    ctx.rotate(bird.rotation)
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'

    ctx.fillStyle = COLORS.yellow
    ctx.beginPath()
    ctx.ellipse(0, 0, 27, 21, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.ellipse(-14, 8, 15, 10, -0.25, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.blue
    ctx.fillRect(-24, 2, 42, 8)
    ctx.strokeRect(-24, 2, 42, 8)
    ctx.fillStyle = COLORS.white
    ctx.beginPath()
    ctx.arc(12, -8, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.ink
    ctx.beginPath()
    ctx.arc(15, -8, 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.moveTo(25, -2)
    ctx.lineTo(35, 2)
    ctx.lineTo(25, 6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.skySoft
    ctx.beginPath()
    ctx.moveTo(-25, 3)
    ctx.lineTo(-39, -4)
    ctx.lineTo(-34, 6)
    ctx.lineTo(-42, 12)
    ctx.lineTo(-23, 11)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  drawReady(layout) {
    const ctx = this.ctx
    const centerX = this.width / 2
    const centerY = layout.playTop + (layout.playBottom - layout.playTop) * 0.57
    ctx.save()
    ctx.beginPath()
    ctx.arc(centerX, centerY - 26, 45, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.moveTo(centerX - 12, centerY - 48)
    ctx.lineTo(centerX + 22, centerY - 26)
    ctx.lineTo(centerX - 12, centerY - 4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.white
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 5
    ctx.font = '900 20px sans-serif'
    ctx.textAlign = 'center'
    ctx.strokeText('TAP TO START', centerX, centerY + 48)
    ctx.fillText('TAP TO START', centerX, centerY + 48)
    ctx.restore()
    this.addTarget('start', { x: 10, y: layout.playTop, width: this.width - 20, height: layout.playBottom - layout.playTop })
  }

  drawPanel(x, y, width, height) {
    const ctx = this.ctx
    ctx.save()
    ctx.shadowColor = 'rgba(23, 21, 18, 0.24)'
    ctx.shadowOffsetY = 6
    ctx.shadowBlur = 0
    roundedRect(ctx, x, y, width, height, 14)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 4
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.restore()
  }

  drawPaused(layout) {
    const ctx = this.ctx
    const playHeight = layout.playBottom - layout.playTop
    const panel = { x: 76, y: layout.playTop + Math.max(12, (playHeight - 310) / 2), width: this.width - 152, height: 310 }
    this.drawPanel(panel.x, panel.y, panel.width, panel.height)
    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.ink
    ctx.font = '900 31px sans-serif'
    ctx.fillText('PAUSED', this.width / 2, panel.y + 52)
    const resume = { x: this.width / 2 - 44, y: panel.y + 72, width: 88, height: 88 }
    ctx.beginPath()
    ctx.arc(this.width / 2, panel.y + 116, 42, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.coral
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.cream
    ctx.beginPath()
    ctx.moveTo(this.width / 2 - 10, panel.y + 95)
    ctx.lineTo(this.width / 2 + 22, panel.y + 116)
    ctx.lineTo(this.width / 2 - 10, panel.y + 137)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.font = '800 20px sans-serif'
    ctx.fillStyle = COLORS.ink
    ctx.textAlign = 'left'
    ctx.fillText('RESTART', panel.x + 87, panel.y + 214)
    ctx.fillText('HOME', panel.x + 87, panel.y + 268)
    this.drawRestartIcon(panel.x + 58, panel.y + 207, 15)
    this.drawHomeIcon(panel.x + 58, panel.y + 260, 15)
    ctx.restore()
    this.addTarget('resume', resume)
    this.addTarget('restart', { x: panel.x + 28, y: panel.y + 181, width: panel.width - 56, height: 50 })
    this.addTarget('home', { x: panel.x + 28, y: panel.y + 236, width: panel.width - 56, height: 50 })
  }

  drawGameOver(engine, layout) {
    const ctx = this.ctx
    const playHeight = layout.playBottom - layout.playTop
    const panel = { x: 58, y: layout.playTop + Math.max(12, (playHeight - 325) / 2), width: this.width - 116, height: 325 }
    this.drawPanel(panel.x, panel.y, panel.width, panel.height)
    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = engine.score >= engine.bestScore && engine.score > 0 ? COLORS.coral : COLORS.ink
    ctx.font = '900 29px sans-serif'
    ctx.fillText(engine.score >= engine.bestScore && engine.score > 0 ? 'NEW BEST!' : 'GAME OVER', this.width / 2, panel.y + 56)
    ctx.fillStyle = COLORS.coral
    ctx.font = '900 82px sans-serif'
    ctx.fillText(String(engine.score), this.width / 2, panel.y + 148)
    ctx.fillStyle = COLORS.ink
    ctx.font = '800 13px sans-serif'
    ctx.fillText(`BEST ${engine.bestScore}`, this.width / 2, panel.y + 176)
    const replayX = this.width / 2 - 39
    const replayY = panel.y + 239
    ctx.beginPath()
    ctx.arc(replayX, replayY, 39, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.coral
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    this.drawRestartIcon(replayX, replayY, 20, COLORS.cream)
    const shareX = this.width / 2 + 61
    ctx.beginPath()
    ctx.arc(shareX, replayY, 30, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.stroke()
    this.drawShareIcon(shareX, replayY)
    ctx.restore()
    this.addTarget('replay', { x: replayX - 43, y: replayY - 43, width: 86, height: 86 })
    this.addTarget('share', { x: shareX - 34, y: replayY - 34, width: 68, height: 68 })
  }

  drawRestartIcon(x, y, radius, color) {
    const ctx = this.ctx
    ctx.save()
    ctx.strokeStyle = color || COLORS.ink
    ctx.fillStyle = color || COLORS.ink
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(x, y, radius, -0.9, Math.PI * 1.45)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x - radius + 1, y - radius * 0.2)
    ctx.lineTo(x - radius - 3, y - radius * 0.8)
    ctx.lineTo(x - radius * 0.35, y - radius * 0.62)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  drawHomeIcon(x, y, radius) {
    const ctx = this.ctx
    ctx.save()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(x - radius, y)
    ctx.lineTo(x, y - radius)
    ctx.lineTo(x + radius, y)
    ctx.moveTo(x - radius * 0.7, y - 2)
    ctx.lineTo(x - radius * 0.7, y + radius)
    ctx.lineTo(x + radius * 0.7, y + radius)
    ctx.lineTo(x + radius * 0.7, y - 2)
    ctx.stroke()
    ctx.restore()
  }

  drawShareIcon(x, y) {
    const ctx = this.ctx
    const points = [[x - 12, y + 4], [x + 11, y - 10], [x + 11, y + 13]]
    ctx.save()
    ctx.strokeStyle = COLORS.ink
    ctx.fillStyle = COLORS.ink
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(points[0][0], points[0][1])
    ctx.lineTo(points[1][0], points[1][1])
    ctx.moveTo(points[0][0], points[0][1])
    ctx.lineTo(points[2][0], points[2][1])
    ctx.stroke()
    points.forEach((point) => {
      ctx.beginPath()
      ctx.arc(point[0], point[1], 5, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.restore()
  }
}

module.exports = Renderer
