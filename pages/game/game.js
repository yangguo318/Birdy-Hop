'use strict'

const GameEngine = require('../../game/engine')
const Renderer = require('../../game/renderer')
const AudioManager = require('../../game/audio-manager')
const { GAME_STATE } = require('../../game/config')

const LOADING_DURATION = Object.freeze({ minimum: 1.2, maximum: 3 })

const STORAGE_KEYS = Object.freeze({
  bestScore: 'birdyHop.bestScore',
  soundEnabled: 'birdyHop.soundEnabled',
  musicEnabled: 'birdyHop.musicEnabled',
  totalCoins: 'birdyHop.totalCoins'
})

Page({
  data: {
    shareVisible: false,
    shareStyle: ''
  },

  onLoad() {
    const storedSound = wx.getStorageSync(STORAGE_KEYS.soundEnabled)
    this.soundEnabled = storedSound === '' ? true : Boolean(storedSound)
    const storedMusic = wx.getStorageSync(STORAGE_KEYS.musicEnabled)
    this.musicEnabled = storedMusic === '' ? true : Boolean(storedMusic)
    this.hiddenBySystem = false
    this.loading = true
    this.assetsReady = false
    this.loadingStartTime = 0
  },

  onReady() {
    const query = wx.createSelectorQuery().in(this)
    query.select('#gameCanvas').fields({ node: true, size: true }).exec((result) => {
      const canvasInfo = result && result[0]
      if (!canvasInfo || !canvasInfo.node) {
        wx.showToast({ title: 'Canvas unavailable', icon: 'none' })
        return
      }

      const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const canvas = canvasInfo.node
      const dpr = Math.min(windowInfo.pixelRatio || 1, 3)
      canvas.width = canvasInfo.width * dpr
      canvas.height = canvasInfo.height * dpr
      const ctx = canvas.getContext('2d')
      ctx.scale(dpr, dpr)

      this.canvas = canvas
      this.initAudio()
      this.renderer = new Renderer(ctx, canvasInfo.width, canvasInfo.height, {
        safeTop: windowInfo.statusBarHeight || 0,
        canvas,
        onAssetsReady: () => {
          this.assetsReady = true
        }
      })
      const layout = this.renderer.getLayout(GAME_STATE.READY)
      this.engine = new GameEngine({
        bestScore: Number(wx.getStorageSync(STORAGE_KEYS.bestScore)) || 0,
        totalCoins: Number(wx.getStorageSync(STORAGE_KEYS.totalCoins)) || 0,
        onScore: () => {},
        onCoinCollect: () => this.giveCoinFeedback(),
        onPowerUp: (result) => this.givePowerUpFeedback(result),
        onLifeLost: () => this.giveFeedback('medium'),
        onRevive: () => this.audioManager && this.audioManager.play('revive'),
        onTrapState: (event) => this.handleTrapAudio(event),
        onGameOver: (resultData) => this.handleGameOver(resultData)
      })
      this.engine.setViewport(canvasInfo.width, layout.playTop, layout.playBottom)
      this.lastFrameTime = 0
      this.startLoop()
    })
  },

  startLoop() {
    const frame = (timestamp) => {
      if (!this.canvas || !this.engine || !this.renderer) return
      if (this.loading) {
        if (!this.loadingStartTime) this.loadingStartTime = timestamp
        const loadingElapsed = (timestamp - this.loadingStartTime) / 1000
        this.renderer.renderLoading(loadingElapsed, this.assetsReady)
        const minimumMet = this.assetsReady && loadingElapsed >= LOADING_DURATION.minimum
        if (minimumMet || loadingElapsed >= LOADING_DURATION.maximum) {
          this.loading = false
          this.lastFrameTime = timestamp
        }
        this.animationFrame = this.canvas.requestAnimationFrame(frame)
        return
      }
      const deltaSeconds = this.lastFrameTime ? (timestamp - this.lastFrameTime) / 1000 : 0
      this.lastFrameTime = timestamp
      this.engine.update(deltaSeconds)
      this.renderer.render(this.engine, { soundEnabled: this.soundEnabled, musicEnabled: this.musicEnabled })
      this.syncShareButton()
      this.animationFrame = this.canvas.requestAnimationFrame(frame)
    }
    this.animationFrame = this.canvas.requestAnimationFrame(frame)
  },

  onCanvasTouch(event) {
    if (!this.engine || !this.renderer) return
    if (this.loading) return
    const touch = event.touches && event.touches[0]
    if (!touch) return
    const touchX = typeof touch.x === 'number' ? touch.x : (touch.clientX || touch.pageX)
    const touchY = typeof touch.y === 'number' ? touch.y : (touch.clientY || touch.pageY)
    const action = this.renderer.getActionAt(touchX, touchY)

    if (action === 'sound') {
      this.soundEnabled = this.audioManager ? this.audioManager.toggleSound() : !this.soundEnabled
      wx.setStorageSync(STORAGE_KEYS.soundEnabled, this.soundEnabled)
      this.giveFeedback('light')
      return
    }
    if (action === 'pause') {
      if (this.engine.state === GAME_STATE.PLAYING) {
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
      this.engine.start()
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
      this.setGameViewport(GAME_STATE.READY)
      this.setData({ shareVisible: false })
      return
    }
    if (action === 'share') return
    if (this.engine.state === GAME_STATE.PLAYING) {
      this.engine.tap()
    }
  },

  restartGame(startImmediately) {
    this.persistCoinProgress()
    this.setGameViewport(startImmediately ? GAME_STATE.PLAYING : GAME_STATE.READY)
    if (startImmediately) {
      this.engine.start()
      if (this.audioManager) {
        this.audioManager.startMusic()
      }
    }
    this.setData({ shareVisible: false })
    this.giveFeedback('light')
  },

  setGameViewport(state) {
    const layout = this.renderer.getLayout(state)
    this.engine.setViewport(this.renderer.width, layout.playTop, layout.playBottom)
  },

  handleGameOver(resultData) {
    wx.setStorageSync(STORAGE_KEYS.bestScore, resultData.bestScore)
    wx.setStorageSync(STORAGE_KEYS.totalCoins, resultData.totalCoins)
    if (this.audioManager) this.audioManager.play('gameOver')
    if (wx.vibrateShort) wx.vibrateShort({ type: 'medium' })
  },

  persistCoinProgress() {
    if (!this.engine || typeof this.engine.settleRunCoins !== 'function') return null
    const result = this.engine.settleRunCoins()
    if (result.addedCoins > 0) wx.setStorageSync(STORAGE_KEYS.totalCoins, result.totalCoins)
    return result
  },

  giveFeedback(type) {
    if (!this.soundEnabled) return
    this.playTone(type === 'medium' ? 180 : 620, type === 'medium' ? 0.16 : 0.045)
    if (wx.vibrateShort) wx.vibrateShort({ type: type || 'light' })
  },

  giveCoinFeedback() {
    if (!this.soundEnabled) return
    if (this.audioManager) this.audioManager.play('coin')
  },

  givePowerUpFeedback(result) {
    if (!this.soundEnabled) return
    const blocked = result && result.type === 'shield-bubble-block'
    if (this.audioManager) this.audioManager.play(blocked ? 'shield' : 'powerup')
    if (blocked && wx.vibrateShort) wx.vibrateShort({ type: 'light' })
  },

  initAudio() {
    this.audioManager = new AudioManager(wx, {
      soundEnabled: this.soundEnabled,
      musicEnabled: this.musicEnabled,
      soundStorageKey: STORAGE_KEYS.soundEnabled,
      musicStorageKey: STORAGE_KEYS.musicEnabled
    }).init()
    this.audioContext = this.audioManager.audioContext
  },

  playTone(frequency, duration) {
    if (this.audioManager && this.soundEnabled) this.audioManager.playFallback(frequency > 700 ? 'coin' : 'ui', { duration })
  },

  handleTrapAudio(event) {
    if (!this.audioManager || !event || event.type !== 'electric-gate') return
    if (event.state === 'warning') this.audioManager.play('electricWarning')
    if (event.state === 'active') this.audioManager.play('electricArc')
  },

  syncShareButton() {
    const visible = this.engine.state === GAME_STATE.GAME_OVER
    if (!visible) {
      if (this.data.shareVisible) this.setData({ shareVisible: false })
      return
    }
    const rect = this.renderer.getTarget('share')
    if (!rect) return
    const style = `left:${rect.x}px;top:${rect.y}px;width:${rect.width}px;height:${rect.height}px;`
    if (!this.data.shareVisible || this.data.shareStyle !== style) {
      this.setData({ shareVisible: true, shareStyle: style })
    }
  },

  blockTouchMove() {},

  onHide() {
    this.persistCoinProgress()
    if (this.engine && this.engine.state === GAME_STATE.PLAYING) {
      this.engine.pause()
      this.hiddenBySystem = true
    }
    if (this.audioManager) this.audioManager.pauseMusic()
  },

  onShow() {
    if (this.hiddenBySystem) {
      this.hiddenBySystem = false
      this.lastFrameTime = 0
      if (this.engine && this.engine.state === GAME_STATE.PAUSED && this.audioManager) this.audioManager.resumeMusic()
    }
  },

  onUnload() {
    this.persistCoinProgress()
    if (this.canvas && this.animationFrame) {
      this.canvas.cancelAnimationFrame(this.animationFrame)
    }
    this.canvas = null
    if (this.audioManager) this.audioManager.destroy()
    this.audioContext = null
  },

  onShareAppMessage() {
    const score = this.engine ? this.engine.score : 0
    return {
      title: score > 0 ? `I scored ${score} in Birdy Hop!` : 'Birdy Hop',
      path: '/pages/game/game'
    }
  }
})
