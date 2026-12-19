'use strict'

const GameEngine = require('./engine')
const Renderer = require('./renderer')
const AudioManager = require('./audio-manager')
const { GAME_STATE } = require('./config')
const { SKIN_DEFINITIONS, normalizeOwnedSkins, purchaseSkin, selectSkin } = require('./skins')

const LOADING_DURATION = Object.freeze({ minimum: 1.2, maximum: 3 })
const STORAGE_KEYS = Object.freeze({
  bestScore: 'birdyHop.bestScore',
  soundEnabled: 'birdyHop.soundEnabled',
  vibrationEnabled: 'birdyHop.vibrationEnabled',
  musicEnabled: 'birdyHop.musicEnabled',
  totalCoins: 'birdyHop.totalCoins',
  ownedSkins: 'birdyHop.ownedSkins',
  randomSkin: 'birdyHop.randomSkin',
  selectedSkin: 'birdyHop.selectedSkin'
})

class WechatGameRuntime {
  constructor(platform, options) {
    if (!platform) throw new Error('WeChat game runtime requires the wx platform API')
    const settings = options || {}
    this.platform = platform
    this.GameEngineClass = settings.GameEngineClass || GameEngine
    this.RendererClass = settings.RendererClass || Renderer
    this.autoStartLoop = settings.autoStartLoop !== false
    this.requestFrameOverride = settings.requestAnimationFrame
    this.cancelFrameOverride = settings.cancelAnimationFrame
    this.loadingDuration = settings.loadingDuration || LOADING_DURATION
    this.onTouchStartHandler = (event) => this.onTouchStart(event)
    this.onHideHandler = () => this.onHide()
    this.onShowHandler = () => this.onShow()
    this.onShareHandler = () => this.getSharePayload()
    this.started = false
  }

  start() {
    if (this.started) return this
    const wx = this.platform
    const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    const width = windowInfo.windowWidth || windowInfo.screenWidth || 390
    const height = windowInfo.windowHeight || windowInfo.screenHeight || 844
    const dpr = Math.min(windowInfo.pixelRatio || 1, 3)
    const canvas = wx.createCanvas()
    if (!canvas || typeof canvas.getContext !== 'function') throw new Error('wx.createCanvas() did not return a usable canvas')

    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context is unavailable')
    ctx.scale(dpr, dpr)

    const menuRect = this.getMenuButtonRect()
    const safeTop = Math.max(windowInfo.safeArea && windowInfo.safeArea.top || 0, windowInfo.statusBarHeight || 0)
    const rightInset = menuRect ? Math.max(0, width - menuRect.left + 8) : 0
    const controlY = menuRect ? (menuRect.top + menuRect.bottom) / 2 : undefined

    this.canvas = canvas
    this.ctx = ctx
    this.width = width
    this.height = height
    this.soundEnabled = this.readSoundSetting()
    this.vibrationEnabled = this.readVibrationSetting()
    this.musicEnabled = this.readMusicSetting()
    this.settingsOpen = false
    this.shopOpen = false
    this.shopPage = 0
    this.ownedSkins = this.readOwnedSkins()
    this.selectedSkin = this.readSelectedSkin()
    this.randomSkin = wx.getStorageSync(STORAGE_KEYS.randomSkin) === true
    this.previewSkin = null
    this.hiddenBySystem = false
    this.loading = true
    this.assetsReady = false
    this.loadingStartTime = 0
    this.lastFrameTime = 0
    this.initAudio()
    if (this.audioManager) this.audioManager.startMenuMusic()

    this.renderer = new this.RendererClass(ctx, width, height, {
      safeTop,
      rightInset,
      controlY,
      canvas,
      lazySkins: true,
      imageFactory: typeof wx.createImage === 'function' ? () => wx.createImage() : null,
      birdSpritePath: 'assets/bird-flap.png',
      onAssetsReady: (success) => {
        this.assetsReady = success
      }
    })
    const layout = this.renderer.getLayout(GAME_STATE.READY)
    this.engine = new this.GameEngineClass({
      bestScore: Number(wx.getStorageSync(STORAGE_KEYS.bestScore)) || 0,
      totalCoins: Number(wx.getStorageSync(STORAGE_KEYS.totalCoins)) || 0,
      onStage: (stage) => {
        if (!this.audioManager) return
        this.audioManager.stopMusic()
        this.audioManager.play(stage === 'transition' ? 'powerup' : 'ui')
      },
      onCoinCollect: () => this.giveCoinFeedback(),
      onPowerUp: (result) => this.givePowerUpFeedback(result),
      onLifeLost: () => this.giveFeedback('medium'),
      onRevive: () => this.audioManager && this.audioManager.play('revive'),
      onTrapState: (event) => this.handleTrapAudio(event),
      onGameOver: (result) => this.handleGameOver(result)
    })
    this.engine.setViewport(width, layout.playTop, layout.playBottom)

    this.registerPlatformEvents()
    this.configureShare()
    this.started = true
    if (this.autoStartLoop) this.startLoop()
    return this
  }

