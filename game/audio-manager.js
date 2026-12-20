'use strict'

const AUDIO_ASSETS = Object.freeze({
  bgm: 'assets/audio/bgm-main.mp3',
  menuBgm: 'assets/audio/bgm-menu.mp3',
  coin: 'assets/audio/sfx-coin.mp3',
  ui: 'assets/audio/sfx-ui.mp3',
  powerup: 'assets/audio/sfx-powerup.mp3',
  shield: 'assets/audio/sfx-shield.mp3',
  collision: 'assets/audio/sfx-collision.mp3',
  revive: 'assets/audio/sfx-revive.mp3',
  gameOver: 'assets/audio/sfx-game-over.mp3',
  electricWarning: 'assets/audio/sfx-electric-warning.mp3',
  electricArc: 'assets/audio/sfx-electric-arc.mp3'
})

const FLIGHT_VOLUME = 0.2
const SFX_RULES = Object.freeze({
  coin: { minInterval: 0.045, volume: 0.29 },
  ui: { minInterval: 0.08, volume: 0.26 },
  powerup: { minInterval: 0.08, volume: 0.34, duck: 0.27 },
  shield: { minInterval: 0.12, volume: 0.37, duck: 0.25 },
  collision: { minInterval: 0.18, volume: 0.42, duck: 0.35 },
  revive: { minInterval: 0.18, volume: 0.36, duck: 0.36 },
  gameOver: { minInterval: 0.3, volume: 0.44 },
  electricWarning: { minInterval: 0.42, volume: 0.48, duck: 0.32 },
  electricArc: { minInterval: 0.24, volume: 0.37, duck: 0.25 }
})

const FALLBACK_PATTERNS = Object.freeze({
  coin: [[880, 0.054, 'sine'], [1175, 0.11, 'sine']],
  ui: [[620, 0.045, 'sine']],
  powerup: [[587, 0.078, 'sine'], [740, 0.078, 'sine'], [880, 0.078, 'sine'], [1175, 0.16, 'sine']],
  shield: [[180, 0.08, 'sine'], [420, 0.12, 'triangle']],
  collision: [[180, 0.14, 'sine'], [120, 0.22, 'triangle'], [72, 0.26, 'sine']],
  revive: [[330, 0.09, 'sine'], [520, 0.1, 'triangle'], [780, 0.15, 'sine']],
  gameOver: [[330, 0.16, 'sine'], [247, 0.2, 'triangle'], [196, 0.3, 'sine']],
  electricWarning: [[260, 0.08, 'sine'], [340, 0.08, 'triangle'], [260, 0.08, 'sine']],
  electricArc: [[140, 0.07, 'sine'], [520, 0.055, 'triangle'], [220, 0.11, 'sine']]
})

class AudioManager {
  constructor(platform, options) {
    const settings = options || {}
    this.platform = platform || {}
    this.assetPaths = { ...AUDIO_ASSETS, ...(settings.assetPaths || {}) }
    this.soundEnabled = settings.soundEnabled !== false
    this.musicEnabled = settings.musicEnabled !== false
    this.soundStorageKey = settings.soundStorageKey || 'birdyHop.soundEnabled'
    this.musicStorageKey = settings.musicStorageKey || 'birdyHop.musicEnabled'
    this.audioContext = null
    this.musicAudio = null
    this.menuMusicAudio = null
    this.sfxAudio = Object.create(null)
    this.lastPlayedAt = Object.create(null)
    this.musicStarted = false
    this.musicMode = null
    this.duckRemaining = 0
    this.flightVolume = FLIGHT_VOLUME
  }

  init() {
    this.soundEnabled = this.readSetting(this.soundStorageKey, this.soundEnabled)
    this.musicEnabled = this.readSetting(this.musicStorageKey, this.musicEnabled)
    if (this.platform.createWebAudioContext) {
      try {
        this.audioContext = this.platform.createWebAudioContext()
      } catch (error) {
        this.audioContext = null
      }
    }
    if (this.platform.createInnerAudioContext) {
      this.musicAudio = this.createMusicAudio(this.assetPaths.bgm, FLIGHT_VOLUME)
    }
    return this
  }

