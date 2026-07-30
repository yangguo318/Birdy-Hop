'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const ROOT = path.resolve(__dirname, '..')
const AUDIO_DIR = path.join(ROOT, 'assets', 'audio')
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg'
const SAMPLE_RATE = 44100

fs.mkdirSync(AUDIO_DIR, { recursive: true })

function noteFrequency(note) {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(note)
  if (!match) return 440
  const names = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0
  const midi = (Number(match[3]) + 1) * 12 + names[match[1]] + accidental
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function envelope(t, duration, attack = 0.012, release = 0.08) {
  const attackLevel = Math.min(1, t / attack)
  const releaseLevel = Math.min(1, Math.max(0, (duration - t) / release))
  return Math.max(0, Math.min(1, attackLevel, releaseLevel))
}

function oscillator(type, frequency, t) {
  const phase = (frequency * t) % 1
  if (type === 'triangle') return 1 - 4 * Math.abs(Math.round(phase) - phase)
  if (type === 'square') return phase < 0.5 ? 1 : -1
  if (type === 'sawtooth') return phase * 2 - 1
  return Math.sin(phase * Math.PI * 2)
}

function writeWav(filePath, samples) {
  const dataSize = samples.length * 2
  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(SAMPLE_RATE, 24)
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)
  samples.forEach((sample, index) => buffer.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sample * 32767))), 44 + index * 2))
  fs.writeFileSync(filePath, buffer)
}

function encodeMp3(wavPath, mp3Path, bitrate) {
  const result = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', wavPath, '-codec:a', 'libmp3lame', '-b:a', bitrate, mp3Path], { stdio: 'inherit' })
  if (result.error || result.status !== 0) throw result.error || new Error(`ffmpeg exited with ${result.status}`)
  fs.unlinkSync(wavPath)
}

function renderTone(duration, layers) {
  const sampleCount = Math.ceil(duration * SAMPLE_RATE)
  const samples = new Float32Array(sampleCount)
  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / SAMPLE_RATE
    let value = 0
    layers.forEach((layer) => {
      const start = layer.start || 0
      const local = time - start
      if (local < 0 || local > layer.duration) return
      const shape = oscillator(layer.type || 'sine', layer.frequency, local)
      value += shape * (layer.gain || 0.2) * envelope(local, layer.duration, layer.attack, layer.release)
    })
    samples[index] = Math.tanh(value * 1.8)
  }
  return samples
}

function playInstrument(kind, frequency, time, duration) {
  if (time < 0 || time > duration) return 0
  const attack = Math.min(1, time / 0.012)
  if (kind === 'piano') {
    const body = Math.exp(-time * 2.65)
    const hammer = Math.exp(-time * 10.5)
    return attack * (
      body * (
        Math.sin(time * frequency * Math.PI * 2) * 0.68 +
        Math.sin(time * frequency * 2 * Math.PI * 2) * 0.2 +
        Math.sin(time * frequency * 3 * Math.PI * 2) * 0.08 +
        Math.sin(time * frequency * 4 * Math.PI * 2) * 0.04
      ) +
      hammer * Math.sin(time * frequency * 6 * Math.PI * 2) * 0.035
    )
  }
  if (kind === 'softLead') {
    const decay = 0.72 + 0.28 * Math.exp(-time * 1.1)
    return attack * decay * (
      Math.sin(time * frequency * Math.PI * 2) * 0.76 +
      Math.sin(time * frequency * 2 * Math.PI * 2) * 0.17 +
      Math.sin(time * frequency * 3 * Math.PI * 2) * 0.07
    )
  }
  if (kind === 'kalimba') {
    const decay = Math.exp(-time * 4.8)
    return attack * decay * (
      Math.sin(time * frequency * Math.PI * 2) * 0.78 +
      Math.sin(time * frequency * 2.01 * Math.PI * 2) * 0.17 +
      Math.sin(time * frequency * 3.96 * Math.PI * 2) * 0.05
    )
  }
  if (kind === 'marimba') {
    const decay = Math.exp(-time * 3.4)
    return attack * decay * (
      Math.sin(time * frequency * Math.PI * 2) * 0.82 +
      Math.sin(time * frequency * 2.98 * Math.PI * 2) * 0.12 +
      Math.sin(time * frequency * 5.02 * Math.PI * 2) * 0.04
    )
  }
  const decay = Math.exp(-time * 5.6)
  return attack * decay * (
    oscillator('triangle', frequency, time) * 0.72 +
    Math.sin(time * frequency * 2 * Math.PI * 2) * 0.2 +
    Math.sin(time * frequency * 3 * Math.PI * 2) * 0.08
  )
}

