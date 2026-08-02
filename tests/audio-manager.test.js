'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const AudioManager = require('../game/audio-manager')

function createAudioHarness() {
  const storage = new Map()
  const created = []
  const platform = {
    getStorageSync: (key) => storage.has(key) ? storage.get(key) : '',
    setStorageSync: (key, value) => storage.set(key, value),
    createInnerAudioContext: () => {
      const audio = {
        playCount: 0,
        stopCount: 0,
        play() { this.playCount += 1 },
        stop() { this.stopCount += 1 },
        pause() { this.pauseCount = (this.pauseCount || 0) + 1 },
        destroy() { this.destroyed = true }
      }
      created.push(audio)
      return audio
    }
  }
  return { platform, storage, created }
}

test('audio manager loads local BGM and SFX assets with persisted independent toggles', () => {
  const root = path.resolve(__dirname, '..')
  const { platform, storage, created } = createAudioHarness()
  const manager = new AudioManager(platform).init()

  assert.equal(manager.musicAudio.src, 'assets/audio/bgm-main.mp3')
  assert.equal(manager.musicAudio.loop, true)
  assert.equal(manager.musicAudio.volume, 0.2)
  manager.play('coin')
  assert.equal(created.length, 2)
  assert.equal(created[1].src, 'assets/audio/sfx-coin.mp3')
  assert.equal(created[1].playCount, 1)

  assert.equal(manager.toggleSound(), false)
  assert.equal(storage.get('birdyHop.soundEnabled'), false)
  assert.equal(manager.play('coin'), false)
  assert.equal(manager.toggleMusic(), false)
  assert.equal(storage.get('birdyHop.musicEnabled'), false)
  assert.equal(manager.musicAudio.stopCount, 1)
  manager.destroy()
  assert.equal(manager.musicAudio, null)
  assert.equal(fs.existsSync(path.join(root, 'assets', 'audio', 'bgm-main.mp3')), true)
  assert.equal(fs.existsSync(path.join(root, 'assets', 'audio', 'bgm-menu.mp3')), true)
})

test('audio manager throttles repeated SFX and resumes music after pause', () => {
  const { platform, created } = createAudioHarness()
  const manager = new AudioManager(platform).init()
  assert.equal(manager.startMusic(), true)
  assert.equal(manager.musicAudio.playCount, 1)
  assert.equal(manager.play('electricArc'), true)
  assert.equal(manager.play('electricArc'), false)
  assert.equal(created[1].playCount, 1)
  manager.pauseMusic()
  manager.resumeMusic()
  assert.equal(manager.musicAudio.playCount, 2)
  manager.destroy()
})

test('audio manager switches between menu and gameplay music', () => {
  const { platform } = createAudioHarness()
  const manager = new AudioManager(platform).init()

  assert.equal(manager.startMenuMusic(), true)
  assert.equal(manager.menuMusicAudio.src, 'assets/audio/bgm-menu.mp3')
  assert.equal(manager.menuMusicAudio.loop, true)
  assert.equal(manager.menuMusicAudio.volume, 0.16)
  assert.equal(manager.musicAudio.playCount, 0)

  assert.equal(manager.startMusic(), true)
  assert.equal(manager.menuMusicAudio.stopCount, 1)
  assert.equal(manager.musicAudio.playCount, 1)
  assert.equal(manager.musicMode, 'gameplay')

  manager.stopMusic()
  assert.equal(manager.musicAudio.stopCount, 1)
  assert.equal(manager.musicStarted, false)
  manager.destroy()
})