  createMusicAudio(source, volume) {
    if (!this.platform.createInnerAudioContext || !source) return null
    try {
      const audio = this.platform.createInnerAudioContext()
      if (!audio) return null
      audio.src = source
      audio.loop = true
      audio.volume = volume
      return audio
    } catch (error) {
      return null
    }
  }

  getMenuMusicAudio() {
    if (!this.menuMusicAudio) {
      this.menuMusicAudio = this.createMusicAudio(this.assetPaths.menuBgm, 0.16)
    }
    return this.menuMusicAudio
  }

  readSetting(key, fallback) {
    if (!this.platform.getStorageSync) return fallback
    const value = this.platform.getStorageSync(key)
    return value === '' || typeof value === 'undefined' ? fallback : Boolean(value)
  }

  persistSetting(key, value) {
    if (this.platform.setStorageSync) this.platform.setStorageSync(key, value)
  }

  setSoundEnabled(enabled) {
    this.soundEnabled = Boolean(enabled)
    this.persistSetting(this.soundStorageKey, this.soundEnabled)
    return this.soundEnabled
  }

  toggleSound() {
    return this.setSoundEnabled(!this.soundEnabled)
  }

  setMusicEnabled(enabled, mode) {
    this.musicEnabled = Boolean(enabled)
    this.persistSetting(this.musicStorageKey, this.musicEnabled)
    if (this.musicEnabled) {
      if (mode === 'menu') this.startMenuMusic()
      else this.startMusic()
    } else {
      this.stopMusic(true)
      this.stopMenuMusic(true)
    }
    return this.musicEnabled
  }

  toggleMusic() {
    return this.setMusicEnabled(!this.musicEnabled)
  }

  startMusic(fadeIn = false) {
    if (!this.musicEnabled || !this.musicAudio || typeof this.musicAudio.play !== 'function') return false
    this.stopMenuMusic()
    try {
      this.duckRemaining = 0
      this.flightVolume = fadeIn ? 0.04 : FLIGHT_VOLUME
      this.musicAudio.volume = this.flightVolume
      this.musicAudio.play()
      this.musicStarted = true
      this.musicMode = 'gameplay'
      return true
    } catch (error) {
      return false
    }
  }

  // Use the game clock so pause, backgrounding and mute never leave a timer running.
  updateMix(delta) {
    if (this.musicMode !== 'gameplay' || !(delta > 0)) return
    const target = this.duckRemaining > 0 ? FLIGHT_VOLUME*0.7 : FLIGHT_VOLUME
    this.duckRemaining = Math.max(0, this.duckRemaining-delta)
    if (this.flightVolume === target) return
    this.flightVolume = target < this.flightVolume
      ? Math.max(target, this.flightVolume-delta*1.2)
      : Math.min(target, this.flightVolume+delta*0.48)
    try { this.musicAudio.volume = this.flightVolume } catch (error) {}
  }

  startMenuMusic() {
    const audio = this.getMenuMusicAudio()
    if (!this.musicEnabled || !audio || typeof audio.play !== 'function') return false
    this.stopMusic()
    try {
      audio.play()
      this.musicStarted = true
      this.musicMode = 'menu'
      return true
    } catch (error) {
      return false
    }
  }

  pauseMusic() {
    ;[this.musicAudio, this.menuMusicAudio].forEach((audio) => {
      if (!audio || typeof audio.pause !== 'function') return
      try { audio.pause() } catch (error) {}
    })
  }

  resumeMusic() {
    if (!this.musicEnabled) return
    if (this.musicMode === 'menu') this.startMenuMusic()
    else if (this.musicMode === 'gameplay') this.startMusic()
  }

