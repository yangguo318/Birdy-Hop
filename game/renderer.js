'use strict'

const scenery = require('./scenery')
const { SPACE } = require('./space')
const { GAME_STATE } = require('./config')
const { getFlagGeometry } = require('./collision')
const { getObstacleSolidRects } = require('./obstacle-geometry')
const { getBirdRadiusMultiplier, getPrimaryActiveEffect } = require('./item-effects')
const { getTrapGeometry } = require('./trap-motion')
const { SKIN_DEFINITIONS, getSkinDefinition } = require('./skins')

const COLORS = Object.freeze({
  paper: '#ffe7b7',
  cream: '#fff1d2',
  ink: '#211c34',
  sky: '#48b9e6',
  skySoft: '#70cbed',
  mint: '#9edaaa',
  coral: '#ef604c',
  yellow: '#f8c72f',
  blue: '#2699cf',
  green: '#108364',
  white: '#fff4df',
  shadow: 'rgba(23, 21, 18, 0.22)'
})

const BRAND_FONT = 'Impact, "Arial Black", "Trebuchet MS", sans-serif'
const DISPLAY_FONT = '"Arial Black", "Trebuchet MS", sans-serif'
const BODY_FONT = '"Microsoft YaHei", "PingFang SC", "Arial Black", sans-serif'
const BIRD_SPRITE = Object.freeze({
  frameWidth: 171,
  frameHeight: 143,
  frameCount: 3,
  flapDuration: 0.24,
  drawX: -42.5,
  drawY: -31,
  drawWidth: 74,
  drawHeight: 61
})
const SKIN_FRAME_SIZE = 128
const LOADING = Object.freeze({ minimumDuration: 1.2, maximumDuration: 3 })
const GAMEPLAY_SPRITES = Object.freeze({
  'meteor-0': 'assets/hazards/meteor-0.png',
  'meteor-1': 'assets/hazards/meteor-1.png',
  'meteor-2': 'assets/hazards/meteor-2.png',
  goldenEgg: 'assets/items/golden-egg.png',
  'shield-bubble': 'assets/items/shield-bubble.png',
  'light-feather': 'assets/items/light-feather.png',
  hourglass: 'assets/items/hourglass.png',
  'ghost-mask': 'assets/items/ghost-mask.png',
  'shrink-moon': 'assets/items/shrink-moon.png',
  updraft: 'assets/items/updraft.png',
  lightning: 'assets/items/lightning.png',
  'revive-heart': 'assets/items/revive-heart.png',
  'spring-shoe': 'assets/items/spring-shoe.png',
  'copper-star': 'assets/items/copper-star.png',
  'gold-star': 'assets/items/gold-star.png',
  'double-star': 'assets/items/double-star.png',
  magnet: 'assets/items/magnet.png',
  'rainbow-ring': 'assets/items/rainbow-ring.png',
  'combo-spark': 'assets/items/combo-spark.png',
  portal: 'assets/items/portal.png',
  'lucky-chest': 'assets/items/lucky-chest.png',
  'victory-crown': 'assets/items/victory-crown.png',
  'spike-piston': 'assets/traps/spike-piston.png',
  'electric-gate': 'assets/traps/electric-gate.png',
  windmill: 'assets/traps/windmill.png',
  'pendulum-ball': 'assets/traps/pendulum-ball.png',
  'headwind-cloud': 'assets/traps/headwind-cloud.png',
  'falling-boulder': 'assets/traps/falling-boulder.png'
})

const PICKUP_SPRITE_TYPES = Object.freeze([
  'coin',
  'goldenEgg',
  'magnet',
  'shield-bubble',
  'light-feather',
  'hourglass',
  'ghost-mask',
  'shrink-moon',
  'updraft',
  'lightning',
  'spring-shoe',
  'double-star',
  'portal',
  'rainbow-ring',
  'lucky-chest',
  'victory-crown'
])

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

