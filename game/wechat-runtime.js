'use strict'

const GameEngine = require('./engine')
const Renderer = require('./renderer')
const { GAME_STATE } = require('./config')

const LOADING_DURATION = Object.freeze({ minimum: 1.2, maximum: 3 })
const STORAGE_KEYS = Object.freeze({
  bestScore: 'birdyHop.bestScore',
  soundEnabled: 'birdyHop.soundEnabled',
  totalCoins: 'birdyHop.totalCoins'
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
    this.hiddenBySystem = false
    this.loading = true
    this.assetsReady = false
    this.loadingStartTime = 0
    this.lastFrameTime = 0
    this.initAudio()

    this.renderer = new this.RendererClass(ctx, width, height, {
      safeTop,
      rightInset,
      controlY,
      canvas,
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
      onScore: () => this.giveFeedback('light'),
      onCoinCollect: () => this.giveCoinFeedback(),
      onPowerUp: (result) => this.givePowerUpFeedback(result),
      onLifeLost: () => this.giveFeedback('medium'),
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
      this.renderer.render(this.engine, { soundEnabled: this.soundEnabled })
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

    if (action === 'sound') {
      this.soundEnabled = !this.soundEnabled
      this.platform.setStorageSync(STORAGE_KEYS.soundEnabled, this.soundEnabled)
      this.giveFeedback('light')
      return
    }
    if (action === 'pause') {
      if (this.engine.state === GAME_STATE.PLAYING) this.engine.pause()
      else if (this.engine.state === GAME_STATE.PAUSED) this.engine.resume()
      this.giveFeedback('light')
      return
    }
    if (action === 'start') {
      this.setGameViewport(GAME_STATE.PLAYING)
      this.engine.start()
      this.giveFeedback('light')
      return
    }
    if (action === 'resume') {
      this.engine.resume()
      this.giveFeedback('light')
      return
    }
    if (action === 'restart' || action === 'replay') {
      this.restartGame(true)
      return
    }
    if (action === 'home') {
      this.persistCoinProgress()
      this.setGameViewport(GAME_STATE.READY)
      return
    }
    if (action === 'share') {
      this.shareScore()
      return
    }
    if (this.engine.state === GAME_STATE.PLAYING) this.engine.tap()
  }

  restartGame(startImmediately) {
    this.persistCoinProgress()
    this.setGameViewport(startImmediately ? GAME_STATE.PLAYING : GAME_STATE.READY)
    if (startImmediately) this.engine.start()
    this.giveFeedback('light')
  }

  setGameViewport(state) {
    const layout = this.renderer.getLayout(state)
    this.engine.setViewport(this.renderer.width, layout.playTop, layout.playBottom)
  }

  handleGameOver(result) {
    this.platform.setStorageSync(STORAGE_KEYS.bestScore, result.bestScore)
    this.platform.setStorageSync(STORAGE_KEYS.totalCoins, result.totalCoins)
    this.giveFeedback('medium')
  }

  persistCoinProgress() {
    if (!this.engine || typeof this.engine.settleRunCoins !== 'function') return null
    const result = this.engine.settleRunCoins()
    if (result.addedCoins > 0) this.platform.setStorageSync(STORAGE_KEYS.totalCoins, result.totalCoins)
    return result
  }

  giveFeedback(type) {
    if (!this.soundEnabled) return
    this.playTone(type === 'medium' ? 180 : 620, type === 'medium' ? 0.16 : 0.045)
    if (this.platform.vibrateShort) this.platform.vibrateShort({ type: type || 'light' })
  }

  giveCoinFeedback() {
    if (!this.soundEnabled) return
    this.playTone(920, 0.04)
  }

  givePowerUpFeedback(result) {
    if (!this.soundEnabled) return
    this.playTone(result && result.type === 'goldenEgg' ? 760 : 520, 0.1)
    if (this.platform.vibrateShort) this.platform.vibrateShort({ type: 'light' })
  }

  initAudio() {
    if (!this.platform.createWebAudioContext) return
    try {
      this.audioContext = this.platform.createWebAudioContext()
    } catch (error) {
      this.audioContext = null
    }
  }

  playTone(frequency, duration) {
    const audio = this.audioContext
    if (!audio || !audio.createOscillator || !audio.createGain) return
    try {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      const now = audio.currentTime
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(frequency, now)
      gain.gain.setValueAtTime(0.045, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
      oscillator.connect(gain)
      gain.connect(audio.destination)
      oscillator.start(now)
      oscillator.stop(now + duration)
    } catch (error) {
      // Audio feedback is optional on unsupported devices.
    }
  }

  getSharePayload() {
    const score = this.engine ? this.engine.score : 0
    return {
      title: score > 0 ? `I scored ${score} in Birdy Hop!` : 'Birdy Hop'
    }
  }

  shareScore() {
    if (this.platform.shareAppMessage) this.platform.shareAppMessage(this.getSharePayload())
  }

  onHide() {
    this.persistCoinProgress()
    if (this.engine && this.engine.state === GAME_STATE.PLAYING) {
      this.engine.pause()
      this.hiddenBySystem = true
    }
  }

  onShow() {
    if (this.hiddenBySystem) {
      this.hiddenBySystem = false
      this.lastFrameTime = 0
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
    if (this.audioContext && this.audioContext.close) this.audioContext.close()
    this.canvas = null
    this.audioContext = null
  }
}

WechatGameRuntime.LOADING_DURATION = LOADING_DURATION
WechatGameRuntime.STORAGE_KEYS = STORAGE_KEYS

module.exports = WechatGameRuntime