  getMenuButtonRect() {
    if (!this.platform.getMenuButtonBoundingClientRect) return null
    try {
      const rect = this.platform.getMenuButtonBoundingClientRect()
      return rect && typeof rect.left === 'number' ? rect : null
    } catch (error) {
      return null
    }
  }

  readSoundSetting() {
    const storedSound = this.platform.getStorageSync(STORAGE_KEYS.soundEnabled)
    return storedSound === '' || typeof storedSound === 'undefined' ? true : Boolean(storedSound)
  }

  readVibrationSetting() {
    const storedVibration = this.platform.getStorageSync(STORAGE_KEYS.vibrationEnabled)
    return storedVibration === '' || typeof storedVibration === 'undefined' ? true : Boolean(storedVibration)
  }

  readOwnedSkins() {
    return normalizeOwnedSkins(this.platform.getStorageSync(STORAGE_KEYS.ownedSkins))
  }

  readSelectedSkin() {
    const storedSkin = this.platform.getStorageSync(STORAGE_KEYS.selectedSkin)
    return selectSkin(this.ownedSkins || ['classic'], storedSkin)
  }

  persistSkinState() {
    this.platform.setStorageSync(STORAGE_KEYS.ownedSkins, JSON.stringify(this.ownedSkins))
    this.platform.setStorageSync(STORAGE_KEYS.selectedSkin, this.selectedSkin)
  }

  registerPlatformEvents() {
    const wx = this.platform
    if (wx.onTouchStart) wx.onTouchStart(this.onTouchStartHandler)
    if (wx.onHide) wx.onHide(this.onHideHandler)
    if (wx.onShow) wx.onShow(this.onShowHandler)
  }

  configureShare() {
    const wx = this.platform
    if (wx.showShareMenu) wx.showShareMenu({ withShareTicket: false })
    if (wx.onShareAppMessage) wx.onShareAppMessage(this.onShareHandler)
  }

  startLoop() {
    const frame = (timestamp) => {
      if (!this.started || !this.canvas || !this.engine || !this.renderer) return
      if (this.loading) {
        if (!this.loadingStartTime) this.loadingStartTime = timestamp
        const loadingElapsed = (timestamp - this.loadingStartTime) / 1000
        this.renderer.renderLoading(loadingElapsed, this.assetsReady)
        const minimumMet = this.assetsReady && loadingElapsed >= this.loadingDuration.minimum
        if (minimumMet || loadingElapsed >= this.loadingDuration.maximum) {
          this.loading = false
          this.lastFrameTime = timestamp
        }
        this.animationFrame = this.requestNextFrame(frame)
        return
      }

      const deltaSeconds = this.lastFrameTime ? (timestamp - this.lastFrameTime) / 1000 : 0
      this.lastFrameTime = timestamp
      this.engine.update(deltaSeconds)
      this.renderer.render(this.engine, {
        menuTime: timestamp / 1000,
        soundEnabled: this.soundEnabled,
        vibrationEnabled: this.vibrationEnabled,
        musicEnabled: this.musicEnabled,
        settingsOpen: this.settingsOpen,
        shopOpen: this.shopOpen,
        shopPage: this.shopPage,
        totalCoins: this.engine.totalCoins,
        ownedSkins: this.ownedSkins,
        previewSkin: this.previewSkin,
        randomSkin: this.randomSkin,
        selectedSkin: this.engine.state === GAME_STATE.READY ? this.selectedSkin : this.runSkin || this.selectedSkin
      })
      this.animationFrame = this.requestNextFrame(frame)
    }
    this.animationFrame = this.requestNextFrame(frame)
  }

