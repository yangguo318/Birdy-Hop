'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const WechatGameRuntime = require('../game/wechat-runtime')
const { GAME_STATE } = require('../game/config')

function createHarness() {
  const handlers = {}
  const storage = new Map([
    [WechatGameRuntime.STORAGE_KEYS.bestScore, 7],
    [WechatGameRuntime.STORAGE_KEYS.soundEnabled, true],
    [WechatGameRuntime.STORAGE_KEYS.vibrationEnabled, true],
    [WechatGameRuntime.STORAGE_KEYS.totalCoins, 25]
  ])
  const context = {
    scaleCalls: [],
    scale(x, y) { this.scaleCalls.push([x, y]) }
  }
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context
  }
  const platformImage = {}
  const platform = {
    getWindowInfo: () => ({
      windowWidth: 390,
      windowHeight: 844,
      pixelRatio: 2,
      statusBarHeight: 24,
      safeArea: { top: 24 }
    }),
    getMenuButtonBoundingClientRect: () => ({ left: 285, right: 372, top: 24, bottom: 56 }),
    createCanvas: () => canvas,
    createInnerAudioContext: () => {
      const audio = {
        src: '',
        loop: false,
        volume: 0,
        playCount: 0,
        stopCount: 0,
        pauseCount: 0,
        play() { this.playCount += 1 },
        stop() { this.stopCount += 1 },
        pause() { this.pauseCount += 1 },
        destroy() { this.destroyed = true }
      }
      handlers.audioContexts = handlers.audioContexts || []
      handlers.audioContexts.push(audio)
      return audio
    },
    createImage: () => {
      handlers.imageCreates = (handlers.imageCreates || 0) + 1
      return platformImage
    },
    getStorageSync: (key) => storage.has(key) ? storage.get(key) : '',
    setStorageSync: (key, value) => storage.set(key, value),
    onTouchStart: (handler) => { handlers.touchStart = handler },
    offTouchStart: (handler) => { handlers.offTouchStart = handler },
    onHide: (handler) => { handlers.hide = handler },
    offHide: (handler) => { handlers.offHide = handler },
    onShow: (handler) => { handlers.show = handler },
    offShow: (handler) => { handlers.offShow = handler },
    showShareMenu: (options) => { handlers.shareMenu = options },
    onShareAppMessage: (handler) => { handlers.shareMessage = handler },
    offShareAppMessage: (handler) => { handlers.offShareMessage = handler },
    shareAppMessage: (payload) => { handlers.sharedPayload = payload },
    vibrateShort: () => { handlers.vibrations = (handlers.vibrations || 0) + 1 }
  }

  class FakeRenderer {
    constructor(ctx, width, height, options) {
      this.ctx = ctx
      this.width = width
      this.height = height
      this.options = options
      this.action = null
    }

    getLayout(state) {
      return state === GAME_STATE.READY
        ? { playTop: 200, playBottom: 820 }
        : { playTop: 0, playBottom: 844 }
    }

    getActionAt() {
      return this.action
    }

    renderLoading() {}
    render() {}
  }

  class FakeEngine {
    constructor(options) {
      this.options = options
      this.state = GAME_STATE.READY
      this.score = 0
      this.bestScore = options.bestScore
      this.totalCoins = options.totalCoins
      this.runCoins = 0
      this.committedRunCoins = 0
      this.tapCount = 0
    }

    setViewport(width, top, bottom) {
      this.viewport = { width, top, bottom }
      this.state = GAME_STATE.READY
    }

    start() { this.state = GAME_STATE.PLAYING }
    tap() { this.tapCount += 1 }
    pause() { this.state = GAME_STATE.PAUSED }
    resume() { this.state = GAME_STATE.PLAYING }
    update() {}
    settleRunCoins() {
      const addedCoins = Math.max(0, this.runCoins - this.committedRunCoins)
      this.totalCoins += addedCoins
      this.committedRunCoins = this.runCoins
      return { addedCoins, runCoins: this.runCoins, totalCoins: this.totalCoins }
    }
  }

  const runtime = new WechatGameRuntime(platform, {
    RendererClass: FakeRenderer,
    GameEngineClass: FakeEngine,
    autoStartLoop: false
  })
  return { canvas, context, handlers, platform, platformImage, runtime, storage }
}

