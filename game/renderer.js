'use strict'

const scenery = require('./scenery')
const HUD = require('./hud')
const kit = require('./ui-kit')
const biomes = require('./biomes')
const { worlds } = require('./worlds')
const { drawMonster } = require('./monster-art')
const createFlock = require('./plumage')
const Lobby = require('./lobby')
const Panels = require('./panels')
const art = require('./flight-art')
const { SPACE } = require('./space')
const { GAME_STATE } = require('./config')
const { getFlagGeometry } = require('./collision')
const { getObstacleSolidRects } = require('./obstacle-geometry')
const { getBirdRadiusMultiplier, getPrimaryActiveEffect } = require('./item-effects')
const { getItemDefinition } = require('./items')
const { TRAP_DEFINITIONS } = require('./trap-config')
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
  archipelago: 'assets/ui/archipelago.jpg',
  title: 'assets/ui/title.png',
  vistas: 'assets/ui/vistas.jpg',
  monsters: 'assets/hazards/monsters.png',
  clouds: 'assets/landscapes/clouds.png',
  parallax: 'assets/landscapes/parallax.png',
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
  'spring-shoe': 'assets/items/spring-shoe.png',
  'double-star': 'assets/items/double-star.png',
  magnet: 'assets/items/magnet.png',
  'rainbow-ring': 'assets/items/rainbow-ring.png',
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
    this.safeBottom = settings.safeBottom || 0
    this.safeTop = settings.safeTop || 0
    this.rightInset = settings.rightInset || 0
    this.controlY = typeof settings.controlY === 'number' ? settings.controlY : null
    this.flock = createFlock(ctx)
    this.birdSprite = null
    this.sprites = {}
    this.backgrounds = {}
    this.skinSprites = {}
    this.lazySkins = settings.lazySkins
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
      if (this.lazySkins) this.skinLoader = createImage
      else this.loadSkinSprites(createImage)
    }
    image.onerror = () => {
      this.birdSprite = null
      this.onAssetsReady(false)
      this.loadGameplaySprites(createImage)
      if (this.lazySkins) this.skinLoader = createImage
      else this.loadSkinSprites(createImage)
    }
    image.src = source || '/assets/bird-flap.png'
  }

  loadGameplaySprites(createImage) {
    this.createBackground = createImage
    this.prepareBackgrounds('cloud')
    Object.entries(GAMEPLAY_SPRITES).forEach(([key, source]) => {
      const image = createImage()
      if (!image) return
      image.onload = () => { this.sprites[key] = image }
      image.onerror = () => {}
      image.src = source
    })
  }

  // Limit live background textures to this stage and its incoming transition.
  prepareBackgrounds(level, incoming) {
    if (!this.createBackground || (level===this.currentBackdrop && incoming===this.nextBackdrop)) return
    this.currentBackdrop = level
    this.nextBackdrop = incoming
    for (const key of Object.keys(this.backgrounds)) {
      if (key!==level && key!==incoming) delete this.backgrounds[key]
    }
    for (const key of [level,incoming]) {
      if (!key || key in this.backgrounds) continue
      const image = this.createBackground()
      if (!image) continue
      this.backgrounds[key] = null
      image.onload = () => {
        // An old practice request may finish after the player has left.
        if (key in this.backgrounds) this.backgrounds[key] = image
      }
      image.onerror = () => {}
      image.src = 'assets/landscapes/'+key+'.jpg'
    }
  }

  loadSkinSprites(createImage, skins = SKIN_DEFINITIONS) {
    skins.forEach((skin) => {
      if (!skin.sprite || skin.id in this.skinSprites) return
      this.skinSprites[skin.id] = null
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
      this.prepareBackgrounds('cloud')
      this.drawHeader(engine, ui, layout)
      this.drawReady(layout, ui)
    } else {
      this.drawPlayField(engine, layout, ui)
      this.drawGameplayHud(engine, ui, layout)
      if (engine.state === GAME_STATE.PLAYING) art.notice(ctx, engine, layout, this.width, this.sprites)
    }
    if (engine.state === GAME_STATE.PAUSED || engine.state === GAME_STATE.GAME_OVER) {
      ctx.fillStyle = 'rgba(25, 49, 89, 0.12)'
      ctx.fillRect(0, 0, this.width, this.height)
      this.targets = []
    }
    if (engine.state === GAME_STATE.PAUSED) this.drawPaused(layout,engine)
    if (engine.state === GAME_STATE.GAME_OVER) this.drawGameOver(engine, layout, ui)
  }

  renderLoading(elapsedSeconds, assetsReady) {
    this.targets = []
    Lobby.loading(this, this.getLayout(GAME_STATE.READY), elapsedSeconds, assetsReady, LOADING.minimumDuration)
  }

  drawHeader(engine, settings, layout) {
    Lobby.header(this, engine, settings, layout)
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
    HUD.draw(this, engine, settings, layout)
  }

  drawCoinCounter(engine, layout) {
    HUD.coins(this, engine, layout)
  }

  drawActiveEffectCounter(engine, layout) {
    HUD.activeEffect(this, engine, layout)
  }

  formatTime(seconds) {
    const whole = Math.floor(seconds)
    const minutes = String(Math.floor(whole / 60)).padStart(2, '0')
    const remaining = String(whole % 60).padStart(2, '0')
    return `${minutes}:${remaining}`
  }

  getScorePop(engine) {
    if (engine.lastScoreElapsed < 0) return 0
    if (!Number.isFinite(engine.lastScoreElapsed)) return 0
    const timeSinceScore = engine.elapsedSeconds - engine.lastScoreElapsed
    if (timeSinceScore > 0.35) return 0
    return Math.sin((timeSinceScore / 0.35) * Math.PI)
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

  drawPlayField(engine, layout, settings) {
    const {ctx,width,height} = this
    const scale = layout.scale
    ctx.save()
    const field = { x:0, y:0, width, height }
    const t = engine.elapsedSeconds
    const level = engine.level || 'cloud'
    const next = worlds[level].next
    const upcoming = !engine.practice && next && engine.score >= next.mark-12
    this.prepareBackgrounds(level, engine.destination || engine.pendingLevel || (upcoming ? next.id : undefined))
    const blend = engine.transitionRemaining ? 1 - engine.transitionRemaining / SPACE.transition : 0
    const ease = blend * blend * (3 - 2 * blend)
    if (level !== 'cloud' || this.backgrounds.cloud) {
      biomes.scene(ctx, width, height, level, t, this, engine.meteorGates, engine.flightDistance)
    } else {
      scenery.sky(ctx, field, t, false)
      if (this.sprites.archipelago) {
        // Keep the horizon below the flying lane. The scrolling clouds move
        // independently of the fixed scenery and the collidable foreground.
        ctx.save()
        ctx.globalAlpha = 0.64
        scenery.skyport(ctx,this.sprites,width,height*1.31,t)
        ctx.restore()
      }
      this.clouds.forEach((cloud) => {
        const p = this.getCloudPosition(cloud, field, t, scale)
        this.drawCloud(p.x, p.y, cloud.scale * scale, cloud.alpha * 0.73)
      })
      this.drawBottomClouds(layout)
    }
    for (const pickup of engine.pickups || []) {
      if (pickup.x < width + 42) this.drawPickup(pickup, layout, t, engine.config)
    }
    for (const obstacle of engine.obstacles) {
      if (obstacle.x < width + 48) this.drawObstacle(obstacle, layout, t)
    }
    for (const trap of engine.traps || []) this.drawTrap(trap, layout, t)
    for (const enemy of engine.monsters || []) {
      if (enemy.x < width+50) drawMonster(ctx,enemy,t,this.sprites.monsters)
    }
    if (blend) {
      ctx.save()
      ctx.globalAlpha = ease
      biomes.scene(ctx, width, height, engine.destination || 'space', t, this, null, engine.flightDistance)
      ctx.restore()
    }
    if (engine.state === GAME_STATE.REVIVING ||
        (engine.state === GAME_STATE.PAUSED && engine.resumeState === GAME_STATE.REVIVING)) {
      this.drawReviveAnimation(engine, layout, settings.selectedSkin)
    } else {
      if (engine.activeEffects && engine.activeEffects.magnetRemaining > 0) this.drawMagnetAura(engine.bird, layout, t)
      this.drawActiveEffectAura(engine, layout, t)
      const bird = blend ? { ...engine.bird, y: engine.bird.y * (1 - ease) + height / 2 * ease } : engine.bird
      if (engine.state === GAME_STATE.PLAYING) art.trail(ctx, bird, t, settings.selectedSkin)
      this.drawBird(bird, t, engine.lastFlapElapsed, engine.state,
        getBirdRadiusMultiplier(engine.activeEffects, engine.config), settings.selectedSkin)
    }
    ctx.restore()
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
    ctx.fillStyle = kit.gradient(ctx,-18,39,'#ffffff','#f8ffff','#bbe6f6')
    ctx.fill()
    kit.oval(ctx, -1,14,39,3,'#fffafa70')
    ctx.restore()
  }

  drawBottomClouds(layout) {
    const ctx = this.ctx
    const y = layout.playBottom
    const scale = layout.scale
    const edge = layout.fullscreen ? 0 : 15 * scale
    ctx.save()
    ctx.fillStyle = kit.gradient(ctx,y-60*scale,60*scale,'#fffef3','#cdefff')
    ctx.strokeStyle = 'rgba(255,255,255,0.73)'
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
    const item = getItemDefinition(pickup.type)
    const rare = item && item.rarity === 'rare'
    if (!pickup.collected && item) {
      const rim = radius * 1.12
      kit.oval(ctx, 0, 0, rim, rim, rare ? '#ef8521' : '#0babb8', '#182654', 2.4*scale)
      kit.oval(ctx, 0, -0.6*scale, rim-2*scale, rim-2*scale, rare ? '#fff3bb' : '#d9fffa', rare ? '#ffda43' : '#61ffe3', 1.8*scale)
      ctx.beginPath()
      ctx.arc(0, -0.6*scale, rim-2*scale, 3.54, 5.1)
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 1.8*scale
      ctx.stroke()
    }
    if (!pickup.collected) this.drawPickupMotionAccent(pickup.type, radius, elapsedSeconds, phase, scale)
    if (sprite && pickup.type !== 'coin') {
      const extent = radius * 0.93
      ctx.drawImage(sprite, -extent, -extent, extent*2, extent*2)
    } else if (pickup.type === 'coin') this.drawCoinPickupGlyph(radius, scale)
    else if (pickup.type === 'goldenEgg') this.drawGoldenEggPickupGlyph(radius, scale)
    else if (pickup.type === 'magnet') this.drawMagnetPickupGlyph(radius, scale)
    else if (pickup.type === 'shield-bubble') this.drawShieldPickupGlyph(radius, scale)
    else if (pickup.type === 'light-feather') this.drawFeatherPickupGlyph(radius, scale)
    else if (pickup.type === 'hourglass') this.drawHourglassPickupGlyph(radius, scale)
    else this.drawSpecialPickupFallback(pickup.type, radius, scale)

    if (pickup.collected) this.drawPickupBurst(radius, progress, scale)
    else if (item) {
      const shine = (3.6 + 1.4*Math.sin(elapsedSeconds*5 + phase))*scale
      scenery.sparkle(ctx, radius*0.81, -radius*0.81, shine+1.7*scale, rare ? '#ffad17' : '#06bfbd')
      scenery.sparkle(ctx, radius*0.81, -radius*0.81, shine, '#fff')
    }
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
    const warning = !trap.disabled && trap.state === 'warning'
    ctx.globalAlpha = trap.disabled ? 0.24 : trap.state === 'cooldown' ? 0.33 : warning ? 0.72 : 1
    if (sprite) {
      this.drawTrapSprite(sprite, trap, geometry, scale, elapsedSeconds)
    }
    if (warning) {
      this.drawTrapWarningOutline(geometry, scale, pulse, trap)
      this.drawTrapAlert(trap, geometry, layout, pulse)
    }
    if (sprite || warning || trap.disabled) {
      ctx.restore()
      return
    }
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

  drawTrapAlert(trap, geometry, layout, pulse) {
    const ctx = this.ctx, s = layout.scale
    if (trap.x > this.width + 20*s || trap.x < -20*s) return
    let x = trap.x, y = trap.gapY
    if (trap.type === 'electric-gate') x -= 26*s
    else if (trap.type === 'falling-boulder') y = trap.impactY
    else if (trap.type === 'spike-piston') {
      x -= 34*s
      y = geometry.y + (trap.side === 'top' ? 1 : -1)*TRAP_DEFINITIONS[trap.type].extension/2
    } else {
      x = geometry.x
      y = geometry.y + (geometry.y < trap.gapY ? -1 : 1)*(geometry.radius+19*s)
    }
    ctx.globalAlpha = 1
    ctx.setLineDash([])
    ctx.translate(Math.min(x, this.width-15*s), Math.min(this.height-16*s, Math.max(layout.statsY+96*s, y)))
    ctx.scale(s*(1+pulse*0.08), s*(1+pulse*0.08))
    ctx.lineJoin = 'round'
    const triangle = [0,-12, 12,9, -12,9]
    kit.path(ctx, triangle, '#ffdf38', '#431738', 5)
    kit.path(ctx, triangle, '#ffdf38', '#fa4634', 2.5)
    kit.label(ctx, '!', 0, 1, 15, '#461432')
  }

  drawTrapWarningOutline(geometry, scale, pulse, trap) {
    const ctx = this.ctx
    ctx.strokeStyle = '#a5253b'
    ctx.globalAlpha = 0.72 + pulse * 0.28
    ctx.lineWidth = 4 * scale
    ctx.setLineDash([5 * scale, 4 * scale])
    ctx.beginPath()
    if (geometry.shape === 'circle') {
      ctx.arc(geometry.x, geometry.y, geometry.radius + 6 * scale, 0, Math.PI * 2)
    } else if (trap.type === 'spike-piston') {
      const reach = TRAP_DEFINITIONS[trap.type].extension
      ctx.rect(geometry.x-2, geometry.y-(trap.side === 'top' ? 0 : reach), geometry.width+4, reach)
    } else {
      ctx.rect(geometry.x - 4 * scale, geometry.y, geometry.width + 8 * scale, Math.max(18 * scale, geometry.height))
    }
    ctx.stroke()
    ctx.strokeStyle = '#ffef81'
    ctx.lineWidth = 2 * scale
    ctx.stroke()
    if (trap.type === 'falling-boulder' && typeof trap.impactY === 'number') {
      ctx.globalAlpha = 0.45 + pulse * 0.35
      ctx.setLineDash([3 * scale, 5 * scale])
      ctx.beginPath()
      ctx.moveTo(trap.x, Math.min(trap.startY, trap.impactY))
      ctx.lineTo(trap.x, Math.max(trap.startY, trap.impactY))
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(trap.x, trap.impactY, geometry.radius + 8 * scale + pulse * 3 * scale, 0, Math.PI * 2)
      ctx.fillStyle = '#ff534450'
      ctx.fill()
      ctx.strokeStyle = '#d53335'
      ctx.lineWidth = 4*scale
      ctx.stroke()
      ctx.lineWidth = 2*scale
      ctx.strokeStyle = '#ffef81'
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
    const live = !trap.disabled && trap.state === 'active'
    if (trap.type === 'windmill') {
      const size = geometry.radius * 2.15
      ctx.save()
      ctx.translate(geometry.x, geometry.y)
      ctx.rotate(trap.angle || 0)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      ctx.restore()
      return
    }
    if (trap.type === 'headwind-cloud') {
      const size = geometry.radius * 1.75
      const sway = Math.sin(elapsed * 4 + (trap.phase || 0) * Math.PI * 2) * 4 * scale
      ctx.save()
      ctx.translate(geometry.x + sway, geometry.y)
      ctx.scale(1 + Math.sin(elapsed * 5) * 0.035, 1 - Math.sin(elapsed * 5) * 0.035)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      if (live) this.drawHeadwindLines(-size*0.42, size*0.12, scale, elapsed, trap.phase)
      ctx.restore()
      return
    }
    if (trap.type === 'pendulum-ball') {
      const size = geometry.radius * 2.1
      ctx.save()
      ctx.strokeStyle = '#201933'
      ctx.lineWidth = 5 * scale
      ctx.beginPath()
      ctx.moveTo(geometry.anchorX, geometry.anchorY)
      ctx.lineTo(geometry.x, geometry.y)
      ctx.stroke()
      ctx.strokeStyle = '#d6ebff'
      ctx.lineWidth = 2.3 * scale
      ctx.setLineDash([4 * scale, 2 * scale])
      ctx.stroke()
      ctx.setLineDash([])
      kit.oval(ctx, geometry.anchorX, geometry.anchorY, 6*scale, 6*scale, '#e63535', COLORS.ink, 2*scale)
      kit.oval(ctx, geometry.anchorX, geometry.anchorY, 2.5*scale, 2.5*scale, '#fff3cf')
      ctx.translate(geometry.x, geometry.y)
      ctx.rotate(Math.sin(trap.angle || 0) * 0.12)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      ctx.restore()
      return
    }
    if (trap.type === 'falling-boulder') {
      const size = geometry.radius * 2.05
      const rotation = (trap.stateElapsed || 0) * 3.5 * (trap.side === 'top' ? 1 : -1)
      ctx.save()
      ctx.translate(geometry.x, geometry.y)
      ctx.rotate(rotation)
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size)
      if (live && geometry.progress >= 1) this.drawImpactDust(0, size * 0.42, scale, elapsed)
      ctx.restore()
      return
    }
    if (trap.type === 'electric-gate') {
      // Draw only the two end caps. The middle is a live arc, never a stretched still.
      if (!trap.disabled && trap.state !== 'cooldown') this.drawElectricArc(trap, geometry, elapsed, scale)
      const cap = Math.round(sprite.width * 0.25)
      const w = 30*scale, h = w * cap / sprite.height
      ctx.save()
      ctx.translate(geometry.x + geometry.width / 2, geometry.y + geometry.height / 2)
      ctx.rotate(Math.PI / 2)
      ctx.drawImage(sprite, 0, 0, cap, sprite.height, -geometry.height/2-h*0.6, -w/2, h, w)
      ctx.drawImage(sprite, sprite.width-cap, 0, cap, sprite.height, geometry.height/2-h*0.4, -w/2, h, w)
      ctx.restore()
      return
    }
    const warningShake = !trap.disabled && trap.state === 'warning' ? Math.sin(elapsed * 28) * 1.25 * scale : 0
    const flip = trap.side === 'top' ? -1 : 1
    const base = flip < 0 ? geometry.y : geometry.y+geometry.height
    const width = geometry.width+12*scale
    const height = width*sprite.height/sprite.width
    ctx.save()
    ctx.translate(trap.x + warningShake, base)
    ctx.scale(1, flip)
    kit.box(ctx, -7, -geometry.height, 14, geometry.height+14, 4, '#95b3db', COLORS.ink, 2)
    ctx.drawImage(sprite, -width/2, -geometry.height, width, height)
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
    drawBolt('#302478', 9 * scale, 0.86, 0)
    drawBolt('#00e2ff', 6.5 * scale, 1, 0)
    drawBolt('#f3ffff', 2.7 * scale, 1, 0)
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
    const body=ctx.createLinearGradient && ctx.createLinearGradient(obstacle.x,0,obstacle.x+obstacle.width,0)
    if (body && body.addColorStop) {
      for (const [at,color] of [[0,'#35a99b'],[0.18,'#cffe97'],[0.4,'#83eb88'],[0.78,'#45c879'],[1,'#228591']]) {
        body.addColorStop(at,color)
      }
    }
    const rim=(y)=>{
      const x=obstacle.x-capOverhang,w=obstacle.width+2*capOverhang
      kit.box(ctx,x,y,w,capHeight,7*scale,kit.gradient(ctx,y,capHeight,'#ffb465','#ff6a47','#d94449'),COLORS.ink,2.6*scale)
      ctx.shadowColor='transparent'
      kit.box(ctx,x+5*scale,y+3*scale,w-10*scale,2.5*scale,1.25*scale,'#fff0a2')
      for(const px of [x+7*scale,x+w-7*scale]) kit.oval(ctx,px,y+12*scale,2.5*scale,2.5*scale,'#ffdf77','#b93a31',scale)
    }
    const drawBody = (rect) => {
      ctx.fillStyle = body && body.addColorStop ? body : COLORS.mint
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
      ctx.shadowColor = 'transparent'
      ctx.fillStyle = '#efffcd91'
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
      rim(gapTop - capHeight)
      const closest = topRects.at(-1)
      this.drawObstacleDecoration(obstacle, layout, 'top', closest.y, closest.y + closest.height - capHeight, elapsedSeconds)
    }
    if (bottomRects.length) {
      bottomRects.forEach(drawBody)
      rim(gapBottom)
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
    if (this.skinLoader && skin.sprite && !(skin.id in this.skinSprites)) this.loadSkinSprites(this.skinLoader, [skin])
    const skinSprite = this.skinSprites[skin.id]
    ctx.save()
    ctx.translate(bird.x, bird.y)
    ctx.scale(scale, scale)
    const wingFrame = this.getBirdFlapFrame(elapsedSeconds, lastFlapElapsed)
    if (state === GAME_STATE.READY && (scale >= 1.3 || skin.id === 'classic')) {
      ctx.rotate(bird.rotation)
      ctx.save()
      ctx.scale(76/120,76/120)
      ctx.translate(-60,-60)
      // Continuous wing sweep for portraits. Gameplay keeps its tap-driven frames.
      const phase = this.menuTime * Math.PI * 2 / 0.96
      const lift = Math.sin(phase - 0.23 * Math.cos(phase))
      this.flock.draw(skin.id,1-lift,art.blinking(this.menuTime))
      ctx.restore()
      ctx.restore()
      return
    }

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
      art.expression(ctx, skin.id, state === GAME_STATE.READY ? this.menuTime : elapsedSeconds, state)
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
      art.expression(ctx, 'classic', state === GAME_STATE.READY ? this.menuTime : elapsedSeconds, state)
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
    if (progress < 0.11 && engine.lastHit) {
      this.drawBird(engine.lastHit, engine.elapsedSeconds, engine.lastFlapElapsed, 'HURT', 1-progress*2, skinId)
      return
    }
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
          (i % 2 ? 4 : 6) * scale, i % 2 ? COLORS.white : art.grade(skinId).color)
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

  drawReady(layout, settings = {}) {
    Lobby.start(this, layout, settings)
    if (settings && settings.clubTab) Panels.club(this, settings)
    else if (settings && settings.shopOpen) this.drawShopPanel(layout, settings)
    else if (settings && settings.settingsOpen) this.drawSettingsPanel(layout, settings)
  }

  drawSettingsPanel(layout, settings) {
    Panels.settings(this, settings)
  }

  drawShopPanel(layout, settings) {
    Panels.shop(this, settings)
  }

  drawSkinPreview(x, y, radius, skin) {
    const age = this.menuTime % 1.24
    const bird = { x, y: y + Math.sin(age * Math.PI * 2 / 1.24) * 1.8, rotation: 0 }
    this.drawBird(bird, age, 0, GAME_STATE.READY, radius / 23, skin.id)
  }

  drawPaused(layout, engine = {}) {
    Panels.paused(this, engine)
  }

  drawGameOver(engine, layout, ui = {}) {
    Panels.result(this, engine, ui)
  }
}

module.exports = Renderer