function renderBgm() {
  const bpm = 112
  const beat = 60 / bpm
  const duration = beat * 128
  const sampleCount = duration * SAMPLE_RATE
  const samples = new Float32Array(sampleCount)
  const melodySections = [
    [
      'C5', 'E5', 'G5', null, 'G5', 'E5', 'D5', 'E5',
      'A4', 'C5', 'E5', 'G5', 'E5', 'D5', 'C5', null,
      'F5', 'A5', 'G5', 'E5', 'D5', 'C5', 'D5', 'E5',
      'G5', 'A5', 'G5', 'E5', 'D5', 'C5', 'D5', null
    ],
    [
      'E5', 'G5', 'A5', null, 'C6', 'A5', 'G5', 'E5',
      'F5', 'A5', 'C6', 'A5', 'G5', 'E5', 'D5', null,
      'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'A5', 'C6',
      'A5', 'G5', 'E5', 'D5', 'E5', 'D5', 'C5', null
    ],
    [
      'G5', 'B5', 'D6', 'B5', 'A5', 'G5', 'E5', null,
      'C6', 'B5', 'A5', 'G5', 'E5', 'D5', 'C5', 'E5',
      'B5', 'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'A5',
      'D6', 'B5', 'A5', 'G5', 'E5', 'D5', 'G5', null
    ],
    [
      'C6', 'A5', 'G5', 'E5', 'D5', 'E5', 'G5', 'A5',
      'E5', 'G5', 'A5', 'C6', 'A5', 'G5', 'E5', null,
      'G5', 'E5', 'D5', 'C5', 'D5', 'E5', 'G5', 'A5',
      'G5', 'E5', 'D5', 'C5', 'A4', 'C5', 'D5', null
    ]
  ]
  const getMelodyEvent = (beatIndex) => {
    const normalized = ((beatIndex % 128) + 128) % 128
    const eventSection = Math.floor(normalized / 32)
    const eventIndex = normalized % 32
    return {
      note: melodySections[eventSection][eventIndex],
      kind: 'piano'
    }
  }
  const chordSections = [
    [['C3', 'E3', 'G3'], ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['G2', 'B2', 'D3'], ['C3', 'E3', 'G3'], ['F2', 'A2', 'C3'], ['A2', 'C3', 'E3'], ['G2', 'B2', 'D3']],
    [['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'], ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['D3', 'F3', 'A3'], ['G2', 'B2', 'D3']],
    [['F2', 'A2', 'C3'], ['G2', 'B2', 'D3'], ['C3', 'E3', 'G3'], ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['C3', 'E3', 'G3'], ['D3', 'F3', 'A3'], ['G2', 'B2', 'D3']],
    [['C3', 'E3', 'G3'], ['G2', 'B2', 'D3'], ['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['C3', 'E3', 'G3'], ['F2', 'A2', 'C3'], ['D3', 'F3', 'A3'], ['G2', 'B2', 'D3']]
  ]
  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / SAMPLE_RATE
    const beatPosition = time / beat
    const section = Math.floor(beatPosition / 32) % melodySections.length
    const melodyIndex = Math.floor(beatPosition)
    const currentMelody = getMelodyEvent(melodyIndex)
    const previousMelody = getMelodyEvent(melodyIndex - 1)
    const melodyTime = (beatPosition % 1) * beat
    const melodyNote = currentMelody.note || previousMelody.note
    let melodyValue = melodyNote
      ? playInstrument(currentMelody.note ? currentMelody.kind : previousMelody.kind, noteFrequency(melodyNote), melodyTime, beat * 1.06) * 0.115
      : 0
    if (melodyTime < beat * 0.06 && previousMelody.note) {
      melodyValue += playInstrument(previousMelody.kind, noteFrequency(previousMelody.note), melodyTime + beat, beat * 1.06) * 0.03
    }
    const chordIndex = Math.floor((beatPosition % 32) / 4)
    const chord = chordSections[section][chordIndex]
    const chordTime = (beatPosition % 4) * beat
    const chordEnvelope = envelope(chordTime, beat * 4, 0.24, 0.52)
    const padValue = chord.reduce((sum, note, chordNoteIndex) => {
      const gain = chordNoteIndex === 0 ? 0.026 : 0.016
      return sum + oscillator('sine', noteFrequency(note), chordTime) * gain
    }, 0) * chordEnvelope
    const strumTime = (beatPosition % 2) * beat
    const strum = chord.reduce((sum, note, chordNoteIndex) => {
      const local = strumTime - chordNoteIndex * 0.018
      return sum + playInstrument('pluck', noteFrequency(note) * 2, local, beat * 1.15) * 0.02
    }, 0)
    const beatInBar = Math.floor(beatPosition) % 4
    const bassTime = (beatPosition % 1) * beat
    const bass = beatInBar % 2 === 0
      ? oscillator('sine', noteFrequency(chord[0]), bassTime) * envelope(bassTime, beat * 0.82, 0.025, 0.3) * 0.078
      : 0
    const blockTime = (beatPosition % 1) * beat
    const woodblock = beatInBar % 2 === 1
      ? playInstrument('marimba', 720, blockTime, beat * 0.32) * 0.012
      : 0
    samples[index] = Math.tanh((melodyValue + padValue + strum + bass + woodblock) * 1.42)
  }
  return samples
}

const tones = {
  'sfx-coin': renderTone(0.2, [
    { frequency: 880, type: 'triangle', duration: 0.08, gain: 0.24 },
    { frequency: 1320, type: 'sine', start: 0.055, duration: 0.14, gain: 0.22 }
  ]),
  'sfx-ui': renderTone(0.1, [{ frequency: 620, type: 'sine', duration: 0.1, gain: 0.2 }]),
  'sfx-powerup': renderTone(0.3, [
    { frequency: 440, type: 'triangle', duration: 0.1, gain: 0.18 },
    { frequency: 660, type: 'triangle', start: 0.08, duration: 0.11, gain: 0.2 },
    { frequency: 990, type: 'sine', start: 0.17, duration: 0.13, gain: 0.22 }
  ]),
  'sfx-shield': renderTone(0.28, [
    { frequency: 180, type: 'sine', duration: 0.12, gain: 0.18 },
    { frequency: 420, type: 'triangle', start: 0.08, duration: 0.2, gain: 0.2 }
  ]),
  'sfx-collision': renderTone(0.42, [
    { frequency: 180, type: 'sine', duration: 0.2, gain: 0.34, release: 0.15 },
    { frequency: 120, type: 'triangle', start: 0.07, duration: 0.27, gain: 0.22, release: 0.18 },
    { frequency: 60, type: 'sine', start: 0.13, duration: 0.31, gain: 0.16, release: 0.22 }
  ]),
  'sfx-revive': renderTone(0.42, [
    { frequency: 330, type: 'sine', duration: 0.14, gain: 0.16 },
    { frequency: 520, type: 'triangle', start: 0.1, duration: 0.16, gain: 0.18 },
    { frequency: 780, type: 'sine', start: 0.22, duration: 0.2, gain: 0.2 }
  ]),
  'sfx-game-over': renderTone(0.68, [
    { frequency: 330, type: 'sine', duration: 0.2, gain: 0.16, release: 0.14 },
    { frequency: 247, type: 'triangle', start: 0.16, duration: 0.26, gain: 0.15, release: 0.18 },
    { frequency: 196, type: 'sine', start: 0.36, duration: 0.34, gain: 0.17, release: 0.26 }
  ]),
  'sfx-electric-warning': renderTone(0.3, [
    { frequency: 220, type: 'square', duration: 0.08, gain: 0.16 },
    { frequency: 330, type: 'square', start: 0.1, duration: 0.08, gain: 0.16 },
    { frequency: 220, type: 'square', start: 0.2, duration: 0.08, gain: 0.16 }
  ]),
  'sfx-electric-arc': renderTone(0.28, [
    { frequency: 95, type: 'sawtooth', duration: 0.08, gain: 0.22 },
    { frequency: 720, type: 'square', start: 0.05, duration: 0.07, gain: 0.18 },
    { frequency: 160, type: 'sawtooth', start: 0.12, duration: 0.15, gain: 0.2 }
  ])
}

const bgmPath = path.join(AUDIO_DIR, 'bgm-main.wav')
writeWav(bgmPath, renderBgm())
encodeMp3(bgmPath, path.join(AUDIO_DIR, 'bgm-main.mp3'), '96k')

Object.entries(tones).forEach(([name, samples]) => {
  const wavPath = path.join(AUDIO_DIR, `${name}.wav`)
  writeWav(wavPath, samples)
  encodeMp3(wavPath, path.join(AUDIO_DIR, `${name}.mp3`), '64k')
})

console.log(`Generated ${Object.keys(tones).length + 1} audio assets in ${AUDIO_DIR}`)