test('project is configured with WeChat Mini Game root entry files', () => {
  const root = path.resolve(__dirname, '..')
  const project = JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8'))
  const gameConfig = JSON.parse(fs.readFileSync(path.join(root, 'game.json'), 'utf8'))
  assert.equal(project.compileType, 'game')
  assert.equal(project.appid, 'wx3f11ab201a6a2b50')
  assert.equal(gameConfig.deviceOrientation, 'portrait')
  assert.equal(gameConfig.showStatusBar, false)
  assert.equal(fs.existsSync(path.join(root, 'game.js')), true)
})

test('mini game runtime creates the screen canvas, image factory and avoids the menu capsule', () => {
  const { canvas, context, handlers, platformImage, runtime } = createHarness()
  runtime.start()
  assert.equal(runtime.audioManager.menuMusicAudio.src, 'assets/audio/bgm-menu.mp3')
  assert.equal(runtime.audioManager.menuMusicAudio.playCount, 1)
  assert.equal(canvas.width, 780)
  assert.equal(canvas.height, 1688)
  assert.deepEqual(context.scaleCalls, [[2, 2]])
  assert.deepEqual(runtime.engine.viewport, { width: 390, top: 200, bottom: 820 })
  assert.equal(runtime.engine.bestScore, 7)
  assert.equal(runtime.engine.totalCoins, 25)
  assert.equal(typeof runtime.engine.options.onCoinCollect, 'function')
  assert.equal(typeof runtime.engine.options.onPowerUp, 'function')
  assert.equal(runtime.renderer.options.safeTop, 24)
  assert.equal(runtime.renderer.options.rightInset, 113)
  assert.equal(runtime.renderer.options.controlY, 40)
  assert.equal(runtime.renderer.options.birdSpritePath, 'assets/bird-flap.png')
  assert.equal(runtime.renderer.options.imageFactory(), platformImage)
  assert.equal(handlers.imageCreates, 1)
  runtime.renderer.options.onAssetsReady(false)
  assert.equal(runtime.assetsReady, false)
  runtime.renderer.options.onAssetsReady(true)
  assert.equal(runtime.assetsReady, true)
  assert.equal(typeof handlers.touchStart, 'function')
  assert.equal(typeof handlers.hide, 'function')
  assert.equal(typeof handlers.show, 'function')
  assert.deepEqual(handlers.shareMenu, { withShareTicket: false })
})

test('mini game touch, lifecycle, storage and share actions preserve game behavior', () => {
  const { handlers, runtime, storage } = createHarness()
  runtime.start()
  runtime.loading = false
  const touch = () => handlers.touchStart({ changedTouches: [{ clientX: 120, clientY: 360 }] })

  runtime.renderer.action = 'settings'
  touch()
  assert.equal(runtime.settingsOpen, true)
  runtime.renderer.action = 'settings-vibration'
  touch()
  assert.equal(runtime.vibrationEnabled, false)
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.vibrationEnabled), false)
  runtime.renderer.action = 'settings-close'
  touch()
  assert.equal(runtime.settingsOpen, false)

  runtime.renderer.action = 'shop'
  touch()
  assert.equal(runtime.shopOpen, true)
  assert.equal(runtime.settingsOpen, false)
  runtime.renderer.action = 'shop-next'
  touch()
  assert.equal(runtime.shopPage, 1)
  runtime.renderer.action = 'shop-prev'
  touch()
  assert.equal(runtime.shopPage, 0)
  runtime.renderer.action = 'skin-buy:sunset'
  touch()
  assert.equal(runtime.engine.totalCoins, 5)
  assert.deepEqual(runtime.ownedSkins, ['classic', 'sunset'])
  assert.equal(runtime.selectedSkin, 'sunset')
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.totalCoins), 5)
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.selectedSkin), 'sunset')
  runtime.renderer.action = 'skin-select:classic'
  touch()
  assert.equal(runtime.selectedSkin, 'classic')
  runtime.renderer.action = 'shop-close'
  touch()
  assert.equal(runtime.shopOpen, false)

  runtime.renderer.action = 'start'
  touch()
  assert.equal(runtime.engine.state, GAME_STATE.PLAYING)
  assert.deepEqual(runtime.engine.viewport, { width: 390, top: 0, bottom: 844 })
  assert.equal(runtime.audioManager.menuMusicAudio.stopCount, 1)
  assert.equal(runtime.audioManager.musicAudio.playCount, 1)

  runtime.renderer.action = null
  touch()
  assert.equal(runtime.engine.tapCount, 1)

  runtime.engine.runCoins = 3
  handlers.hide()
  assert.equal(runtime.engine.state, GAME_STATE.PAUSED)
  assert.equal(runtime.hiddenBySystem, true)
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.totalCoins), 8)
  handlers.show()
  assert.equal(runtime.hiddenBySystem, false)

  runtime.persistCoinProgress()
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.totalCoins), 8)
  runtime.engine.runCoins = 5
  runtime.persistCoinProgress()
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.totalCoins), 10)

  runtime.renderer.action = 'sound'
  touch()
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.soundEnabled), false)

  runtime.engine.score = 12
  runtime.renderer.action = 'share'
  touch()
  assert.deepEqual(handlers.sharedPayload, { title: 'I scored 12 in Birdy Hop!' })
  assert.deepEqual(handlers.shareMessage(), { title: 'I scored 12 in Birdy Hop!' })

  runtime.handleGameOver({ bestScore: 12, totalCoins: 34 })
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.bestScore), 12)
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.totalCoins), 34)
  assert.equal(runtime.audioManager.musicAudio.stopCount, 1)
  runtime.destroy()
  assert.equal(handlers.offTouchStart, handlers.touchStart)
  assert.equal(handlers.offHide, handlers.hide)
  assert.equal(handlers.offShow, handlers.show)
  assert.equal(handlers.offShareMessage, handlers.shareMessage)
})