  requestNextFrame(callback) {
    if (this.requestFrameOverride) return this.requestFrameOverride(callback)
    if (this.canvas && this.canvas.requestAnimationFrame) return this.canvas.requestAnimationFrame(callback)
    if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback)
    return setTimeout(() => callback(Date.now()), 16)
  }

  cancelFrame(frameId) {
    if (this.cancelFrameOverride) return this.cancelFrameOverride(frameId)
    if (this.canvas && this.canvas.cancelAnimationFrame) return this.canvas.cancelAnimationFrame(frameId)
    if (typeof cancelAnimationFrame === 'function') return cancelAnimationFrame(frameId)
    clearTimeout(frameId)
  }

  onTouchStart(event) {
    if (!this.engine || !this.renderer || this.loading) return
    const touch = event && ((event.changedTouches && event.changedTouches[0]) || (event.touches && event.touches[0]))
    if (!touch) return
    const touchX = typeof touch.clientX === 'number' ? touch.clientX : touch.pageX
    const touchY = typeof touch.clientY === 'number' ? touch.clientY : touch.pageY
    const action = this.renderer.getActionAt(touchX, touchY)

    if (action === 'settings' && this.engine.state === GAME_STATE.READY) {
      this.settingsOpen = !this.settingsOpen
      this.giveFeedback('light')
      return
    }
    if (action === 'settings-dismiss') {
      this.settingsOpen = false
      return
    }
    if (action === 'settings-close') {
      this.settingsOpen = false
      this.giveFeedback('light')
      return
    }
    if (action === 'settings-sound') {
      this.soundEnabled = this.audioManager ? this.audioManager.toggleSound() : !this.soundEnabled
      this.platform.setStorageSync(STORAGE_KEYS.soundEnabled, this.soundEnabled)
      this.giveFeedback('light')
      return
    }
    if (action === 'settings-music') {
      this.musicEnabled = this.audioManager.setMusicEnabled(!this.musicEnabled, 'menu')
      this.giveFeedback('light')
      return
    }
    if (action === 'settings-vibration') {
      this.vibrationEnabled = !this.vibrationEnabled
      this.platform.setStorageSync(STORAGE_KEYS.vibrationEnabled, this.vibrationEnabled)
      this.giveFeedback('light')
      return
    }
    if (action === 'shop' && this.engine.state === GAME_STATE.READY) {
      this.previewSkin = null
      this.shopOpen = true
      this.settingsOpen = false
      this.shopPage = 0
      this.giveFeedback('light')
      return
    }
    if (action === 'shop-dismiss' || action === 'shop-close') {
      this.shopOpen = false
      this.giveFeedback('light')
      return
    }
    if (this.shopOpen && this.engine.state === GAME_STATE.READY) {
      if (action === 'random-skin') {
        this.randomSkin = !this.randomSkin
        this.platform.setStorageSync(STORAGE_KEYS.randomSkin, this.randomSkin)
        this.giveFeedback('light')
        return
      }
      if (typeof action === 'string' && action.startsWith('preview:')) {
        this.previewSkin = action.slice(8)
        return
      }
    }
    if (action === 'shop-prev' || action === 'shop-next') {
      this.changeShopPage(action === 'shop-next' ? 1 : -1)
      return
    }
    if (typeof action === 'string' && action.startsWith('skin-buy:')) {
      this.buySkin(action.slice('skin-buy:'.length))
      return
    }
    if (typeof action === 'string' && action.startsWith('skin-select:')) {
      this.equipSkin(action.slice('skin-select:'.length))
      return
    }

    if (action === 'sound') {
      this.soundEnabled = this.audioManager ? this.audioManager.toggleSound() : !this.soundEnabled
      this.platform.setStorageSync(STORAGE_KEYS.soundEnabled, this.soundEnabled)
      this.giveFeedback('light')
      return
    }
    if (action === 'pause') {
      if (this.engine.state === GAME_STATE.PLAYING || this.engine.state === GAME_STATE.REVIVING) {
        this.engine.pause()
        if (this.audioManager) this.audioManager.pauseMusic()
      } else if (this.engine.state === GAME_STATE.PAUSED) {
        this.engine.resume()
        if (this.audioManager) this.audioManager.resumeMusic()
      }
      this.giveFeedback('light')
      return
    }
    if (action === 'start') {
      this.setGameViewport(GAME_STATE.PLAYING)
      this.startFlight()
      if (this.audioManager) {
        this.audioManager.startMusic()
      }
      this.giveFeedback('light')
      return
    }
    if (action === 'resume') {
      this.engine.resume()
      if (this.audioManager) this.audioManager.resumeMusic()
      this.giveFeedback('light')
      return
    }
    if (action === 'restart' || action === 'replay') {
      this.restartGame(true)
      return
    }
    if (action === 'home') {
      this.persistCoinProgress()
      this.settingsOpen = false
      this.shopOpen = false
      this.shopPage = 0
      this.setGameViewport(GAME_STATE.READY)
      if (this.audioManager) this.audioManager.startMenuMusic()
      return
    }
    if (action === 'share') {
      this.shareScore()
      return
    }
    if (this.engine.state === GAME_STATE.PLAYING) this.engine.tap()
  }

  startFlight(practice) {
    this.runSkin = this.randomSkin
      ? this.ownedSkins[Math.floor(Math.random() * this.ownedSkins.length)] : this.selectedSkin
    if (practice) this.engine.startPractice(practice)
    else this.engine.start()
  }

  restartGame(startImmediately) {
    const practice = this.engine.practice && this.engine.level
    this.persistCoinProgress()
    this.settingsOpen = false
    this.shopOpen = false
    this.shopPage = 0
    this.setGameViewport(startImmediately ? GAME_STATE.PLAYING : GAME_STATE.READY)
    if (startImmediately) {
      this.startFlight(practice)
      if (this.audioManager) {
        this.audioManager.startMusic()
      }
    } else if (this.audioManager) {
      this.audioManager.startMenuMusic()
    }
    this.giveFeedback('light')
  }

  setGameViewport(state) {
    const layout = this.renderer.getLayout(state)
    this.engine.setViewport(this.renderer.width, layout.playTop, layout.playBottom)
  }

  handleGameOver(result) {
    if (!result.practice) {
      this.platform.setStorageSync(STORAGE_KEYS.bestScore, result.bestScore)
      this.platform.setStorageSync(STORAGE_KEYS.totalCoins, result.totalCoins)
    }
    if (this.audioManager) {
      this.audioManager.stopMusic()
      this.audioManager.stopMenuMusic()
      this.audioManager.play('gameOver')
    }
    if (this.vibrationEnabled && this.platform.vibrateShort) this.platform.vibrateShort({ type: 'medium' })
  }

  persistCoinProgress() {
    if (!this.engine || typeof this.engine.settleRunCoins !== 'function') return null
    const result = this.engine.settleRunCoins()
    if (result.addedCoins > 0) this.platform.setStorageSync(STORAGE_KEYS.totalCoins, result.totalCoins)
    return result
  }

  buySkin(skinId) {
    if (!this.engine || this.engine.state !== GAME_STATE.READY) return false
    this.previewSkin = skinId
    const result = purchaseSkin({
      totalCoins: this.engine.totalCoins,
      ownedSkins: this.ownedSkins,
      skinId
    })
    if (!result.success) {
      this.giveFeedback('light')
      return false
    }
    this.engine.totalCoins = result.totalCoins
    this.ownedSkins = result.ownedSkins
    this.selectedSkin = skinId
    this.platform.setStorageSync(STORAGE_KEYS.totalCoins, this.engine.totalCoins)
    this.persistSkinState()
    this.giveFeedback('light')
    return true
  }

  equipSkin(skinId) {
    if (!this.engine || this.engine.state !== GAME_STATE.READY) return false
    const nextSkin = selectSkin(this.ownedSkins, skinId)
    if (nextSkin !== skinId) {
      this.giveFeedback('light')
      return false
    }
    this.previewSkin = nextSkin
    this.selectedSkin = nextSkin
    this.persistSkinState()
    this.giveFeedback('light')
    return true
  }

  changeShopPage(delta) {
    if (!this.engine || this.engine.state !== GAME_STATE.READY || !this.shopOpen) return false
    const pageCount = Math.max(1, Math.ceil(SKIN_DEFINITIONS.length / 6))
    this.previewSkin = null
    this.shopPage = (this.shopPage + delta + pageCount) % pageCount
    this.giveFeedback('light')
    return true
  }

  giveFeedback(type) {
    if (this.soundEnabled && this.audioManager) this.audioManager.play(type === 'medium' ? 'collision' : 'ui')
    if (this.vibrationEnabled && this.platform.vibrateShort) this.platform.vibrateShort({ type: type || 'light' })
  }

  giveCoinFeedback() {
    if (!this.soundEnabled) return
    if (this.audioManager) this.audioManager.play('coin')
  }

  givePowerUpFeedback(result) {
    if (this.soundEnabled && this.audioManager) this.audioManager.play(result && result.type === 'shield-bubble-block' ? 'shield' : 'powerup')
    if (this.vibrationEnabled && this.platform.vibrateShort) this.platform.vibrateShort({ type: 'light' })
  }

  initAudio() {
    this.audioManager = new AudioManager(this.platform, {
      soundEnabled: this.soundEnabled,
      musicEnabled: this.musicEnabled,
      soundStorageKey: STORAGE_KEYS.soundEnabled,
      musicStorageKey: STORAGE_KEYS.musicEnabled
    }).init()
    this.audioContext = this.audioManager.audioContext
  }

  playTone(frequency, duration) {
    if (this.audioManager && this.soundEnabled) this.audioManager.playFallback(frequency > 700 ? 'coin' : 'ui', { duration })
  }

  readMusicSetting() {
    const storedMusic = this.platform.getStorageSync(STORAGE_KEYS.musicEnabled)
    return storedMusic === '' || typeof storedMusic === 'undefined' ? true : Boolean(storedMusic)
  }

  handleTrapAudio(event) {
    if (!this.audioManager || !event || event.type !== 'electric-gate') return
    if (event.state === 'warning') this.audioManager.play('electricWarning')
    if (event.state === 'active') this.audioManager.play('electricArc')
  }

  getSharePayload() {
    const score = this.engine && !this.engine.practice ? this.engine.score : 0
    return {
      title: score > 0 ? `I scored ${score} in Birdy Hop!` : 'Birdy Hop'
    }
  }

  shareScore() {
    if (this.platform.shareAppMessage) this.platform.shareAppMessage(this.getSharePayload())
  }

  onHide() {
    this.persistCoinProgress()
    if (this.engine && [GAME_STATE.PLAYING, GAME_STATE.REVIVING].includes(this.engine.state)) {
      this.engine.pause()
      this.hiddenBySystem = true
    }
    if (this.engine && this.engine.state === GAME_STATE.READY) this.hiddenBySystem = true
    if (this.audioManager) this.audioManager.pauseMusic()
  }

  onShow() {
    if (this.hiddenBySystem) {
      this.hiddenBySystem = false
      this.lastFrameTime = 0
      if (this.engine && this.engine.state === GAME_STATE.READY && this.audioManager) this.audioManager.startMenuMusic()
    }
  }

  destroy() {
    const wx = this.platform
    this.persistCoinProgress()
    this.started = false
    if (this.animationFrame) this.cancelFrame(this.animationFrame)
    if (wx.offTouchStart) wx.offTouchStart(this.onTouchStartHandler)
    if (wx.offHide) wx.offHide(this.onHideHandler)
    if (wx.offShow) wx.offShow(this.onShowHandler)
    if (wx.offShareAppMessage) wx.offShareAppMessage(this.onShareHandler)
    if (this.audioManager) this.audioManager.destroy()
    this.canvas = null
    this.audioContext = null
  }
}

WechatGameRuntime.LOADING_DURATION = LOADING_DURATION
WechatGameRuntime.STORAGE_KEYS = STORAGE_KEYS

module.exports = WechatGameRuntime