  stopMusic(force) {
    if (!this.musicAudio || (!force && this.musicMode !== 'gameplay')) return
    try {
      if (typeof this.musicAudio.stop === 'function') this.musicAudio.stop()
      else if (typeof this.musicAudio.pause === 'function') this.musicAudio.pause()
      if (this.musicMode === 'gameplay') {
        this.musicStarted = false
        this.musicMode = null
      }
    } catch (error) {}
  }

  stopMenuMusic(force) {
    if (!this.menuMusicAudio || (!force && this.musicMode !== 'menu')) return
    try {
      if (typeof this.menuMusicAudio.stop === 'function') this.menuMusicAudio.stop()
      else if (typeof this.menuMusicAudio.pause === 'function') this.menuMusicAudio.pause()
      if (this.musicMode === 'menu') {
        this.musicStarted = false
        this.musicMode = null
      }
    } catch (error) {}
  }

  play(name, options) {
    if (!this.soundEnabled || !name) return false
    const rule = SFX_RULES[name] || { minInterval: 0.05, volume: 0.5 }
    const now = this.audioContext && Number.isFinite(this.audioContext.currentTime)
      ? this.audioContext.currentTime
      : Date.now() / 1000
    if (now - this.lastPlayedAt[name] < rule.minInterval) return false
    this.lastPlayedAt[name] = now

    const audio = this.getSfxAudio(name, rule.volume)
    let played = false
    if (audio && typeof audio.play === 'function') {
      try {
        if (typeof audio.stop === 'function') audio.stop()
        audio.volume = options && Number.isFinite(options.volume) ? options.volume : rule.volume
        audio.play()
        played = true
      } catch (error) {}
    }
    if (!played) played = this.playFallback(name, options)
    if (played && rule.duck && this.musicMode === 'gameplay') {
      this.duckRemaining = Math.max(this.duckRemaining, rule.duck)
    }
    return played
  }

  getSfxAudio(name, volume) {
    if (!this.platform.createInnerAudioContext || !this.assetPaths[name]) return null
    if (!this.sfxAudio[name]) {
      try {
        const audio = this.platform.createInnerAudioContext()
        audio.src = this.assetPaths[name]
        audio.loop = false
        audio.volume = volume
        this.sfxAudio[name] = audio
      } catch (error) {
        return null
      }
    }
    return this.sfxAudio[name]
  }

  playFallback(name, options) {
    const audio = this.audioContext
    const pattern = FALLBACK_PATTERNS[name]
    if (!audio || !pattern || !audio.createOscillator || !audio.createGain) return false
    try {
      let offset = 0
      pattern.forEach(([frequency, duration, type]) => {
        const oscillator = audio.createOscillator()
        const gain = audio.createGain()
        const now = audio.currentTime + offset
        oscillator.type = type
        oscillator.frequency.setValueAtTime(frequency, now)
        gain.gain.setValueAtTime(0.045 * ((options && options.volume) || 1), now)
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
        oscillator.connect(gain)
        gain.connect(audio.destination)
        oscillator.start(now)
        oscillator.stop(now + duration)
        offset += duration * 0.78
      })
      return true
    } catch (error) {
      return false
    }
  }

  destroy() {
    Object.values(this.sfxAudio).forEach((audio) => {
      try { if (audio.stop) audio.stop() } catch (error) {}
      try { if (audio.destroy) audio.destroy() } catch (error) {}
    })
    this.stopMusic(true)
    this.stopMenuMusic(true)
    try { if (this.musicAudio && this.musicAudio.destroy) this.musicAudio.destroy() } catch (error) {}
    try { if (this.menuMusicAudio && this.menuMusicAudio.destroy) this.menuMusicAudio.destroy() } catch (error) {}
    try { if (this.audioContext && this.audioContext.close) this.audioContext.close() } catch (error) {}
    this.sfxAudio = Object.create(null)
    this.musicAudio = null
    this.menuMusicAudio = null
    this.audioContext = null
  }
}

AudioManager.AUDIO_ASSETS = AUDIO_ASSETS
AudioManager.SFX_RULES = SFX_RULES

module.exports = AudioManager