test('pickups play sound without vibration while shield blocks respect the vibration setting', () => {
  const {runtime,handlers} = createHarness()
  runtime.start()
  const sounds = []
  runtime.audioManager.play = name => sounds.push(name)
  const {onPowerUp,onCoinCollect} = runtime.engine.options
  for (const type of Object.keys(require('../game/items').ITEM_DEFINITIONS)) {
    onPowerUp({type})
    assert.equal(sounds.pop(),'powerup')
  }
  onCoinCollect()
  assert.equal(sounds.pop(),'coin')
  runtime.soundEnabled = false
  onPowerUp({type:'magnet'})
  assert.equal(sounds.length,0)
  assert.equal(handlers.vibrations || 0,0)
  runtime.soundEnabled = true
  onPowerUp({type:'shield-bubble-block'})
  assert.deepEqual(sounds,['shield'])
  assert.equal(handlers.vibrations,1)
  runtime.vibrationEnabled = false
  onPowerUp({type:'shield-bubble-block'})
  assert.equal(handlers.vibrations,1)
  runtime.destroy()
})

test('losing a life, hatching and game over play their sounds without vibrating', () => {
  const {runtime,handlers} = createHarness()
  runtime.start()
  assert.equal(runtime.vibrationEnabled,true)
  const sounds=[]
  runtime.audioManager.play=name=>sounds.push(name)
  const {onLifeLost,onRevive,onGameOver}=runtime.engine.options
  onLifeLost()
  onRevive()
  onGameOver({score:5,bestScore:7,runCoins:0,totalCoins:25})
  assert.deepEqual(sounds,['collision','revive','gameOver'])
  assert.equal(handlers.vibrations || 0,0)
  runtime.destroy()
})

test('menu sound and music controls persist independently, space stays quiet on tap', () => {
  const { handlers, runtime, storage } = createHarness()
  runtime.start()
  runtime.loading = false
  const touch = action => {
    runtime.renderer.action = action
    handlers.touchStart({ changedTouches: [{ clientX: 100, clientY: 100 }] })
  }
  touch('settings-sound')
  assert.equal(runtime.audioManager.musicMode, 'menu')
  touch('settings-music')
  assert.equal(storage.get(WechatGameRuntime.STORAGE_KEYS.musicEnabled), false)
  touch('settings-music')
  assert.equal(runtime.audioManager.musicMode, 'menu')
  assert.equal(runtime.soundEnabled, false)
  touch('start')
  runtime.engine.options.onStage('transition')
  runtime.engine.options.onStage('space')
  touch(null)
  assert.equal(runtime.audioManager.musicMode, null)
  runtime.destroy()
})

test('flight music resumes after space and continues through the next transitions', () => {
  const {runtime,handlers} = createHarness()
  runtime.start()
  runtime.loading = false
  runtime.renderer.action = 'start'
  handlers.touchStart({changedTouches:[{clientX:100,clientY:100}]})
  const stage = runtime.engine.options.onStage
  const audio = runtime.audioManager.musicAudio
  runtime.engine.destination = 'space'
  stage('transition')
  assert.equal(audio.stopCount,1)
  stage('space')
  assert.equal(runtime.audioManager.musicMode,null)
  stage('ocean')
  assert.equal(audio.playCount,2)
  for (const level of ['lava','ice']) {
    runtime.engine.destination = level
    stage('transition')
    stage(level)
  }
  assert.equal(audio.playCount,2)
  assert.equal(audio.stopCount,1)
  runtime.destroy()
})