function drawStarPath(ctx, x, y, outerRadius, innerRadius) {
  ctx.beginPath()
  for (let point = 0; point < 10; point += 1) {
    const radius = point % 2 === 0 ? outerRadius : innerRadius
    const angle = -Math.PI / 2 + point * Math.PI / 5
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius
    if (point === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

class Renderer {
  constructor(ctx, width, height, options) {
    const settings = options || {}
    this.ctx = ctx
    this.width = width
    this.height = height
    this.safeTop = settings.safeTop || 0
    this.rightInset = settings.rightInset || 0
    this.controlY = typeof settings.controlY === 'number' ? settings.controlY : null
    this.birdSprite = null
    this.sprites = {}
    this.skinSprites = {}
    this.onAssetsReady = settings.onAssetsReady || function () {}
    this.targets = []
    this.menuTime = 0
    this.texture = this.createTexture(150)
    this.clouds = [
      { x: 0.13, y: 0.2, scale: 0.78, speed: 8, bob: 3.5, bobSpeed: 0.55, phase: 0.4, alpha: 1 },
      { x: 0.61, y: 0.43, scale: 0.92, speed: 12, bob: 4.5, bobSpeed: 0.42, phase: 1.7, alpha: 1 },
      { x: 0.83, y: 0.72, scale: 0.66, speed: 7, bob: 3, bobSpeed: 0.5, phase: 3.1, alpha: 0.95 },
      { x: 0.34, y: 0.31, scale: 0.48, speed: 5, bob: 2.5, bobSpeed: 0.36, phase: 4.6, alpha: 0.78 },
      { x: 0.92, y: 0.56, scale: 0.52, speed: 6, bob: 3, bobSpeed: 0.46, phase: 5.8, alpha: 0.82 }
    ]
    this.loadBirdSprite(settings.imageFactory, settings.canvas, settings.birdSpritePath)
  }

  loadBirdSprite(imageFactory, canvas, source) {
    const createImage = typeof imageFactory === 'function'
      ? imageFactory
      : canvas && typeof canvas.createImage === 'function'
        ? () => canvas.createImage()
        : null
    if (!createImage) {
      this.onAssetsReady(false)
      return
    }
    const image = createImage()
    if (!image) {
      this.onAssetsReady(false)
      return
    }
    image.onload = () => {
      this.birdSprite = image
      this.onAssetsReady(true)
      this.loadGameplaySprites(createImage)
      this.loadSkinSprites(createImage)
    }
    image.onerror = () => {
      this.birdSprite = null
      this.onAssetsReady(false)
      this.loadGameplaySprites(createImage)
      this.loadSkinSprites(createImage)
    }
    image.src = source || '/assets/bird-flap.png'
  }

  loadGameplaySprites(createImage) {
    Object.entries(GAMEPLAY_SPRITES).forEach(([key, source]) => {
      const image = createImage()
      if (!image) return
      image.onload = () => { this.sprites[key] = image }
      image.onerror = () => {}
      image.src = source
    })
  }

  loadSkinSprites(createImage) {
    SKIN_DEFINITIONS.forEach((skin) => {
      if (!skin.sprite) return
      const image = createImage()
      if (!image) return
      image.onload = () => { this.skinSprites[skin.id] = image }
      image.onerror = () => {}
      image.src = skin.sprite
    })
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

  getLayout(state) {
    const top = this.safeTop
    const scale = Math.max(0.7, Math.min(1.15, this.width / 390, (this.height - top) / 610))
    if (state && state !== GAME_STATE.READY) {
      return {
        scale,
        controlY: this.controlY === null ? top + 29 * scale : this.controlY,
        statsY: top + 8 * scale,
        playTop: 0,
        playBottom: this.height,
        fullscreen: true
      }
    }
    const statsY = top + 111 * scale
    const playTop = Math.max(statsY + 58 * scale, this.height * 0.245)
    return {
      scale,
      controlY: this.controlY === null ? top + 22 * scale : this.controlY,
      titleY: top + 100 * scale,
      statsY,
      playTop,
      playBottom: this.height - 16 * scale,
      fullscreen: false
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
    const ui = settings || {}
    const layout = this.getLayout(engine.state)
    this.menuTime = ui.menuTime || 0
    this.targets = []
    ctx.clearRect(0, 0, this.width, this.height)
    if (engine.state === GAME_STATE.READY) {
      ctx.fillStyle = COLORS.paper
      ctx.fillRect(0, 0, this.width, this.height)
      this.drawTexture(0, 0, this.width, this.height, 0.09)
      this.drawHeader(engine, ui, layout)
      this.drawPlayField(engine, layout, ui)
      this.drawReady(layout, ui)
    } else {
      this.drawPlayField(engine, layout, ui)
      this.drawGameplayHud(engine, ui, layout)
    }
    if (engine.state === GAME_STATE.PAUSED || engine.state === GAME_STATE.GAME_OVER) {
      ctx.fillStyle = 'rgba(18, 17, 49, 0.36)'
      ctx.fillRect(0, 0, this.width, this.height)
      this.targets = []
    }
    if (engine.state === GAME_STATE.PAUSED) this.drawPaused(layout)
    if (engine.state === GAME_STATE.GAME_OVER) this.drawGameOver(engine, layout)
  }

  renderLoading(elapsedSeconds, assetsReady) {
    const ctx = this.ctx
    const scale = Math.max(0.82, Math.min(1.15, this.width / 390))
    this.targets = []
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.fillStyle = COLORS.paper
    ctx.fillRect(0, 0, this.width, this.height)
    this.drawTexture(0, 0, this.width, this.height, 0.09)

    const titleLayout = {
      scale,
      titleY: this.safeTop + 98 * scale
    }
    this.drawGameBadge({ scale })
    this.drawTitle(titleLayout)

    const stageWidth = Math.min(this.width - 42 * scale, 274 * scale)
    const stageHeight = Math.min(208 * scale, this.height * 0.34)
    const stageX = this.width / 2 - stageWidth / 2
    const stageY = Math.max(this.safeTop + 138 * scale, this.height * 0.29)
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 5 * scale
    ctx.shadowOffsetY = 7 * scale
    ctx.shadowBlur = 0
    roundedRect(ctx, stageX, stageY, stageWidth, stageHeight, 24 * scale)
    ctx.fillStyle = COLORS.sky
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 3.4 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.clip()
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fillRect(stageX, stageY, stageWidth, stageHeight * 0.44)
    this.drawTexture(stageX, stageY, stageWidth, stageHeight, 0.06)
    this.drawCloud(stageX + 48 * scale, stageY + 49 * scale, 0.58 * scale)
    this.drawCloud(stageX + stageWidth - 42 * scale, stageY + 81 * scale, 0.46 * scale)

    const stride = Math.sin(elapsedSeconds * Math.PI * 5)
    const bird = {
      x: this.width / 2 + stride * 4 * scale,
      y: stageY + stageHeight * 0.57 - Math.abs(stride) * 4 * scale,
      rotation: stride * 0.025
    }
    const flapElapsed = elapsedSeconds % BIRD_SPRITE.flapDuration
    this.drawLoadingDust(bird.x - 48 * scale, bird.y + 22 * scale, elapsedSeconds, scale)
    this.drawBird(bird, flapElapsed, 0, GAME_STATE.PLAYING, scale * 1.35)
    ctx.restore()

    const progress = assetsReady
      ? Math.min(1, elapsedSeconds / LOADING.minimumDuration)
      : Math.min(0.9, elapsedSeconds / LOADING.minimumDuration * 0.9)
    this.drawLoadingProgress(stageY + stageHeight + 34 * scale, progress, elapsedSeconds, scale)
  }

  drawLoadingDust(x, y, elapsedSeconds, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.fillStyle = COLORS.white
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.8 * scale
    for (let index = 0; index < 3; index += 1) {
      const cycle = (elapsedSeconds * 2.8 + index / 3) % 1
      const radius = (5 - cycle * 2.5) * scale
      ctx.globalAlpha = 0.75 * (1 - cycle)
      ctx.beginPath()
      ctx.arc(x - cycle * 24 * scale, y - index * 3 * scale, radius, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  drawLoadingProgress(y, progress, elapsedSeconds, scale) {
    const ctx = this.ctx
    const width = Math.min(this.width - 96 * scale, 190 * scale)
    const height = 15 * scale
    const x = this.width / 2 - width / 2
    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.ink
    ctx.font = `800 ${14 * scale}px ${BODY_FONT}`
    const dots = '.'.repeat(Math.floor(elapsedSeconds * 3) % 4)
    ctx.fillText(`LOADING${dots}`, this.width / 2, y - 12 * scale)
    roundedRect(ctx, x, y, width, height, height / 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.lineWidth = 2.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    const inset = 3 * scale
    const fillWidth = Math.max(0, (width - inset * 2) * progress)
    if (fillWidth > 0) {
      roundedRect(ctx, x + inset, y + inset, fillWidth, height - inset * 2, (height - inset * 2) / 2)
      ctx.fillStyle = COLORS.coral
      ctx.fill()
    }
    ctx.restore()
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
    const scale = layout.scale
    const controls = this.getHeaderControlPositions(scale)
    const soundX = controls.soundX
    const pauseX = controls.pauseX
    const controlRadius = 20 * scale
    const ready = engine.state === GAME_STATE.READY
    this.drawCircleButton(soundX, layout.controlY, controlRadius, ready ? 'settings' : 'sound', ready || settings.soundEnabled)
    this.drawCircleButton(pauseX, layout.controlY, controlRadius, ready ? 'shop' : 'pause', true)
    this.addTarget(ready ? 'settings' : 'sound', { x: soundX - 24 * scale, y: layout.controlY - 24 * scale, width: 48 * scale, height: 48 * scale })
    this.addTarget(ready ? 'shop' : 'pause', { x: pauseX - 24 * scale, y: layout.controlY - 24 * scale, width: 48 * scale, height: 48 * scale })

    if (engine.state === GAME_STATE.READY) this.drawGameBadge(layout)
    this.drawTitle(layout)

    const gap = 10 * scale
    const side = Math.max(18 * scale, this.width * 0.092)
    const cardWidth = (this.width - side * 2 - gap * 2) / 3
    const scorePop = this.getScorePop(engine)
    const values = [
      { label: 'SCORE', value: String(engine.score), color: COLORS.coral, pop: scorePop, decoration: 'ticks' },
      { label: 'BEST', value: String(engine.bestScore), color: COLORS.green, pop: 0, decoration: engine.state === GAME_STATE.READY ? 'stars' : 'ticks' },
      { label: 'TIME', value: this.formatTime(engine.elapsedSeconds), color: COLORS.blue, pop: 0, decoration: 'ticks' }
    ]
    values.forEach((item, index) => {
      this.drawStatCard(side + index * (cardWidth + gap), layout.statsY, cardWidth, 50 * scale, item, scale)
    })
  }

  getHeaderControlPositions(scale) {
    if (this.rightInset > 0) {
      return { soundX: 29 * scale, pauseX: 78 * scale }
    }
    return {
      soundX: this.width - 78 * scale,
      pauseX: this.width - 29 * scale
    }
  }

  drawGameplayHud(engine, settings, layout) {
    const scale = layout.scale
    const buttonRadius = 18 * scale
    const pauseX = this.width - this.rightInset - 22 * scale
    const soundX = pauseX - 44 * scale
    const controlsY = layout.controlY
    const canPause = engine.state === GAME_STATE.PLAYING || engine.state === GAME_STATE.REVIVING
    this.drawCircleButton(soundX, controlsY, buttonRadius, 'sound', settings.soundEnabled)
    this.drawCircleButton(pauseX, controlsY, buttonRadius, 'pause', canPause)
    this.addTarget('sound', {
      x: soundX - 22 * scale,
      y: controlsY - 22 * scale,
      width: 44 * scale,
      height: 44 * scale
    })
    if (canPause) {
      this.addTarget('pause', {
        x: pauseX - 22 * scale,
        y: controlsY - 22 * scale,
        width: 44 * scale,
        height: 44 * scale
      })
    }

    const left = 10 * scale
    const gap = 5 * scale
    const controlsLeft = soundX - 24 * scale
    const availableWidth = controlsLeft - 8 * scale - left
    const cardWidth = (availableWidth - gap * 2) / 3
    const scorePop = this.getScorePop(engine)
    const values = [
      { label: 'SCORE', value: String(engine.score), color: COLORS.coral, pop: scorePop },
      { label: 'BEST', value: String(engine.bestScore), color: COLORS.green, pop: 0 },
      { label: 'TIME', value: this.formatTime(engine.elapsedSeconds), color: COLORS.blue, pop: 0 }
    ]
    values.forEach((item, index) => {
      this.drawCompactStatCard(left + index * (cardWidth + gap), layout.statsY, cardWidth, item, scale)
    })
    this.drawLives(engine, layout)
    this.drawCoinCounter(engine, layout)
    this.drawActiveEffectCounter(engine, layout)
    this.drawComboCounter(engine, layout)
    if (engine.level === 'space') {
      const ctx = this.ctx
      const intro = engine.elapsedSeconds - engine.spaceStart < 2.3 && engine.state === GAME_STATE.PLAYING
      const text = intro ? 'STAGE 2  ·  SPACE' : 'S2'
      const x = intro ? this.width / 2 : this.width - 103 * scale
      const y = intro ? layout.statsY + 113 * scale : layout.statsY + 64 * scale
      ctx.save()
      ctx.font = '900 ' + (intro ? 20 : 14) * scale + 'px ' + BODY_FONT
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 4 * scale
      ctx.strokeStyle = COLORS.ink
      ctx.fillStyle = '#ffdc80'
      ctx.strokeText(text, x, y)
      ctx.fillText(text, x, y)
      ctx.restore()
    }
  }

  drawCoinCounter(engine, layout) {
    const ctx = this.ctx
    const scale = layout.scale
    const x = 10 * scale
    const y = layout.statsY + 51 * scale
    const width = 64 * scale
    const height = 26 * scale
    ctx.save()
    roundedRect(ctx, x, y, width, height, 8 * scale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2 * scale
    ctx.stroke()
    this.drawMiniCoin(x + 14 * scale, y + height / 2, 7 * scale)
    const value = String(engine.runCoins || 0)
    ctx.fillStyle = COLORS.ink
    ctx.font = `900 ${(value.length > 3 ? 12 : 15) * scale}px ${BODY_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(value, x + 27 * scale, y + height / 2 + 0.5 * scale, width - 30 * scale)
    ctx.restore()
  }

  drawActiveEffectCounter(engine, layout) {
    const effects = engine.activeEffects || {}
    const active = getPrimaryActiveEffect(effects)
    if (!active) return
    const { type, remaining } = active
    const ctx = this.ctx
    const scale = layout.scale
    const x = 80 * scale
    const y = layout.statsY + 51 * scale
    const width = 58 * scale
    const height = 26 * scale
    ctx.save()
    roundedRect(ctx, x, y, width, height, 8 * scale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2 * scale
    ctx.stroke()
    ctx.save()
    ctx.translate(x + 14 * scale, y + 12.5 * scale)
    const sprite = this.sprites[type]
    if (sprite) ctx.drawImage(sprite, -8 * scale, -8 * scale, 16 * scale, 16 * scale)
    else if (type === 'magnet') this.drawMagnetPickupGlyph(7 * scale, scale)
    else if (type === 'shield-bubble') this.drawShieldPickupGlyph(7 * scale, scale)
    else if (type === 'light-feather') this.drawFeatherPickupGlyph(7 * scale, scale)
    else this.drawHourglassPickupGlyph(7 * scale, scale)
    ctx.restore()
    ctx.fillStyle = COLORS.ink
    ctx.font = `900 ${14 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(type === 'shield-bubble' ? `${effects.shieldHits}` : `${Math.ceil(remaining)}s`, x + 27 * scale, y + height / 2 + 0.5 * scale)
    ctx.restore()
  }

  drawComboCounter(engine, layout) {
    if (!engine.comboMultiplier || engine.comboMultiplier <= 1 || !(engine.comboRemaining > 0)) return
    const ctx = this.ctx
    const scale = layout.scale
    const x = 145 * scale
    const y = layout.statsY + 51 * scale
    const width = 58 * scale
    const height = 26 * scale
    ctx.save()
    roundedRect(ctx, x, y, width, height, 8 * scale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2 * scale
    ctx.stroke()
    const spark = this.sprites['combo-spark']
    if (spark) ctx.drawImage(spark, x + 4 * scale, y + 4 * scale, 18 * scale, 18 * scale)
    else this.drawMiniCoin(x + 13 * scale, y + height / 2, 6 * scale)
    ctx.fillStyle = COLORS.coral
    ctx.font = `900 ${14 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(`x${engine.comboMultiplier}`, x + 25 * scale, y + height / 2 + 0.5 * scale)
    ctx.restore()
  }

  drawMiniCoin(x, y, radius) {
    const ctx = this.ctx
    ctx.save()
    ctx.fillStyle = COLORS.yellow
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = Math.max(1.4, radius * 0.25)
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    drawStarPath(ctx, x, y, radius * 0.52, radius * 0.23)
    ctx.fillStyle = '#ffe27a'
    ctx.fill()
    ctx.lineWidth = Math.max(1, radius * 0.16)
    ctx.stroke()
    ctx.restore()
  }

  drawLives(engine, layout) {
    const scale = layout.scale
    const spacing = 23 * scale
    const centerX = this.width - 45 * scale
    const y = layout.statsY + 64 * scale
    const lives = typeof engine.lives === 'number' ? engine.lives : 3
    for (let index = 0; index < 3; index += 1) {
      this.drawLifeEgg(centerX + (index - 1) * spacing, y, scale, index < lives)
    }
  }

  drawLifeEgg(x, y, scale, active) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = active ? COLORS.cream : 'rgba(255, 241, 210, 0.35)'
    ctx.strokeStyle = active ? COLORS.ink : 'rgba(23, 21, 18, 0.45)'
    ctx.lineWidth = 2 * scale
    ctx.beginPath()
    ctx.ellipse(0, 0, 7.5 * scale, 10.5 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    if (active) {
      ctx.fillStyle = COLORS.yellow
      ctx.beginPath()
      ctx.arc(-2 * scale, 2 * scale, 1.8 * scale, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.moveTo(-6 * scale, -1 * scale)
      ctx.lineTo(-2 * scale, 2 * scale)
      ctx.lineTo(1 * scale, -2 * scale)
      ctx.lineTo(6 * scale, 1 * scale)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawCompactStatCard(x, y, width, item, uiScale) {
    const ctx = this.ctx
    const height = 42 * uiScale
    const popScale = 1 + (item.pop || 0) * 0.28
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetY = 2.5 * uiScale
    ctx.shadowBlur = 0
    roundedRect(ctx, x, y, width, height, 8 * uiScale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 2.2 * uiScale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.ink
    ctx.font = `800 ${10 * uiScale}px ${BODY_FONT}`
    ctx.fillText(item.label, x + width / 2, y + 13 * uiScale)
    ctx.fillStyle = item.color
    const valueSize = item.label === 'TIME' ? 16 : 19
    ctx.font = `900 ${Math.round(valueSize * popScale * uiScale)}px ${BODY_FONT}`
    ctx.fillText(item.value, x + width / 2, y + 34 * uiScale, width - 5 * uiScale)
    ctx.restore()
  }

  drawGameBadge(layout) {
    const ctx = this.ctx
    const scale = layout.scale
    const width = 88 * scale
    const height = 23 * scale
    const x = this.width / 2 - width / 2
    const y = this.safeTop + 7 * scale
    ctx.save()
    roundedRect(ctx, x, y, width, height, 9 * scale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.lineWidth = 2.2 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.ink
    ctx.font = `800 ${12 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('BIRD CLUB', this.width / 2, y + height / 2 + 0.5 * scale)
    this.drawAccentTicks(x - 8 * scale, y + height / 2, -1, scale * 0.7)
    this.drawAccentTicks(x + width + 8 * scale, y + height / 2, 1, scale * 0.7)
    ctx.restore()
  }

  drawTitle(layout) {
    const ctx = this.ctx
    const scale = layout.scale
    const gap = 10 * scale
    let fontSize = 60 * scale
    ctx.save()
    ctx.textBaseline = 'alphabetic'
    ctx.lineJoin = 'round'
    ctx.textAlign = 'left'
    ctx.font = `900 ${fontSize}px ${BRAND_FONT}`
    let birdyWidth = ctx.measureText('BIRDY').width
    let hopWidth = ctx.measureText('HOP').width
    const maxWidth = this.width - 94 * scale
    if (birdyWidth + gap + hopWidth > maxWidth) {
      fontSize *= maxWidth / (birdyWidth + gap + hopWidth)
      ctx.font = `900 ${fontSize}px ${BRAND_FONT}`
      birdyWidth = ctx.measureText('BIRDY').width
      hopWidth = ctx.measureText('HOP').width
    }
    const startX = (this.width - birdyWidth - gap - hopWidth) / 2
    const hopX = startX + birdyWidth + gap
    ctx.lineWidth = 5.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.fillStyle = COLORS.yellow
    ctx.strokeText('BIRDY', startX, layout.titleY)
    ctx.fillText('BIRDY', startX, layout.titleY)
    ctx.fillStyle = COLORS.coral
    ctx.strokeText('HOP', hopX, layout.titleY)
    ctx.fillText('HOP', hopX, layout.titleY)

    const oCenterX = hopX + ctx.measureText('H').width + ctx.measureText('O').width / 2
    const oCenterY = layout.titleY - fontSize * 0.43
    ctx.beginPath()
    ctx.ellipse(oCenterX, oCenterY, fontSize * 0.15, fontSize * 0.25, 0, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.lineWidth = 2.5 * scale
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(oCenterX - fontSize * 0.13, oCenterY - fontSize * 0.04)
    ctx.lineTo(oCenterX - fontSize * 0.05, oCenterY + fontSize * 0.04)
    ctx.lineTo(oCenterX + fontSize * 0.02, oCenterY - fontSize * 0.05)
    ctx.lineTo(oCenterX + fontSize * 0.09, oCenterY + fontSize * 0.03)
    ctx.lineTo(oCenterX + fontSize * 0.14, oCenterY - fontSize * 0.02)
    ctx.stroke()
    ctx.restore()
  }

  formatTime(seconds) {
    const whole = Math.floor(seconds)
    const minutes = String(Math.floor(whole / 60)).padStart(2, '0')
    const remaining = String(whole % 60).padStart(2, '0')
    return `${minutes}:${remaining}`
  }

  getScorePop(engine) {
    if (engine.lastScoreElapsed < 0) return 0
    const timeSinceScore = engine.elapsedSeconds - engine.lastScoreElapsed
    if (timeSinceScore > 0.35) return 0
    return Math.sin((timeSinceScore / 0.35) * Math.PI)
  }

  drawStatCard(x, y, width, height, item, uiScale) {
    const ctx = this.ctx
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetY = 2.5 * uiScale
    ctx.shadowBlur = 0
    roundedRect(ctx, x, y, width, height, 9 * uiScale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 2.4 * uiScale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.ink
    ctx.font = `800 ${13 * uiScale}px ${BODY_FONT}`
    ctx.fillText(item.label, x + width / 2, y + 17 * uiScale)
    ctx.fillStyle = item.color
    const baseSize = item.label === 'TIME' ? 22 : 25
    const weight = item.label === 'TIME' ? '800' : '900'
    const popScale = 1 + (item.pop || 0) * 0.35
    ctx.font = `${weight} ${Math.round(baseSize * popScale * uiScale)}px ${BODY_FONT}`
    ctx.fillText(item.value, x + width / 2, y + 42 * uiScale)
    if (item.decoration === 'stars') {
      this.drawSmallStar(x + 13 * uiScale, y + 31 * uiScale, 7 * uiScale, COLORS.coral)
      this.drawSmallStar(x + width - 13 * uiScale, y + 31 * uiScale, 7 * uiScale, COLORS.coral)
    } else {
      this.drawAccentTicks(x + 12 * uiScale, y + 32 * uiScale, 1, uiScale * 0.55)
      this.drawAccentTicks(x + width - 12 * uiScale, y + 32 * uiScale, -1, uiScale * 0.55)
    }
    ctx.restore()
  }

  drawSmallStar(x, y, radius, color) {
    const ctx = this.ctx
    ctx.save()
    drawStarPath(ctx, x, y, radius, radius * 0.48)
    ctx.fillStyle = color
    ctx.fill()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = Math.max(1.5, radius * 0.24)
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()
  }

  drawAccentTicks(x, y, direction, scale) {
    const ctx = this.ctx
    const offset = 7 * scale
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(x, y - offset)
    ctx.lineTo(x + direction * 7 * scale, y - 12 * scale)
    ctx.moveTo(x, y)
    ctx.lineTo(x + direction * 9 * scale, y)
    ctx.moveTo(x, y + offset)
    ctx.lineTo(x + direction * 7 * scale, y + 12 * scale)
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2.5 * scale
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
  }

  drawCircleButton(x, y, radius, icon, enabled) {
    const ctx = this.ctx
    const scale = radius / 20
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetY = 3 * scale
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 2.6 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.strokeStyle = enabled ? COLORS.ink : '#928574'
    ctx.fillStyle = enabled ? COLORS.ink : '#928574'
    ctx.lineWidth = 3 * scale
    ctx.lineCap = 'round'

    if (icon === 'settings') {
      ctx.beginPath()
      ctx.arc(x, y, 6 * scale, 0, Math.PI * 2)
      ctx.stroke()
      for (let tooth = 0; tooth < 8; tooth += 1) {
        const angle = tooth * Math.PI / 4
        const inner = 8 * scale
        const outer = 11 * scale
        ctx.beginPath()
        ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner)
        ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer)
        ctx.stroke()
      }
    } else if (icon === 'music') {
      ctx.beginPath()
      ctx.moveTo(x + 4 * scale, y + 4 * scale)
      ctx.lineTo(x + 4 * scale, y - 10 * scale)
      ctx.lineTo(x + 10 * scale, y - 6 * scale)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(x - scale, y + 5 * scale, 6 * scale, 4.5 * scale, -0.45, 0, Math.PI * 2)
      ctx.fill()
    } else if (icon === 'shop') {
      roundedRect(ctx, x - 9 * scale, y - 5 * scale, 18 * scale, 14 * scale, 2 * scale)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, y - 5 * scale, 5 * scale, Math.PI, 0)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x - 5 * scale, y - 5 * scale)
      ctx.lineTo(x - 5 * scale, y + 9 * scale)
      ctx.moveTo(x + 5 * scale, y - 5 * scale)
      ctx.lineTo(x + 5 * scale, y + 9 * scale)
      ctx.stroke()
    } else if (icon === 'pause') {
      ctx.fillRect(x - 6 * scale, y - 8 * scale, 4 * scale, 16 * scale)
      ctx.fillRect(x + 3 * scale, y - 8 * scale, 4 * scale, 16 * scale)
    } else {
      ctx.beginPath()
      ctx.moveTo(x - 8 * scale, y - 4 * scale)
      ctx.lineTo(x - 3 * scale, y - 4 * scale)
      ctx.lineTo(x + 3 * scale, y - 9 * scale)
      ctx.lineTo(x + 3 * scale, y + 9 * scale)
      ctx.lineTo(x - 3 * scale, y + 4 * scale)
      ctx.lineTo(x - 8 * scale, y + 4 * scale)
      ctx.closePath()
      ctx.fill()
      if (enabled) {
        ctx.beginPath()
        ctx.arc(x + 4 * scale, y, 7 * scale, -0.8, 0.8)
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.moveTo(x - 10 * scale, y - 10 * scale)
        ctx.lineTo(x + 10 * scale, y + 10 * scale)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  drawPlayField(engine, layout, settings) {
    const ctx = this.ctx
    const scale = layout.scale
    const x = layout.fullscreen ? 0 : 15 * scale
    const y = layout.playTop
    const width = layout.fullscreen ? this.width : this.width - x * 2
    const height = layout.playBottom - layout.playTop
    ctx.save()
    if (layout.fullscreen) {
      ctx.beginPath()
      ctx.rect(x, y, width, height)
    } else {
      roundedRect(ctx, x, y, width, height, 28 * scale)
    }
    ctx.clip()
    const field = { x, y, width, height }
    const ready = engine.state === GAME_STATE.READY
    const t = ready ? this.menuTime : engine.elapsedSeconds
    const space = engine.level === 'space'
    const blend = engine.transitionRemaining ? 1 - engine.transitionRemaining / SPACE.transition : 0
    const ease = blend * blend * (3 - 2 * blend)
    if (space) {
      scenery.cosmos(ctx, width, height, t, this.texture)
      scenery.rocks(ctx, engine.meteorGates, this.sprites, t, width)
    } else {
      scenery.sky(ctx, field, t, ready)
      this.clouds.forEach((cloud) => {
        const p = this.getCloudPosition(cloud, field, t, scale)
        this.drawCloud(p.x, p.y, cloud.scale * scale, cloud.alpha * 0.73)
      })
      this.drawBottomClouds(layout)
    }
    if (!ready) {
      for (const pickup of engine.pickups || []) {
        if (pickup.x < width + 42) this.drawPickup(pickup, layout, t, engine.config)
      }
      for (const obstacle of engine.obstacles) {
        if (obstacle.x < width + 48) this.drawObstacle(obstacle, layout, t)
      }
      for (const trap of engine.traps || []) this.drawTrap(trap, layout, t)
    }
    if (blend) {
      ctx.save()
      ctx.globalAlpha = ease
      ctx.translate((1 - ease) * width * 0.45, 0)
      scenery.cosmos(ctx, width, height, t, this.texture)
      ctx.restore()
    }
    if (ready) {
      const bx = this.width / 2
      const by = y + height * 0.276 + Math.sin(t * 3) * 5 * scale
      const heroScale = Math.min(2.45 * scale, height / 285)
      for (let i = 0; i < 5; i++) {
        const a = 2 * Math.PI * i / 5 + 0.3
        scenery.sparkle(ctx, bx + Math.cos(a) * 58 * heroScale, by + Math.sin(a) * 35 * heroScale,
          (6 + 2 * Math.sin(t * 3 + i)) * scale, '#fff9d8')
      }
      this.drawBird({ x: bx, y: by, rotation: -0.08 + Math.sin(t * 3) * 0.04 }, t % 1.05, 0,
        GAME_STATE.READY, heroScale, settings.selectedSkin)
    } else if (engine.state === GAME_STATE.REVIVING ||
        (engine.state === GAME_STATE.PAUSED && engine.resumeState === GAME_STATE.REVIVING)) {
      this.drawReviveAnimation(engine, layout, settings.selectedSkin)
    } else {
      if (engine.activeEffects && engine.activeEffects.magnetRemaining > 0) this.drawMagnetAura(engine.bird, layout, t)
      this.drawActiveEffectAura(engine, layout, t)
      const bird = blend ? { ...engine.bird, y: engine.bird.y * (1 - ease) + height / 2 * ease } : engine.bird
      if (space || blend) {
        for (let i = 1; i <= 4; i++) {
          scenery.sparkle(ctx, bird.x - 25 - i * 13, bird.y + Math.sin(t * 9 - i) * 7,
            6 - i, i % 2 ? '#86eaff' : '#ffdf95')
        }
      }
      this.drawBird(bird, t, engine.lastFlapElapsed, engine.state,
        getBirdRadiusMultiplier(engine.activeEffects, engine.config), settings.selectedSkin)
    }
    ctx.restore()

    if (!layout.fullscreen) {
      ctx.save()
      roundedRect(ctx, x, y, width, height, 28 * scale)
      ctx.lineWidth = 3.4 * scale
      ctx.strokeStyle = COLORS.ink
      ctx.stroke()
      ctx.restore()
    }
  }

  getCloudPosition(cloud, field, elapsedSeconds, uiScale) {
    const elapsed = Math.max(0, elapsedSeconds || 0)
    const visualScale = cloud.scale * uiScale
    const margin = 42 * visualScale
    const span = field.width + margin * 2
    const initialX = cloud.x * field.width
    const rawX = initialX - elapsed * cloud.speed * uiScale
    const wrappedX = ((rawX + margin) % span + span) % span
    return {
      x: field.x - margin + wrappedX,
      y: field.y + cloud.y * field.height + Math.sin(elapsed * cloud.bobSpeed + cloud.phase) * cloud.bob * uiScale
    }
  }

  drawCloud(x, y, scale, alpha) {
    const ctx = this.ctx
    ctx.save()
    ctx.globalAlpha = typeof alpha === 'number' ? alpha : 1
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.beginPath()
    ctx.moveTo(-31, 14)
    ctx.bezierCurveTo(-37, 6, -31, -4, -21, -5)
    ctx.bezierCurveTo(-20, -17, -8, -22, 2, -14)
    ctx.bezierCurveTo(10, -18, 19, -11, 19, -3)
    ctx.bezierCurveTo(31, -2, 36, 9, 29, 16)
    ctx.quadraticCurveTo(0, 23, -31, 14)
    ctx.closePath()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 4
    ctx.shadowOffsetY = 5
    ctx.shadowBlur = 0
    ctx.fillStyle = COLORS.white
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 2.6
    ctx.strokeStyle = '#369dc7'
    ctx.stroke()
    ctx.restore()
  }

  drawBottomClouds(layout) {
    const ctx = this.ctx
    const y = layout.playBottom
    const scale = layout.scale
    const edge = layout.fullscreen ? 0 : 15 * scale
    ctx.save()
    ctx.fillStyle = COLORS.white
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2.8 * scale
    ctx.beginPath()
    ctx.moveTo(edge, y)
    ctx.lineTo(edge, y - 45 * scale)
    ctx.bezierCurveTo(edge + 4 * scale, y - 62 * scale, edge + 27 * scale, y - 68 * scale, edge + 38 * scale, y - 51 * scale)
    ctx.bezierCurveTo(edge + 55 * scale, y - 57 * scale, edge + 72 * scale, y - 44 * scale, edge + 70 * scale, y - 29 * scale)
    ctx.bezierCurveTo(edge + 88 * scale, y - 37 * scale, edge + 105 * scale, y - 23 * scale, edge + 101 * scale, y - 9 * scale)
    ctx.bezierCurveTo(edge + 119 * scale, y - 18 * scale, edge + 137 * scale, y - 8 * scale, edge + 140 * scale, y)
    ctx.lineTo(edge + 140 * scale, y)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(this.width - edge - 145 * scale, y)
    ctx.bezierCurveTo(this.width - edge - 139 * scale, y - 18 * scale, this.width - edge - 118 * scale, y - 24 * scale, this.width - edge - 105 * scale, y - 10 * scale)
    ctx.bezierCurveTo(this.width - edge - 110 * scale, y - 35 * scale, this.width - edge - 78 * scale, y - 51 * scale, this.width - edge - 61 * scale, y - 31 * scale)
    ctx.bezierCurveTo(this.width - edge - 55 * scale, y - 57 * scale, this.width - edge - 25 * scale, y - 68 * scale, this.width - edge - 10 * scale, y - 49 * scale)
    ctx.bezierCurveTo(this.width - edge + 2 * scale, y - 43 * scale, this.width - edge + 4 * scale, y - 18 * scale, this.width - edge, y)
    ctx.lineTo(this.width - edge, y)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  drawPickup(pickup, layout, elapsedSeconds, config) {
    if (!pickup || !PICKUP_SPRITE_TYPES.includes(pickup.type)) return
    const ctx = this.ctx
    const scale = layout.scale
    const duration = pickup.type === 'coin'
      ? (config && config.coinCollectDuration) || 0.32
      : (config && config.itemCollectDuration) || 0.42
    const progress = pickup.collected ? Math.min(1, pickup.collectElapsed / duration) : 0
    const phase = pickup.phase || 0
    const isShield = pickup.type === 'shield-bubble'
    const isFeather = pickup.type === 'light-feather'
    const isHourglass = pickup.type === 'hourglass'
    const bobAmplitude = isShield ? 4.2 : isFeather ? 4.8 : isHourglass ? 3.6 : 2.8
    const pulseAmplitude = isShield ? 0.085 : isFeather ? 0.065 : isHourglass ? 0.055 : 0.04
    const rotationAmplitude = isFeather ? 0.16 : isHourglass ? 0.1 : isShield ? 0.045 : 0.08
    const bob = pickup.collected ? -progress * 18 * scale : Math.sin(elapsedSeconds * 5 + phase) * bobAmplitude * scale
    const pulse = pickup.collected ? 1 + progress * 0.45 : 1 + Math.sin(elapsedSeconds * 4 + phase) * pulseAmplitude
    const radius = pickup.radius * scale

    ctx.save()
    ctx.translate(pickup.x, pickup.y + bob)
    ctx.rotate(Math.sin(elapsedSeconds * 3.2 + phase) * rotationAmplitude)
    ctx.scale(pulse, pulse)
    ctx.globalAlpha = pickup.collected ? 1 - progress : 1

    const sprite = this.sprites[pickup.type]
    if (!pickup.collected) this.drawPickupMotionAccent(pickup.type, radius, elapsedSeconds, phase, scale)
    if (sprite && pickup.type !== 'coin') {
      ctx.drawImage(sprite, -radius, -radius, radius * 2, radius * 2)
    } else if (pickup.type === 'coin') this.drawCoinPickupGlyph(radius, scale)
    else if (pickup.type === 'goldenEgg') this.drawGoldenEggPickupGlyph(radius, scale)
    else if (pickup.type === 'magnet') this.drawMagnetPickupGlyph(radius, scale)
    else if (pickup.type === 'shield-bubble') this.drawShieldPickupGlyph(radius, scale)
    else if (pickup.type === 'light-feather') this.drawFeatherPickupGlyph(radius, scale)
    else if (pickup.type === 'hourglass') this.drawHourglassPickupGlyph(radius, scale)
    else this.drawSpecialPickupFallback(pickup.type, radius, scale)

    if (pickup.collected) this.drawPickupBurst(radius, progress, scale)
    ctx.restore()
  }

  drawPickupMotionAccent(type, radius, elapsedSeconds, phase, scale) {
    const ctx = this.ctx
    const cycle = elapsedSeconds * 4.6 + phase
    ctx.save()
    ctx.lineCap = 'round'
    if (type === 'shield-bubble') {
      const expansion = (Math.sin(cycle) + 1) / 2
      ctx.strokeStyle = COLORS.white
      ctx.globalAlpha = 0.48 - expansion * 0.18
      ctx.lineWidth = 1.5 * scale
      ctx.beginPath()
      ctx.arc(0, 0, radius * (1.14 + expansion * 0.16), -0.35, Math.PI * 1.3)
      ctx.stroke()
      ctx.strokeStyle = COLORS.blue
      ctx.globalAlpha = 0.42 + expansion * 0.18
      ctx.beginPath()
      ctx.arc(0, 0, radius * (1.3 + expansion * 0.18), Math.PI * 0.72, Math.PI * 1.75)
      ctx.stroke()
    } else if (type === 'light-feather') {
      ctx.strokeStyle = COLORS.white
      ctx.globalAlpha = 0.48
      ctx.lineWidth = 1.6 * scale
      for (let index = 0; index < 3; index += 1) {
        const distance = radius * (1.05 + index * 0.22) + ((cycle + index * 0.35) % 1) * radius * 0.12
        ctx.beginPath()
        ctx.moveTo(-distance, radius * (0.22 + index * 0.14))
        ctx.lineTo(-distance - radius * 0.32, radius * (0.28 + index * 0.14))
        ctx.stroke()
      }
    } else if (type === 'hourglass') {
      ctx.fillStyle = COLORS.yellow
      ctx.globalAlpha = 0.65
      for (let index = 0; index < 3; index += 1) {
        const drop = (cycle * 1.35 + index * 0.31) % 1
        ctx.beginPath()
        ctx.arc(radius * 0.45, -radius * 0.58 + drop * radius * 1.15, Math.max(1.1, 1.65 * scale), 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (type === 'magnet') {
      ctx.strokeStyle = COLORS.skySoft
      ctx.globalAlpha = 0.46
      ctx.lineWidth = 1.4 * scale
      ctx.beginPath()
      ctx.arc(0, 0, radius * 1.25, cycle, cycle + Math.PI * 0.72)
      ctx.stroke()
    } else if (type === 'ghost-mask' || type === 'shrink-moon') {
      ctx.strokeStyle = type === 'ghost-mask' ? COLORS.white : COLORS.yellow
      ctx.globalAlpha = 0.45
      ctx.lineWidth = 1.4 * scale
      ctx.setLineDash([3 * scale, 3 * scale])
      ctx.beginPath()
      ctx.arc(0, 0, radius * (1.18 + Math.sin(cycle) * 0.08), 0, Math.PI * 2)
      ctx.stroke()
    } else if (type === 'portal' || type === 'rainbow-ring') {
      ctx.strokeStyle = type === 'portal' ? COLORS.blue : COLORS.coral
      ctx.globalAlpha = 0.48
      ctx.lineWidth = 1.6 * scale
      ctx.beginPath()
      ctx.arc(0, 0, radius * 1.25, cycle, cycle + Math.PI * 1.35)
      ctx.stroke()
    } else if (type === 'lightning') {
      ctx.strokeStyle = COLORS.yellow
      ctx.globalAlpha = 0.55
      ctx.lineWidth = 1.7 * scale
      ctx.beginPath()
      ctx.moveTo(-radius * 0.75, -radius * 0.1)
      ctx.lineTo(-radius * 0.25, -radius * 0.42)
      ctx.lineTo(radius * 0.08, -radius * 0.06)
      ctx.lineTo(radius * 0.62, -radius * 0.42)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawCoinPickupGlyph(radius, scale) {
    const ctx = this.ctx
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 2.5 * scale
    ctx.shadowOffsetY = 3 * scale
    ctx.shadowBlur = 0
    ctx.fillStyle = COLORS.yellow
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2.2 * scale
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.shadowColor = 'transparent'

    ctx.strokeStyle = '#b67912'
    ctx.lineWidth = 1.35 * scale
    ctx.beginPath()
    ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2)
    ctx.stroke()

    drawStarPath(ctx, 0, 0, radius * 0.52, radius * 0.23)
    ctx.fillStyle = '#ffe27a'
    ctx.fill()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.25 * scale
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255,255,255,0.88)'
    ctx.lineWidth = 1.8 * scale
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(-radius * 0.12, -radius * 0.1, radius * 0.58, Math.PI * 1.05, Math.PI * 1.52)
    ctx.stroke()
  }

  drawGoldenEggPickupGlyph(radius, scale) {
    const ctx = this.ctx
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 3 * scale
    ctx.shadowOffsetY = 4 * scale
    ctx.shadowBlur = 0
    ctx.fillStyle = COLORS.yellow
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2.4 * scale
    ctx.beginPath()
    ctx.moveTo(0, -radius)
    ctx.bezierCurveTo(radius * 0.72, -radius * 0.8, radius * 0.86, radius * 0.46, 0, radius)
    ctx.bezierCurveTo(-radius * 0.86, radius * 0.46, -radius * 0.72, -radius * 0.8, 0, -radius)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = '#e6a817'
    ;[
      { x: -0.32, y: 0.24, r: 0.18 },
      { x: 0.35, y: 0.42, r: 0.23 },
      { x: 0.24, y: -0.28, r: 0.12 }
    ].forEach((spot) => {
      ctx.beginPath()
      ctx.arc(spot.x * radius, spot.y * radius, spot.r * radius, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.strokeStyle = 'rgba(255,255,255,0.86)'
    ctx.lineWidth = 2 * scale
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-radius * 0.35, -radius * 0.48)
    ctx.quadraticCurveTo(-radius * 0.5, -radius * 0.05, -radius * 0.42, radius * 0.18)
    ctx.stroke()
    drawStarPath(ctx, radius * 0.72, -radius * 0.72, radius * 0.28, radius * 0.1)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.2 * scale
    ctx.stroke()
  }

  drawMagnetPickupGlyph(radius, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 3 * scale
    ctx.shadowOffsetY = 4 * scale
    ctx.shadowBlur = 0
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = radius * 0.72
    ctx.lineCap = 'butt'
    ctx.beginPath()
    ctx.moveTo(-radius * 0.62, -radius * 0.55)
    ctx.lineTo(-radius * 0.62, 0)
    ctx.bezierCurveTo(-radius * 0.62, radius * 0.82, radius * 0.62, radius * 0.82, radius * 0.62, 0)
    ctx.lineTo(radius * 0.62, -radius * 0.55)
    ctx.stroke()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = COLORS.coral
    ctx.lineWidth = radius * 0.48
    ctx.stroke()
    ctx.fillStyle = COLORS.cream
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.7 * scale
    ;[-1, 1].forEach((direction) => {
      const x = direction * radius * 0.62
      roundedRect(ctx, x - radius * 0.27, -radius * 0.78, radius * 0.54, radius * 0.42, radius * 0.08)
      ctx.fill()
      ctx.stroke()
    })
    ctx.restore()
  }

  drawShieldPickupGlyph(radius, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 2 * scale
    ctx.shadowOffsetY = 3 * scale
    ctx.fillStyle = 'rgba(112, 203, 237, 0.76)'
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.9 * scale
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = COLORS.white
    ctx.lineWidth = 1.5 * scale
    ctx.beginPath()
    ctx.arc(-radius * 0.2, -radius * 0.18, radius * 0.62, Math.PI * 1.1, Math.PI * 1.7)
    ctx.stroke()
    drawStarPath(ctx, 0, 0, radius * 0.42, radius * 0.18)
    ctx.fillStyle = COLORS.yellow
    ctx.fill()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.1 * scale
    ctx.stroke()
    ctx.restore()
  }

  drawFeatherPickupGlyph(radius, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(-radius * 0.08, radius * 0.08)
    ctx.rotate(-0.42)
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 2 * scale
    ctx.shadowOffsetY = 3 * scale
    ctx.fillStyle = COLORS.blue
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.8 * scale
    ctx.beginPath()
    ctx.moveTo(-radius * 0.85, radius * 0.5)
    ctx.bezierCurveTo(-radius * 0.58, -radius * 0.72, radius * 0.34, -radius, radius * 0.9, -radius * 0.7)
    ctx.bezierCurveTo(radius * 0.72, radius * 0.08, radius * 0.08, radius * 0.62, -radius * 0.85, radius * 0.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = COLORS.yellow
    ctx.lineWidth = 1.25 * scale
    ctx.beginPath()
    ctx.moveTo(-radius * 0.72, radius * 0.42)
    ctx.lineTo(radius * 0.66, -radius * 0.72)
    ctx.stroke()
    ctx.restore()
  }

  drawHourglassPickupGlyph(radius, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 2 * scale
    ctx.shadowOffsetY = 3 * scale
    ctx.fillStyle = COLORS.cream
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.8 * scale
    roundedRect(ctx, -radius * 0.78, -radius, radius * 1.56, radius * 0.28, radius * 0.08)
    ctx.fill()
    ctx.stroke()
    roundedRect(ctx, -radius * 0.78, radius * 0.72, radius * 1.56, radius * 0.28, radius * 0.08)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-radius * 0.62, -radius * 0.7)
    ctx.quadraticCurveTo(radius * 0.52, -radius * 0.24, 0, 0)
    ctx.quadraticCurveTo(-radius * 0.52, radius * 0.24, radius * 0.62, radius * 0.7)
    ctx.lineTo(-radius * 0.62, radius * 0.7)
    ctx.quadraticCurveTo(radius * 0.52, radius * 0.24, 0, 0)
    ctx.quadraticCurveTo(-radius * 0.52, -radius * 0.24, radius * 0.62, -radius * 0.7)
    ctx.closePath()
    ctx.fillStyle = COLORS.coral
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  drawSpecialPickupFallback(type, radius, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2 * scale
    ctx.lineJoin = 'round'
    if (type === 'ghost-mask') {
      ctx.fillStyle = COLORS.cream
      ctx.beginPath()
      ctx.ellipse(0, 0, radius * 0.78, radius * 0.9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = COLORS.blue
      ;[-0.28, 0.28].forEach((x) => {
        ctx.beginPath()
        ctx.ellipse(x * radius, -radius * 0.06, radius * 0.15, radius * 0.22, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      })
    } else if (type === 'shrink-moon') {
      ctx.fillStyle = COLORS.yellow
      ctx.beginPath()
      ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = COLORS.sky
      ctx.beginPath()
      ctx.arc(radius * 0.36, -radius * 0.16, radius * 0.72, 0, Math.PI * 2)
      ctx.fill()
    } else if (type === 'updraft') {
      ctx.strokeStyle = COLORS.blue
      ctx.lineWidth = 2.5 * scale
      for (let index = 0; index < 3; index += 1) {
        const y = (index - 1) * radius * 0.34
        ctx.beginPath()
        ctx.moveTo(-radius * 0.7, y + radius * 0.16)
        ctx.bezierCurveTo(-radius * 0.15, y - radius * 0.35, radius * 0.15, y + radius * 0.35, radius * 0.72, y - radius * 0.14)
        ctx.stroke()
      }
    } else if (type === 'lightning') {
      ctx.fillStyle = COLORS.yellow
      ctx.beginPath()
      ctx.moveTo(radius * 0.08, -radius)
      ctx.lineTo(-radius * 0.58, radius * 0.04)
      ctx.lineTo(-radius * 0.05, radius * 0.04)
      ctx.lineTo(-radius * 0.2, radius)
      ctx.lineTo(radius * 0.62, -radius * 0.17)
      ctx.lineTo(radius * 0.15, -radius * 0.17)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    } else if (type === 'spring-shoe') {
      ctx.strokeStyle = COLORS.blue
      ctx.lineWidth = 2.5 * scale
      ctx.beginPath()
      ctx.moveTo(-radius * 0.55, -radius * 0.66)
      ctx.lineTo(radius * 0.44, -radius * 0.66)
      ctx.lineTo(radius * 0.54, radius * 0.02)
      ctx.lineTo(-radius * 0.38, radius * 0.14)
      ctx.closePath()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-radius * 0.45, radius * 0.3)
      ctx.lineTo(radius * 0.38, radius * 0.3)
      ctx.lineTo(-radius * 0.28, radius * 0.57)
      ctx.lineTo(radius * 0.48, radius * 0.57)
      ctx.lineTo(-radius * 0.18, radius * 0.84)
      ctx.stroke()
    } else if (type === 'double-star') {
      drawStarPath(ctx, -radius * 0.24, radius * 0.08, radius * 0.64, radius * 0.26)
      ctx.fillStyle = COLORS.yellow
      ctx.fill()
      ctx.stroke()
      drawStarPath(ctx, radius * 0.42, -radius * 0.4, radius * 0.38, radius * 0.16)
      ctx.fillStyle = COLORS.coral
      ctx.fill()
      ctx.stroke()
    } else if (type === 'portal' || type === 'rainbow-ring') {
      ctx.lineWidth = 3 * scale
      ctx.strokeStyle = type === 'portal' ? COLORS.blue : COLORS.coral
      ctx.beginPath()
      ctx.arc(0, 0, radius * 0.76, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = type === 'portal' ? COLORS.yellow : COLORS.blue
      ctx.beginPath()
      ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2)
      ctx.stroke()
    } else if (type === 'lucky-chest') {
      ctx.fillStyle = COLORS.cream
      roundedRect(ctx, -radius * 0.82, -radius * 0.1, radius * 1.64, radius * 0.76, radius * 0.12)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = COLORS.coral
      roundedRect(ctx, -radius * 0.78, -radius * 0.58, radius * 1.56, radius * 0.55, radius * 0.2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = COLORS.yellow
      roundedRect(ctx, -radius * 0.14, -radius * 0.08, radius * 0.28, radius * 0.46, radius * 0.08)
      ctx.fill()
      ctx.stroke()
    } else {
      ctx.fillStyle = COLORS.yellow
      ctx.beginPath()
      ctx.moveTo(-radius * 0.72, radius * 0.46)
      ctx.lineTo(-radius * 0.64, -radius * 0.44)
      ctx.lineTo(-radius * 0.25, -radius * 0.06)
      ctx.lineTo(0, -radius * 0.64)
      ctx.lineTo(radius * 0.28, -radius * 0.06)
      ctx.lineTo(radius * 0.68, -radius * 0.44)
      ctx.lineTo(radius * 0.78, radius * 0.46)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  drawPickupBurst(radius, progress, scale) {
    const ctx = this.ctx
    ctx.strokeStyle = COLORS.cream
    ctx.lineWidth = 2 * scale
    for (let index = 0; index < 4; index += 1) {
      const angle = Math.PI / 4 + index * Math.PI / 2
      const inner = radius * (1.15 + progress * 0.25)
      const outer = radius * (1.55 + progress * 0.45)
      ctx.beginPath()
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
      ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
      ctx.stroke()
    }
  }

  drawMagnetAura(bird, layout, elapsedSeconds) {
    const ctx = this.ctx
    const scale = layout.scale
    const pulse = (Math.sin(elapsedSeconds * 5) + 1) / 2
    ctx.save()
    ctx.translate(bird.x, bird.y)
    ctx.strokeStyle = COLORS.cream
    ctx.lineWidth = 2 * scale
    ctx.globalAlpha = 0.38 + pulse * 0.2
    ctx.beginPath()
    ctx.arc(0, 0, (32 + pulse * 5) * scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = COLORS.blue
    ctx.globalAlpha = 0.24 + (1 - pulse) * 0.16
    ctx.beginPath()
    ctx.arc(0, 0, (45 - pulse * 4) * scale, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  drawActiveEffectAura(engine, layout, elapsedSeconds) {
    const effects = engine.activeEffects || {}
    if (!engine.bird || engine.state === GAME_STATE.REVIVING) return
    const active = getPrimaryActiveEffect(effects)
    if (!active) return
    const ctx = this.ctx
    const scale = layout.scale
    const pulse = (Math.sin((elapsedSeconds || 0) * 5) + 1) / 2
    ctx.save()
    ctx.translate(engine.bird.x, engine.bird.y)
    ctx.lineWidth = 2 * scale
    ctx.globalAlpha = 0.55
    if (active.type === 'shield-bubble') {
      ctx.strokeStyle = COLORS.blue
      ctx.globalAlpha = 0.62 + pulse * 0.2
      ctx.beginPath()
      ctx.arc(0, 0, (35 + pulse * 3) * scale, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = COLORS.white
      ctx.globalAlpha = 0.42
      ctx.beginPath()
      ctx.arc(0, 0, (42 - pulse * 3) * scale, -0.45, Math.PI * 0.95)
      ctx.stroke()
    } else if (active.type === 'light-feather' || active.type === 'updraft') {
      ctx.strokeStyle = COLORS.white
      for (let index = 0; index < 3; index += 1) {
        ctx.beginPath()
        ctx.moveTo((index - 1) * 10 * scale, 18 * scale)
        ctx.lineTo((index - 1) * 10 * scale - 8 * scale, 28 * scale)
        ctx.stroke()
      }
    } else if (active.type === 'hourglass') {
      ctx.strokeStyle = COLORS.yellow
      ctx.beginPath()
      ctx.arc(0, 0, 31 * scale, 0, Math.PI * 2)
      ctx.stroke()
    } else if (active.type === 'ghost-mask') {
      ctx.strokeStyle = COLORS.white
      ctx.globalAlpha = 0.6
      ctx.setLineDash([5 * scale, 4 * scale])
      ctx.beginPath()
      ctx.arc(0, 0, 34 * scale, elapsedSeconds * 2, elapsedSeconds * 2 + Math.PI * 1.55)
      ctx.stroke()
    } else if (active.type === 'lightning') {
      ctx.strokeStyle = COLORS.yellow
      ctx.globalAlpha = 0.75
      ctx.beginPath()
      ctx.moveTo(-24 * scale, -22 * scale)
      ctx.lineTo(-4 * scale, -4 * scale)
      ctx.lineTo(-12 * scale, 4 * scale)
      ctx.lineTo(23 * scale, 23 * scale)
      ctx.stroke()
    } else {
      ctx.strokeStyle = active.type === 'rainbow-ring' ? COLORS.coral : COLORS.blue
      ctx.globalAlpha = 0.65
      ctx.beginPath()
      ctx.arc(0, 0, 33 * scale, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawTrap(trap, layout, elapsedSeconds) {
    const geometry = getTrapGeometry(trap)
    if (!geometry) return
    const ctx = this.ctx
    const scale = layout.scale
    const pulse = (Math.sin((elapsedSeconds || 0) * 8 + (trap.phase || 0) * Math.PI * 2) + 1) / 2
    const sprite = this.sprites[trap.type]
    ctx.save()
    if (trap.disabled) ctx.globalAlpha = 0.28
    if (sprite) {
      this.drawTrapSprite(sprite, trap, geometry, scale, elapsedSeconds)
      if (trap.state === 'warning') this.drawTrapWarningOutline(geometry, scale, pulse, trap)
      ctx.restore()
      return
    }
    if (trap.state === 'warning') {
      this.drawTrapWarningOutline(geometry, scale, pulse, trap)
      ctx.restore()
      return
    }
    ctx.globalAlpha = trap.state === 'cooldown' ? 0.3 : 1
    ctx.strokeStyle = COLORS.ink
    ctx.fillStyle = trap.type === 'electric-gate' ? COLORS.blue : COLORS.coral
    ctx.lineWidth = 2.4 * scale
    if (geometry.shape === 'circle') {
      if (trap.type === 'headwind-cloud') this.drawHeadwindFallback(trap, geometry, scale, elapsedSeconds)
      else if (trap.type === 'pendulum-ball') this.drawPendulumFallback(trap, geometry, scale)
      else if (trap.type === 'falling-boulder') this.drawBoulderFallback(trap, geometry, scale, elapsedSeconds)
      else this.drawWindmillFallback(trap, geometry, scale)
    } else if (geometry.height > 0) {
      roundedRect(ctx, geometry.x, geometry.y, geometry.width, geometry.height, 3 * scale)
      ctx.fill()
      ctx.stroke()
      if (trap.type === 'electric-gate') this.drawElectricArc(trap, geometry, elapsedSeconds, scale)
    }
    ctx.restore()
  }

  drawTrapWarningOutline(geometry, scale, pulse, trap) {
    const ctx = this.ctx
    ctx.strokeStyle = COLORS.yellow
    ctx.globalAlpha = 0.5 + pulse * 0.35
    ctx.lineWidth = 2 * scale
    ctx.setLineDash([5 * scale, 4 * scale])
    ctx.beginPath()
    if (geometry.shape === 'circle') {
      ctx.arc(geometry.x, geometry.y, geometry.radius + 6 * scale, 0, Math.PI * 2)
    } else {
      ctx.rect(geometry.x - 4 * scale, geometry.y, geometry.width + 8 * scale, Math.max(18 * scale, geometry.height))
    }
    ctx.stroke()
    if (trap && trap.type === 'falling-boulder' && typeof trap.impactY === 'number') {
      ctx.globalAlpha = 0.45 + pulse * 0.35
      ctx.setLineDash([3 * scale, 5 * scale])
      ctx.beginPath()
      ctx.moveTo(trap.x, Math.min(trap.startY, trap.impactY))
      ctx.lineTo(trap.x, Math.max(trap.startY, trap.impactY))
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(trap.x, trap.impactY, geometry.radius + 8 * scale + pulse * 3 * scale, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (trap && trap.type === 'pendulum-ball' && geometry.anchorX !== undefined) {
      ctx.globalAlpha = 0.5 + pulse * 0.3
      ctx.setLineDash([3 * scale, 4 * scale])
      ctx.beginPath()
      ctx.moveTo(geometry.anchorX, geometry.anchorY)
      ctx.lineTo(geometry.x, geometry.y)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }

  drawTrapSprite(sprite, trap, geometry, scale, elapsedSeconds) {
    const ctx = this.ctx
    const elapsed = elapsedSeconds || 0
    ctx.globalAlpha = trap.state === 'warning' ? 0.48 : trap.state === 'cooldown' ? 0.3 : 1
    if (trap.type === 'windmill') {
      const size = 58 * scale
      const sway = Math.sin(elapsed * 9 + (trap.phase || 0) * Math.PI * 2) * 1.2 * scale
      ctx.save()
      ctx.translate(geometry.x, geometry.y + sway)
      ctx.rotate(trap.angle || 0)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      ctx.restore()
      return
    }
    if (trap.type === 'headwind-cloud') {
      const size = 96 * scale
      const sway = Math.sin(elapsed * 4 + (trap.phase || 0) * Math.PI * 2) * 4 * scale
      ctx.save()
      ctx.translate(geometry.x + sway, geometry.y)
      ctx.scale(1 + Math.sin(elapsed * 5) * 0.035, 1 - Math.sin(elapsed * 5) * 0.035)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      this.drawHeadwindLines(0, 0, scale, elapsed, trap.phase)
      ctx.restore()
      return
    }
    if (trap.type === 'pendulum-ball') {
      const size = 64 * scale
      ctx.save()
      ctx.strokeStyle = COLORS.ink
      ctx.lineWidth = 2 * scale
      ctx.globalAlpha = trap.state === 'warning' ? 0.45 : 0.85
      ctx.setLineDash([4 * scale, 3 * scale])
      ctx.beginPath()
      ctx.moveTo(geometry.anchorX, geometry.anchorY)
      ctx.lineTo(geometry.x, geometry.y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.translate(geometry.x, geometry.y)
      ctx.rotate(Math.sin(trap.angle || 0) * 0.12)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      ctx.restore()
      return
    }
    if (trap.type === 'falling-boulder') {
      const size = 64 * scale
      const rotation = (trap.stateElapsed || 0) * 3.5 * (trap.side === 'top' ? 1 : -1)
      ctx.save()
      ctx.translate(geometry.x, geometry.y)
      ctx.rotate(rotation)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      if (trap.state === 'active' && geometry.progress >= 1) this.drawImpactDust(0, size * 0.42, scale, elapsed)
      ctx.restore()
      return
    }
    if (trap.type === 'electric-gate') {
      const verticalLength = geometry.height
      const horizontalSize = 50 * scale
      ctx.save()
      ctx.translate(geometry.x + geometry.width / 2, geometry.y + geometry.height / 2)
      ctx.rotate(Math.PI / 2)
      ctx.drawImage(sprite, -verticalLength / 2, -horizontalSize / 2, verticalLength, horizontalSize)
      ctx.restore()
      this.drawElectricArc(trap, geometry, elapsed, scale)
      return
    }
    const size = 74 * scale
    const warningShake = trap.state === 'warning' ? Math.sin(elapsed * 28 + (trap.phase || 0) * Math.PI * 2) * 1.25 * scale : 0
    const extensionBounce = trap.state === 'active' ? Math.sin(Math.min(trap.stateElapsed || 0, 0.18) * 28) * 1.4 * scale : 0
    ctx.save()
    ctx.translate(trap.x + warningShake, geometry.y + geometry.height / 2 + extensionBounce)
    ctx.scale(1, trap.side === 'top' ? -1 : 1)
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
    ctx.restore()
  }

  drawWindmillFallback(trap, geometry, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(geometry.x, geometry.y)
    ctx.rotate(trap.angle || 0)
    ctx.beginPath()
    ctx.arc(0, 0, geometry.radius * 0.38, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.ink
    ctx.fill()
    for (let index = 0; index < 4; index += 1) {
      ctx.save()
      ctx.rotate(index * Math.PI / 2)
      ctx.fillStyle = COLORS.coral
      ctx.beginPath()
      ctx.moveTo(0, -4 * scale)
      ctx.lineTo(geometry.radius, -6 * scale)
      ctx.lineTo(geometry.radius * 0.72, 6 * scale)
      ctx.lineTo(0, 4 * scale)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }

  drawHeadwindFallback(trap, geometry, scale, elapsedSeconds) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(geometry.x, geometry.y)
    this.drawCloud(0, 0, 0.92 * scale, 0.9)
    this.drawHeadwindLines(0, 0, scale, elapsedSeconds, trap.phase)
    ctx.restore()
  }

  drawHeadwindLines(x, y, scale, elapsedSeconds, phase) {
    const ctx = this.ctx
    const offset = ((elapsedSeconds * 34 + (phase || 0) * 30) % 28) * scale
    ctx.save()
    ctx.strokeStyle = COLORS.blue
    ctx.lineWidth = 2.2 * scale
    ctx.lineCap = 'round'
    ctx.globalAlpha = 0.7
    for (let index = 0; index < 3; index += 1) {
      const lineY = y + (index - 1) * 12 * scale
      ctx.beginPath()
      ctx.moveTo(x + 18 * scale - offset, lineY)
      ctx.quadraticCurveTo(x + 4 * scale - offset, lineY - 4 * scale, x - 18 * scale - offset, lineY)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawPendulumFallback(trap, geometry, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2 * scale
    ctx.beginPath()
    ctx.moveTo(geometry.anchorX, geometry.anchorY)
    ctx.lineTo(geometry.x, geometry.y)
    ctx.stroke()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.arc(geometry.x, geometry.y, geometry.radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.yellow
    ctx.beginPath()
    ctx.arc(geometry.x - geometry.radius * 0.25, geometry.y - geometry.radius * 0.25, geometry.radius * 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  drawBoulderFallback(trap, geometry, scale, elapsedSeconds) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(geometry.x, geometry.y)
    ctx.rotate((elapsedSeconds || 0) * 3.5 * (trap.side === 'top' ? 1 : -1))
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.arc(0, 0, geometry.radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.cream
    ctx.beginPath()
    ctx.arc(-geometry.radius * 0.3, -geometry.radius * 0.2, geometry.radius * 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    if (trap.state === 'active' && geometry.progress >= 1) this.drawImpactDust(geometry.x, geometry.y + geometry.radius, scale, elapsedSeconds)
  }

  drawImpactDust(x, y, scale, elapsedSeconds) {
    const ctx = this.ctx
    const pulse = (Math.sin((elapsedSeconds || 0) * 15) + 1) / 2
    ctx.save()
    ctx.strokeStyle = COLORS.yellow
    ctx.lineWidth = 2 * scale
    ctx.globalAlpha = 0.45 + pulse * 0.35
    for (let index = 0; index < 4; index += 1) {
      const direction = index % 2 === 0 ? -1 : 1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + direction * (10 + index * 5) * scale, y - (5 + index * 2) * scale)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawElectricArc(trap, geometry, elapsedSeconds, scale) {
    const ctx = this.ctx
    const elapsed = elapsedSeconds || 0
    const centerX = geometry.x + geometry.width / 2
    const top = geometry.y + 6 * scale
    const bottom = geometry.y + geometry.height - 6 * scale
    const phase = elapsed * 22 + (trap.phase || 0) * Math.PI * 2
    const active = trap.state === 'active'
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    if (!active) {
      const flicker = 0.28 + (Math.sin(phase * 0.55) + 1) * 0.13
      ctx.strokeStyle = COLORS.yellow
      ctx.globalAlpha = trap.state === 'warning' ? flicker : 0.18
      ctx.lineWidth = 1.7 * scale
      ctx.setLineDash([4 * scale, 4 * scale])
      ctx.beginPath()
      ctx.moveTo(centerX, top)
      ctx.lineTo(centerX, bottom)
      ctx.stroke()
      ctx.restore()
      return
    }

    const drawBolt = (strokeStyle, lineWidth, alpha, offset) => {
      const segments = 8
      const step = (bottom - top) / segments
      ctx.strokeStyle = strokeStyle
      ctx.lineWidth = lineWidth
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.moveTo(centerX, top)
      for (let index = 1; index < segments; index += 1) {
        const direction = index % 2 === 0 ? -1 : 1
        const wobble = Math.sin(phase + index * 1.8 + offset) * 1.7 * scale
        ctx.lineTo(centerX + direction * 5.2 * scale + wobble, top + step * index)
      }
      ctx.lineTo(centerX, bottom)
      ctx.stroke()
    }
    drawBolt(COLORS.white, 4.2 * scale, 0.72, 0)
    drawBolt(COLORS.blue, 2.15 * scale, 1, 0.8)
    ctx.fillStyle = COLORS.yellow
    ctx.globalAlpha = 0.72 + Math.sin(phase) * 0.2
    for (let index = 0; index < 2; index += 1) {
      const y = top + (index + 1) * (bottom - top) / 3
      ctx.beginPath()
      ctx.arc(centerX + Math.sin(phase + index * 2) * 6 * scale, y, 1.7 * scale, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  drawObstacle(obstacle, layout, elapsedSeconds) {
    const ctx = this.ctx
    const scale = layout.scale
    const capHeight = 21 * scale
    const capOverhang = 4 * scale
    const gapTop = obstacle.gapY - obstacle.gapHeight / 2
    const gapBottom = obstacle.gapY + obstacle.gapHeight / 2
    const solidRects = getObstacleSolidRects(obstacle, { top: layout.playTop, bottom: layout.playBottom })
    const topRects = solidRects.filter((rect) => rect.section === 'top')
    const bottomRects = solidRects.filter((rect) => rect.section === 'bottom')
    const drawBody = (rect) => {
      ctx.fillStyle = COLORS.mint
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
      ctx.shadowColor = 'transparent'
      ctx.fillStyle = '#5dbba0'
      ctx.fillRect(rect.x + rect.width - 11, rect.y, 11, rect.height)
      ctx.fillStyle = '#ccf2bf'
      ctx.fillRect(rect.x + 3, rect.y, 5, rect.height)
      ctx.strokeRect(rect.x, rect.y, rect.width, rect.height)
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.lineWidth = 2 * scale
      ctx.beginPath()
      ctx.moveTo(rect.x + rect.width * 0.24, rect.y)
      ctx.lineTo(rect.x + rect.width * 0.24, rect.y + rect.height)
      ctx.stroke()
      ctx.shadowColor = COLORS.shadow
      ctx.strokeStyle = COLORS.ink
      ctx.lineWidth = 2.8 * scale
    }
    ctx.save()
    ctx.fillStyle = COLORS.mint
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2.8 * scale
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 5 * scale
    ctx.shadowOffsetY = 6 * scale
    ctx.shadowBlur = 0
    if (topRects.length) {
      topRects.forEach(drawBody)
      roundedRect(ctx, obstacle.x - capOverhang, gapTop - capHeight, obstacle.width + capOverhang * 2, capHeight, 7 * scale)
      ctx.fillStyle = COLORS.coral
      ctx.fill()
      ctx.stroke()
      const closest = topRects.at(-1)
      this.drawObstacleDecoration(obstacle, layout, 'top', closest.y, closest.y + closest.height - capHeight, elapsedSeconds)
    }
    if (bottomRects.length) {
      bottomRects.forEach(drawBody)
      roundedRect(ctx, obstacle.x - capOverhang, gapBottom, obstacle.width + capOverhang * 2, capHeight, 7 * scale)
      ctx.fillStyle = COLORS.coral
      ctx.fill()
      ctx.stroke()
      const closest = bottomRects[0]
      this.drawObstacleDecoration(obstacle, layout, 'bottom', closest.y + capHeight, closest.y + closest.height, elapsedSeconds)
    }
    if (obstacle.electricGateBypass) this.drawElectricGateBypass(obstacle, layout)
    ctx.restore()
  }

  drawElectricGateBypass(obstacle, layout) {
    const ctx = this.ctx
    const scale = layout.scale
    const bypass = obstacle.electricGateBypass
    const capHeight = 14 * scale
    const capOverhang = 5 * scale
    ctx.save()
    ctx.fillStyle = COLORS.coral
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2.3 * scale
    roundedRect(ctx, obstacle.x - capOverhang, bypass.y - capHeight, obstacle.width + capOverhang * 2, capHeight, 7 * scale)
    ctx.fill()
    ctx.stroke()
    roundedRect(ctx, obstacle.x - capOverhang, bypass.y + bypass.height, obstacle.width + capOverhang * 2, capHeight, 7 * scale)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = COLORS.cream
    ctx.lineWidth = 1.5 * scale
    ctx.globalAlpha = 0.72
    ctx.setLineDash([4 * scale, 3 * scale])
    ctx.beginPath()
    ctx.moveTo(obstacle.x + obstacle.width * 0.2, bypass.y + bypass.height / 2)
    ctx.lineTo(obstacle.x + obstacle.width * 0.8, bypass.y + bypass.height / 2)
    ctx.stroke()
    ctx.restore()
  }

  drawObstacleDecoration(obstacle, layout, section, bodyTop, bodyBottom, elapsedSeconds) {
    const variant = obstacle.styleVariant || 'classic'
    if (variant === 'classic') return
    if (variant === 'flagged') {
      if ((obstacle.flagSection || 'top') === section) this.drawObstacleFlag(obstacle, layout, elapsedSeconds)
      return
    }
    if (bodyBottom - bodyTop < 28 * layout.scale) return
    if (variant === 'patched') {
      this.drawObstaclePatch(obstacle, layout, section, bodyTop, bodyBottom)
      return
    }
    this.drawObstacleLeaves(obstacle, layout, section, bodyTop, bodyBottom, elapsedSeconds)
  }

  drawObstaclePatch(obstacle, layout, section, bodyTop, bodyBottom) {
    const ctx = this.ctx
    const scale = layout.scale
    const height = 10 * scale
    const y = section === 'top' ? bodyBottom - height - 12 * scale : bodyTop + 12 * scale
    const x = obstacle.x + 4 * scale
    const width = obstacle.width - 8 * scale
    ctx.save()
    roundedRect(ctx, x, y, width, height, 2.5 * scale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.lineWidth = 1.8 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.arc(x + 6 * scale, y + height / 2, 1.8 * scale, 0, Math.PI * 2)
    ctx.arc(x + width - 6 * scale, y + height / 2, 1.8 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  drawObstacleLeaves(obstacle, layout, section, bodyTop, bodyBottom, elapsedSeconds) {
    const ctx = this.ctx
    const scale = layout.scale
    const seed = obstacle.decorationSeed || 0
    const side = seed < 0.5 ? -1 : 1
    const phase = seed * Math.PI * 2
    const sway = Math.sin((elapsedSeconds || 0) * 2.2 + phase) * 0.12
    const y = section === 'top' ? bodyBottom - 18 * scale : bodyTop + 18 * scale
    const anchorX = obstacle.x + (side < 0 ? obstacle.width * 0.58 : obstacle.width * 0.42)
    const drawLeaf = (x, leafY, width, height, rotation, fillStyle) => {
      ctx.save()
      ctx.translate(x, leafY)
      ctx.scale(side, 1)
      ctx.rotate(rotation)
      ctx.fillStyle = fillStyle
      ctx.strokeStyle = COLORS.ink
      ctx.lineWidth = 1.8 * scale
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(width * 0.34 * scale, -height * 0.92 * scale, width * 0.98 * scale, -height * 0.56 * scale, width * 0.9 * scale, height * 0.08 * scale)
      ctx.bezierCurveTo(width * 0.7 * scale, height * 0.72 * scale, width * 0.2 * scale, height * 0.62 * scale, 0, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = COLORS.yellow
      ctx.lineWidth = 1.3 * scale
      ctx.beginPath()
      ctx.moveTo(1 * scale, 0)
      ctx.lineTo(width * 0.78 * scale, -height * 0.03 * scale)
      ctx.stroke()
      ctx.restore()
    }

    drawLeaf(anchorX, y, 26, 18, sway, COLORS.green)
    if (bodyBottom - bodyTop >= 54 * scale) {
      const secondaryY = section === 'top' ? y - 22 * scale : y + 22 * scale
      drawLeaf(anchorX - side * 4 * scale, secondaryY, 15, 11, -sway * 1.15 + side * 0.08, COLORS.yellow)
    }
  }

  drawObstacleFlag(obstacle, layout, elapsedSeconds) {
    const ctx = this.ctx
    const scale = layout.scale
    const geometry = getFlagGeometry(obstacle)
    if (!geometry) return
    const [baseTop, tip, baseBottom] = geometry.points
    const foldAlpha = 0.34 + Math.sin((elapsedSeconds || 0) * 2.6 + (obstacle.decorationSeed || 0) * Math.PI * 2) * 0.12
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.fillStyle = COLORS.shadow
    ctx.beginPath()
    ctx.moveTo(baseTop.x + 3 * scale, baseTop.y + 4 * scale)
    ctx.lineTo(tip.x + 3 * scale, tip.y + 4 * scale)
    ctx.lineTo(baseBottom.x + 3 * scale, baseBottom.y + 4 * scale)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = COLORS.cream
    ctx.lineWidth = 4 * scale
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(geometry.pole.x + geometry.pole.width / 2, geometry.pole.y)
    ctx.lineTo(geometry.pole.x + geometry.pole.width / 2, geometry.pole.y + geometry.pole.height)
    ctx.stroke()
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 1.8 * scale
    ctx.beginPath()
    ctx.moveTo(geometry.pole.x + geometry.pole.width / 2, geometry.pole.y)
    ctx.lineTo(geometry.pole.x + geometry.pole.width / 2, geometry.pole.y + geometry.pole.height)
    ctx.stroke()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.moveTo(baseTop.x, baseTop.y)
    ctx.lineTo(tip.x, tip.y)
    ctx.lineTo(baseBottom.x, baseBottom.y)
    ctx.closePath()
    ctx.fill()
    ctx.lineWidth = 2.4 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.save()
    ctx.globalAlpha = foldAlpha
    ctx.strokeStyle = COLORS.cream
    ctx.lineWidth = 2 * scale
    ctx.beginPath()
    ctx.moveTo(baseTop.x - 4 * scale, baseTop.y + 3 * scale)
    ctx.lineTo(tip.x + 10 * scale, tip.y)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = COLORS.yellow
    ctx.beginPath()
    ctx.arc(baseTop.x, baseTop.y, 3 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = 1.6 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.restore()
  }

  drawBird(bird, elapsedSeconds, lastFlapElapsed, state, scale, skinId) {
    const ctx = this.ctx
    const skin = getSkinDefinition(skinId)
    const skinSprite = this.skinSprites[skin.id]
    ctx.save()
    ctx.translate(bird.x, bird.y)
    ctx.scale(scale, scale)
    const wingFrame = this.getBirdFlapFrame(elapsedSeconds, lastFlapElapsed)

    if (state !== GAME_STATE.READY && !skinSprite) {
      ctx.save()
      ctx.strokeStyle = COLORS.ink
      ctx.lineWidth = 2.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-48, -7)
      ctx.lineTo(-38, -7)
      ctx.moveTo(-54, 2)
      ctx.lineTo(-42, 2)
      ctx.moveTo(-48, 11)
      ctx.lineTo(-38, 11)
      ctx.stroke()
      ctx.restore()
    }

    if (!this.birdSprite) {
      ctx.save()
      ctx.fillStyle = 'rgba(23, 21, 18, 0.16)'
      ctx.beginPath()
      ctx.ellipse(3, 16, 29, 9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    ctx.rotate(bird.rotation)
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'

    if (skinSprite) {
      ctx.drawImage(skinSprite, wingFrame * SKIN_FRAME_SIZE, 0, SKIN_FRAME_SIZE, SKIN_FRAME_SIZE, -38, -38, 76, 76)
      ctx.restore()
      return
    }

    if (this.birdSprite) {
      ctx.drawImage(
        this.birdSprite,
        wingFrame * BIRD_SPRITE.frameWidth,
        0,
        BIRD_SPRITE.frameWidth,
        BIRD_SPRITE.frameHeight,
        BIRD_SPRITE.drawX,
        BIRD_SPRITE.drawY,
        BIRD_SPRITE.drawWidth,
        BIRD_SPRITE.drawHeight
      )
      this.drawBirdAlert(state, bird.rotation)
      ctx.restore()
      return
    }

    ctx.fillStyle = COLORS.yellow
    ctx.beginPath()
    ctx.moveTo(-10, -16)
    ctx.quadraticCurveTo(-15, -27, -7, -24)
    ctx.quadraticCurveTo(1, -28, -2, -17)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = COLORS.yellow
    ctx.beginPath()
    ctx.ellipse(0, 0, 28, 24, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.ellipse(-14, 9, 14, 9, -0.25, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.blue
    ctx.beginPath()
    ctx.moveTo(-25, 1)
    ctx.quadraticCurveTo(-3, 7, 20, 2)
    ctx.lineTo(19, 8)
    ctx.quadraticCurveTo(-3, 13, -24, 7)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.white
    ctx.beginPath()
    ctx.arc(12, -8, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.ink
    ctx.beginPath()
    ctx.arc(15, -8, 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = COLORS.white
    ctx.beginPath()
    ctx.arc(16, -9, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.moveTo(25, -2)
    ctx.lineTo(35, 2)
    ctx.lineTo(25, 6)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Keep the original vector bird as a loading and unsupported-canvas fallback.
    ctx.fillStyle = COLORS.blue
    ctx.beginPath()
    ctx.moveTo(-25, 3)
    if (wingFrame === 0) {
      // Wing up
      ctx.lineTo(-37, -12)
      ctx.lineTo(-31, -1)
      ctx.lineTo(-40, 3)
      ctx.lineTo(-23, 9)
    } else if (wingFrame === 1) {
      // Wing middle
      ctx.lineTo(-39, -4)
      ctx.lineTo(-34, 6)
      ctx.lineTo(-42, 12)
      ctx.lineTo(-23, 11)
    } else {
      // Wing down
      ctx.lineTo(-36, 10)
      ctx.lineTo(-32, 15)
      ctx.lineTo(-40, 21)
      ctx.lineTo(-23, 13)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    this.drawBirdAlert(state, bird.rotation)
    ctx.restore()
  }

  drawReviveAnimation(engine, layout, skinId) {
    const ctx = this.ctx
    const scale = layout.scale
    const duration = (engine.config && engine.config.reviveDuration) || 1.55
    const progress = Math.min(1, engine.reviveElapsed / duration)
    const crack = Math.max(0, Math.min(1, (progress - 0.12) / 0.28))
    const hatch = Math.max(0, Math.min(1, (progress - 0.4) / 0.34))
    const x = engine.bird.x
    const y = engine.bird.y
    const wobble = Math.sin(progress * Math.PI * 15) * (1 - hatch) * 0.12

    ctx.save()
    ctx.fillStyle = 'rgba(23, 21, 18, 0.18)'
    ctx.beginPath()
    ctx.ellipse(x + 3 * scale, y + 39 * scale, 31 * scale, 9 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    if (progress < 0.4) {
      this.drawWholeReviveEgg(x, y, scale, wobble, crack)
      return
    }

    const settle = Math.min(1, Math.max(0, (progress - 0.7) / 0.3))
    const birdY = y + (1 - settle) * (10 - hatch * 28) * scale
    const birdScale = getBirdRadiusMultiplier(engine.activeEffects, engine.config) * (0.7 + 0.3 * hatch + Math.sin(hatch * Math.PI) * 0.17)
    const flapElapsed = engine.reviveElapsed % BIRD_SPRITE.flapDuration
    this.drawBird({ x, y: birdY, rotation: -0.06 * hatch }, flapElapsed, 0, GAME_STATE.PLAYING, birdScale, skinId)
    ctx.save()
    ctx.globalAlpha = Math.min(1, (1 - hatch) * 2)
    this.drawEggShell(x, y, scale, hatch, true)
    this.drawEggShell(x, y, scale, hatch, false)
    ctx.restore()
    if (hatch > 0 && settle < 1) {
      ctx.save()
      ctx.globalAlpha = 1 - settle
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4 + hatch * 0.36
        const distance = (28 + hatch * 31) * scale
        this.drawSmallStar(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance,
          (i % 2 ? 4 : 6) * scale, i % 2 ? COLORS.white : COLORS.yellow)
      }
      ctx.restore()
    }

    if (hatch > 0.5) {
      ctx.save()
      ctx.strokeStyle = COLORS.ink
      ctx.lineWidth = 2.2 * scale
      ctx.lineCap = 'round'
      const accent = (hatch - 0.5) * 2
      ctx.globalAlpha = 1 - Math.max(0, (hatch - 0.82) / 0.18)
      ctx.beginPath()
      ctx.moveTo(x - 43 * scale, y - 9 * scale)
      ctx.lineTo(x - (48 + 7 * accent) * scale, y - 14 * scale)
      ctx.moveTo(x + 43 * scale, y - 9 * scale)
      ctx.lineTo(x + (48 + 7 * accent) * scale, y - 14 * scale)
      ctx.stroke()
      ctx.restore()
    }
  }

  drawWholeReviveEgg(x, y, scale, rotation, crack) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rotation)
    ctx.fillStyle = COLORS.cream
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 3 * scale
    ctx.beginPath()
    ctx.ellipse(0, 0, 29 * scale, 39 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.yellow
    ctx.beginPath()
    ctx.arc(-10 * scale, 13 * scale, 4 * scale, 0, Math.PI * 2)
    ctx.fill()
    if (crack > 0) {
      ctx.strokeStyle = COLORS.ink
      ctx.lineWidth = 2.5 * scale
      ctx.beginPath()
      ctx.moveTo(-24 * crack * scale, -2 * scale)
      ctx.lineTo(-12 * crack * scale, 4 * scale)
      ctx.lineTo(-3 * crack * scale, -4 * scale)
      ctx.lineTo(7 * crack * scale, 5 * scale)
      ctx.lineTo(22 * crack * scale, -2 * scale)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawEggShell(x, y, scale, hatch, top) {
    const ctx = this.ctx
    const direction = top ? -1 : 1
    ctx.save()
    ctx.translate(x + direction * hatch * 35 * scale, y + direction * hatch * 38 * scale)
    ctx.rotate(direction * hatch * 0.38)
    ctx.fillStyle = COLORS.cream
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 3 * scale
    ctx.beginPath()
    if (top) {
      ctx.moveTo(-28 * scale, 0)
      ctx.lineTo(-16 * scale, 6 * scale)
      ctx.lineTo(-7 * scale, -2 * scale)
      ctx.lineTo(3 * scale, 7 * scale)
      ctx.lineTo(14 * scale, -1 * scale)
      ctx.lineTo(28 * scale, 4 * scale)
      ctx.bezierCurveTo(26 * scale, -21 * scale, 13 * scale, -38 * scale, 0, -39 * scale)
      ctx.bezierCurveTo(-15 * scale, -38 * scale, -27 * scale, -21 * scale, -28 * scale, 0)
    } else {
      ctx.moveTo(-28 * scale, 0)
      ctx.lineTo(-16 * scale, -6 * scale)
      ctx.lineTo(-7 * scale, 2 * scale)
      ctx.lineTo(3 * scale, -7 * scale)
      ctx.lineTo(14 * scale, 1 * scale)
      ctx.lineTo(28 * scale, -4 * scale)
      ctx.bezierCurveTo(27 * scale, 20 * scale, 15 * scale, 37 * scale, 0, 39 * scale)
      ctx.bezierCurveTo(-15 * scale, 37 * scale, -27 * scale, 20 * scale, -28 * scale, 0)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  getBirdFlapFrame(elapsedSeconds, lastFlapElapsed) {
    if (typeof lastFlapElapsed !== 'number' || lastFlapElapsed < 0) return 1
    const elapsed = elapsedSeconds - lastFlapElapsed
    if (elapsed < 0 || elapsed >= BIRD_SPRITE.flapDuration) return 1
    return Math.min(BIRD_SPRITE.frameCount - 1, Math.floor(elapsed / (BIRD_SPRITE.flapDuration / BIRD_SPRITE.frameCount)))
  }

  drawBirdAlert(state, rotation) {
    if (state !== GAME_STATE.GAME_OVER) return
    const ctx = this.ctx
    ctx.save()
    ctx.rotate(-rotation)
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(18, -31)
    ctx.lineTo(20, -39)
    ctx.moveTo(28, -27)
    ctx.lineTo(34, -34)
    ctx.moveTo(33, -18)
    ctx.lineTo(41, -19)
    ctx.stroke()
    ctx.restore()
  }

  drawReady(layout, settings) {
    const ctx = this.ctx
    const scale = layout.scale
    const centerX = this.width / 2
    const playHeight = layout.playBottom - layout.playTop
    const buttonY = layout.playTop + playHeight * 0.57
    ctx.save()
    ctx.beginPath()
    ctx.arc(centerX, buttonY, (50 + 2.4 * Math.sin(this.menuTime * 3)) * scale, 0, Math.PI * 2)
    ctx.strokeStyle = '#fffbdfa8'
    ctx.lineWidth = 3 * scale
    ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 5 * scale
    ctx.shadowOffsetY = 7 * scale
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.arc(centerX, buttonY, 45 * scale, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 3.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.coral
    ctx.beginPath()
    ctx.moveTo(centerX - 12 * scale, buttonY - 23 * scale)
    ctx.lineTo(centerX + 23 * scale, buttonY)
    ctx.lineTo(centerX - 12 * scale, buttonY + 23 * scale)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = COLORS.white
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 4.5 * scale
    ctx.font = `900 ${19 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.strokeText('点击屏幕开始', centerX, buttonY + 74 * scale)
    ctx.fillText('点击屏幕开始', centerX, buttonY + 74 * scale)
    ctx.restore()
    const edge = 15 * scale
    this.addTarget('start', { x: edge, y: layout.playTop, width: this.width - edge * 2, height: layout.playBottom - layout.playTop })
    if (settings && settings.shopOpen) this.drawShopPanel(layout, settings)
    else if (settings && settings.settingsOpen) this.drawSettingsPanel(layout, settings)
  }

  drawSettingsPanel(layout, settings) {
    const ctx = this.ctx
    const scale = layout.scale
    const panelWidth = Math.min(this.width - 44 * scale, 302 * scale)
    const panelHeight = 262 * scale
    const panelX = (this.width - panelWidth) / 2
    const panelY = Math.max(layout.playTop + 24 * scale, this.height * 0.27)
    const rowHeight = 48 * scale

    ctx.save()
    ctx.fillStyle = 'rgba(23, 21, 18, 0.26)'
    ctx.fillRect(0, 0, this.width, this.height)
    ctx.restore()
    this.addTarget('settings-dismiss', { x: 0, y: 0, width: this.width, height: this.height })

    this.drawPanel(panelX, panelY, panelWidth, panelHeight, scale)
    ctx.save()
    ctx.fillStyle = COLORS.ink
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = `900 ${20 * scale}px ${BODY_FONT}`
    ctx.fillText('设置', panelX + 22 * scale, panelY + 30 * scale)
    ctx.font = `900 ${15 * scale}px ${BODY_FONT}`
    ctx.fillText('音效', panelX + 58 * scale, panelY + 78 * scale)
    ctx.fillText('音乐', panelX + 58 * scale, panelY + 174 * scale)
    this.drawCircleButton(panelX + 30 * scale, panelY + 174 * scale, 15 * scale, 'music', settings.musicEnabled)
    ctx.fillText('震动', panelX + 58 * scale, panelY + 126 * scale)
    ctx.restore()

    this.drawCircleButton(panelX + 30 * scale, panelY + 78 * scale, 15 * scale, 'sound', settings.soundEnabled)
    this.drawVibrationIcon(panelX + 30 * scale, panelY + 126 * scale, 15 * scale, settings.vibrationEnabled)
    this.drawSettingsToggle(panelX + panelWidth - 88 * scale, panelY + 78 * scale, settings.soundEnabled, scale)
    this.drawSettingsToggle(panelX + panelWidth - 88 * scale, panelY + 174 * scale, settings.musicEnabled, scale)
    this.drawSettingsToggle(panelX + panelWidth - 88 * scale, panelY + 126 * scale, settings.vibrationEnabled, scale)

    const closeWidth = 82 * scale
    const closeHeight = 32 * scale
    const closeX = panelX + panelWidth - closeWidth - 18 * scale
    const closeY = panelY + panelHeight - closeHeight - 16 * scale
    roundedRect(ctx, closeX, closeY, closeWidth, closeHeight, 8 * scale)
    ctx.fillStyle = COLORS.coral
    ctx.fill()
    ctx.lineWidth = 2.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.save()
    ctx.fillStyle = COLORS.white
    ctx.font = `900 ${12 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('关闭', closeX + closeWidth / 2, closeY + closeHeight / 2)
    ctx.restore()

    this.addTarget('settings-sound', {
      x: panelX + 14 * scale,
      y: panelY + 53 * scale,
      width: panelWidth - 28 * scale,
      height: rowHeight
    })
    this.addTarget('settings-vibration', {
      x: panelX + 14 * scale,
      y: panelY + 101 * scale,
      width: panelWidth - 28 * scale,
      height: rowHeight
    })
    this.addTarget('settings-music', {
      x: panelX + 14 * scale, y: panelY + 149 * scale, width: panelWidth - 28 * scale, height: rowHeight
    })
    this.addTarget('settings-close', { x: closeX - 6 * scale, y: closeY - 6 * scale, width: closeWidth + 12 * scale, height: closeHeight + 12 * scale })
  }

  drawShopPanel(layout, settings) {
    const ctx = this.ctx
    const scale = layout.scale
    const panelWidth = Math.min(this.width - 24 * scale, 354 * scale)
    const panelHeight = 548 * scale
    const panelX = (this.width - panelWidth) / 2
    const panelY = Math.max(this.safeTop + 40 * scale, (this.height - panelHeight) / 2)
    const gap = 12 * scale
    const cardWidth = (panelWidth - 44 * scale) / 2
    const cardHeight = 130 * scale
    const cardsTop = panelY + 58 * scale
    const pageSize = 6
    const pageCount = Math.max(1, Math.ceil(SKIN_DEFINITIONS.length / pageSize))
    const page = Math.max(0, Math.min(pageCount - 1, Math.floor(Number(settings.shopPage) || 0)))

    ctx.save()
    ctx.fillStyle = 'rgba(23, 21, 18, 0.28)'
    ctx.fillRect(0, 0, this.width, this.height)
    ctx.restore()
    this.addTarget('shop-dismiss', { x: 0, y: 0, width: this.width, height: this.height })
    this.drawPanel(panelX, panelY, panelWidth, panelHeight, scale)

    ctx.save()
    ctx.fillStyle = COLORS.ink
    ctx.font = `900 ${20 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText('金币商店', panelX + 18 * scale, panelY + 28 * scale)
    ctx.fillStyle = COLORS.yellow
    roundedRect(ctx, panelX + panelWidth - 112 * scale, panelY + 13 * scale, 94 * scale, 30 * scale, 9 * scale)
    ctx.fill()
    ctx.lineWidth = 2 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.ink
    ctx.font = `900 ${13 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(`金币 ${Math.max(0, Math.floor(Number(settings.totalCoins) || 0))}`, panelX + panelWidth - 65 * scale, panelY + 28 * scale)
    ctx.restore()

    const owned = Array.isArray(settings.ownedSkins) ? settings.ownedSkins : ['classic']
    SKIN_DEFINITIONS.slice(page * pageSize, (page + 1) * pageSize).forEach((skin, index) => {
      const column = index % 2
      const row = Math.floor(index / 2)
      const cardX = panelX + 16 * scale + column * (cardWidth + gap)
      const cardY = cardsTop + row * (cardHeight + gap)
      this.drawShopCard(cardX, cardY, cardWidth, cardHeight, skin, owned, settings.selectedSkin, settings.totalCoins, scale)
    })

    const pagerY = panelY + panelHeight - 58 * scale
    const pagerButtonSize = 34 * scale
    this.drawShopPagerButton(panelX + 18 * scale, pagerY, pagerButtonSize, '‹', 'shop-prev', scale)
    this.drawShopPagerButton(panelX + 146 * scale, pagerY, pagerButtonSize, '›', 'shop-next', scale)
    ctx.save()
    ctx.fillStyle = COLORS.ink
    ctx.font = `900 ${12 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`第 ${page + 1}/${pageCount} 页`, panelX + 96 * scale, pagerY + pagerButtonSize / 2)
    ctx.restore()

    const closeWidth = 82 * scale
    const closeHeight = 34 * scale
    const closeX = panelX + panelWidth - closeWidth - 18 * scale
    const closeY = pagerY
    roundedRect(ctx, closeX, closeY, closeWidth, closeHeight, 8 * scale)
    ctx.fillStyle = COLORS.coral
    ctx.fill()
    ctx.lineWidth = 2.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.save()
    ctx.fillStyle = COLORS.white
    ctx.font = `900 ${12 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('关闭', closeX + closeWidth / 2, closeY + closeHeight / 2)
    ctx.restore()
    this.addTarget('shop-close', { x: closeX - 6 * scale, y: closeY - 6 * scale, width: closeWidth + 12 * scale, height: closeHeight + 12 * scale })
  }

  drawShopPagerButton(x, y, size, label, action, scale) {
    const ctx = this.ctx
    roundedRect(ctx, x, y, size, size, 7 * scale)
    ctx.fillStyle = COLORS.blue
    ctx.fill()
    ctx.lineWidth = 2 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.save()
    ctx.fillStyle = COLORS.white
    ctx.font = `900 ${20 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x + size / 2, y + size / 2 - 1 * scale)
    ctx.restore()
    this.addTarget(action, { x: x - 4 * scale, y: y - 4 * scale, width: size + 8 * scale, height: size + 8 * scale })
  }

  drawShopCard(x, y, width, height, skin, ownedSkins, selectedSkin, totalCoins, scale) {
    const ctx = this.ctx
    const owned = ownedSkins.includes(skin.id)
    const selected = selectedSkin === skin.id
    const affordable = Math.max(0, Math.floor(Number(totalCoins) || 0)) >= skin.price
    ctx.save()
    roundedRect(ctx, x, y, width, height, 8 * scale)
    ctx.fillStyle = selected ? '#bff3d0' : COLORS.white
    ctx.fill()
    ctx.lineWidth = selected ? 3 * scale : 2 * scale
    ctx.strokeStyle = selected ? COLORS.green : COLORS.ink
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.fillStyle = selected ? '#98e2ca' : '#ffdfac'
    ctx.beginPath()
    ctx.ellipse(x + width / 2, y + 60 * scale, 30 * scale, 4 * scale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    this.drawSkinPreview(x + width / 2, y + 34 * scale, 23 * scale, skin)
    ctx.save()
    ctx.fillStyle = COLORS.ink
    ctx.font = `900 ${13 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(skin.name, x + width / 2, y + 76 * scale)
    const buttonX = x + 9 * scale
    const buttonY = y + height - 39 * scale
    const buttonWidth = width - 18 * scale
    const buttonHeight = 29 * scale
    roundedRect(ctx, buttonX, buttonY, buttonWidth, buttonHeight, 7 * scale)
    ctx.fillStyle = selected ? COLORS.green : owned ? COLORS.blue : affordable ? COLORS.coral : '#b9a995'
    ctx.fill()
    ctx.lineWidth = 2 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.white
    ctx.font = `900 ${11 * scale}px ${BODY_FONT}`
    const label = selected ? '已装备' : owned ? '装备' : affordable ? `购买 ${skin.price}` : `需要 ${skin.price}`
    ctx.fillText(label, x + width / 2, buttonY + buttonHeight / 2)
    ctx.restore()
    this.addTarget(owned ? `skin-select:${skin.id}` : `skin-buy:${skin.id}`, {
      x: buttonX,
      y: buttonY,
      width: buttonWidth,
      height: buttonHeight
    })
  }

  drawSkinPreview(x, y, radius, skin) {
    const age = this.menuTime % 1.24
    const bird = { x, y: y + Math.sin(age * Math.PI * 2 / 1.24) * 1.8, rotation: 0 }
    this.drawBird(bird, age, 0, GAME_STATE.READY, radius / 23, skin.id)
  }

  drawSettingsToggle(x, y, enabled, scale) {
    const ctx = this.ctx
    const width = 62 * scale
    const height = 26 * scale
    roundedRect(ctx, x, y - height / 2, width, height, height / 2)
    ctx.fillStyle = enabled ? COLORS.green : '#b9a995'
    ctx.fill()
    ctx.lineWidth = 2 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.white
    ctx.beginPath()
    ctx.arc(x + (enabled ? width - height / 2 : height / 2), y, 8 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  drawVibrationIcon(x, y, radius, enabled) {
    const ctx = this.ctx
    const scale = radius / 15
    ctx.save()
    ctx.strokeStyle = enabled ? COLORS.ink : '#928574'
    ctx.lineWidth = 2.3 * scale
    ctx.lineCap = 'round'
    roundedRect(ctx, x - 5 * scale, y - 9 * scale, 10 * scale, 18 * scale, 3 * scale)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x - 10 * scale, y - 6 * scale)
    ctx.lineTo(x - 13 * scale, y - 3 * scale)
    ctx.moveTo(x - 10 * scale, y + 6 * scale)
    ctx.lineTo(x - 13 * scale, y + 3 * scale)
    ctx.moveTo(x + 10 * scale, y - 6 * scale)
    ctx.lineTo(x + 13 * scale, y - 3 * scale)
    ctx.moveTo(x + 10 * scale, y + 6 * scale)
    ctx.lineTo(x + 13 * scale, y + 3 * scale)
    ctx.stroke()
    if (!enabled) {
      ctx.beginPath()
      ctx.moveTo(x - 12 * scale, y - 12 * scale)
      ctx.lineTo(x + 12 * scale, y + 12 * scale)
      ctx.stroke()
    }
    ctx.restore()
  }

  drawPanel(x, y, width, height, scale) {
    const ctx = this.ctx
    ctx.save()
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 4 * scale
    ctx.shadowOffsetY = 7 * scale
    ctx.shadowBlur = 0
    roundedRect(ctx, x, y, width, height, 12 * scale)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 3.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.restore()
  }

  drawPaused(layout) {
    const ctx = this.ctx
    const scale = layout.scale
    const playHeight = layout.playBottom - layout.playTop
    const panelWidth = Math.min(this.width - 54 * scale, 192 * scale)
    const panelHeight = Math.min(playHeight - 24 * scale, 210 * scale)
    const panel = {
      x: this.width / 2 - panelWidth / 2,
      y: layout.playTop + Math.max(12 * scale, (playHeight - panelHeight) * 0.5),
      width: panelWidth,
      height: panelHeight
    }
    this.drawPanel(panel.x, panel.y, panel.width, panel.height, scale)
    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = COLORS.ink
    ctx.font = `900 ${27 * scale}px ${DISPLAY_FONT}`
    ctx.fillText('PAUSED', this.width / 2, panel.y + 39 * scale)
    const resume = { x: this.width / 2 - 39 * scale, y: panel.y + 49 * scale, width: 78 * scale, height: 78 * scale }
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 4 * scale
    ctx.shadowOffsetY = 6 * scale
    ctx.beginPath()
    ctx.arc(this.width / 2, panel.y + 88 * scale, 36 * scale, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.coral
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 3.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    ctx.fillStyle = COLORS.cream
    ctx.beginPath()
    ctx.moveTo(this.width / 2 - 9 * scale, panel.y + 69 * scale)
    ctx.lineTo(this.width / 2 + 19 * scale, panel.y + 88 * scale)
    ctx.lineTo(this.width / 2 - 9 * scale, panel.y + 107 * scale)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.font = `800 ${19 * scale}px ${BODY_FONT}`
    ctx.fillStyle = COLORS.ink
    ctx.textAlign = 'left'
    ctx.fillText('RESTART', panel.x + 62 * scale, panel.y + 151 * scale)
    ctx.fillText('HOME', panel.x + 62 * scale, panel.y + 190 * scale)
    this.drawRestartIcon(panel.x + 40 * scale, panel.y + 145 * scale, 13 * scale)
    this.drawHomeIcon(panel.x + 40 * scale, panel.y + 184 * scale, 13 * scale)
    ctx.restore()
    this.addTarget('resume', resume)
    this.addTarget('restart', { x: panel.x + 14 * scale, y: panel.y + 127 * scale, width: panel.width - 28 * scale, height: 39 * scale })
    this.addTarget('home', { x: panel.x + 14 * scale, y: panel.y + 168 * scale, width: panel.width - 28 * scale, height: 38 * scale })
  }

  drawGameOver(engine, layout) {
    const ctx = this.ctx
    const scale = layout.scale
    const playHeight = layout.playBottom - layout.playTop
    const panelWidth = Math.min(this.width - 44 * scale, 238 * scale)
    const panelHeight = Math.min(playHeight - 24 * scale, 286 * scale)
    const panel = {
      x: this.width / 2 - panelWidth / 2,
      y: layout.playTop + Math.max(12 * scale, (playHeight - panelHeight) * 0.5),
      width: panelWidth,
      height: panelHeight
    }
    this.drawPanel(panel.x, panel.y, panel.width, panel.height, scale)
    ctx.save()
    ctx.textAlign = 'center'
    const isNewBest = engine.newBest === true
    ctx.fillStyle = isNewBest ? COLORS.coral : COLORS.ink
    ctx.font = `900 ${24 * scale}px ${DISPLAY_FONT}`
    ctx.fillText(isNewBest ? 'NEW BEST!' : 'GAME OVER', this.width / 2, panel.y + 39 * scale)
    if (isNewBest) {
      this.drawSmallStar(panel.x + 20 * scale, panel.y + 32 * scale, 8 * scale, COLORS.yellow)
      this.drawSmallStar(panel.x + panel.width - 20 * scale, panel.y + 32 * scale, 8 * scale, COLORS.yellow)
    }
    ctx.fillStyle = COLORS.coral
    ctx.font = `900 ${64 * scale}px ${DISPLAY_FONT}`
    ctx.fillText(String(engine.score), this.width / 2, panel.y + 105 * scale, panel.width - 76 * scale)
    this.drawAccentTicks(panel.x + 31 * scale, panel.y + 78 * scale, 1, scale * 0.72)
    this.drawAccentTicks(panel.x + panel.width - 31 * scale, panel.y + 78 * scale, -1, scale * 0.72)
    ctx.strokeStyle = COLORS.ink
    ctx.lineWidth = 2 * scale
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(panel.x + 20 * scale, panel.y + 121 * scale)
    ctx.lineTo(panel.x + panel.width - 20 * scale, panel.y + 121 * scale)
    ctx.stroke()
    this.drawCoinSummaryRow(panel, panel.y + 145 * scale, 'RUN', engine.runCoins || 0, scale)
    this.drawCoinSummaryRow(panel, panel.y + 174 * scale, 'TOTAL', engine.totalCoins || 0, scale)
    ctx.beginPath()
    ctx.moveTo(panel.x + 20 * scale, panel.y + 195 * scale)
    ctx.lineTo(panel.x + panel.width - 20 * scale, panel.y + 195 * scale)
    ctx.stroke()
    const replayX = this.width / 2 - 39 * scale
    const replayY = panel.y + 239 * scale
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 4 * scale
    ctx.shadowOffsetY = 6 * scale
    ctx.beginPath()
    ctx.arc(replayX, replayY, 34 * scale, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.coral
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.lineWidth = 3.5 * scale
    ctx.strokeStyle = COLORS.ink
    ctx.stroke()
    this.drawRestartIcon(replayX, replayY, 18 * scale, COLORS.cream)
    const shareX = this.width / 2 + 52 * scale
    ctx.shadowColor = COLORS.shadow
    ctx.shadowOffsetX = 3 * scale
    ctx.shadowOffsetY = 5 * scale
    ctx.beginPath()
    ctx.arc(shareX, replayY, 27 * scale, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.cream
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.stroke()
    this.drawShareIcon(shareX, replayY)
    ctx.restore()
    this.addTarget('replay', { x: replayX - 38 * scale, y: replayY - 38 * scale, width: 76 * scale, height: 76 * scale })
    this.addTarget('share', { x: shareX - 31 * scale, y: replayY - 31 * scale, width: 62 * scale, height: 62 * scale })
  }

  drawCoinSummaryRow(panel, y, label, value, scale) {
    const ctx = this.ctx
    this.drawMiniCoin(panel.x + 29 * scale, y - 5 * scale, 7 * scale)
    ctx.fillStyle = COLORS.ink
    ctx.font = `800 ${13 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(label, panel.x + 43 * scale, y)
    ctx.font = `900 ${17 * scale}px ${BODY_FONT}`
    ctx.textAlign = 'right'
    ctx.fillText(String(value), panel.x + panel.width - 22 * scale, y)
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
