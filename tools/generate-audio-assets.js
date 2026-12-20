'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const ROOT = path.resolve(__dirname, '..')
const AUDIO_DIR = path.join(ROOT, 'assets', 'audio')
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg'
const SAMPLE_RATE = 44100

fs.mkdirSync(AUDIO_DIR, { recursive: true })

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

// D major like the two music arrangements. Overlap the decays, with a short
// inharmonic attack for the bell and a warmer fundamental underneath.
function chime(notes, interval, tail, gain) {
  const samples = new Float32Array(Math.ceil(((notes.length-1)*interval+tail)*SAMPLE_RATE))
  for (const [i,note] of notes.entries()) {
    const start = Math.round(i*interval*SAMPLE_RATE)
    const f = 440*2**((note-69)/12)
    for (let j=start;j<samples.length;j++) {
      const t = (j-start)/SAMPLE_RATE
      if (t>=tail) break
      const p = t*2*Math.PI*f
      const level = envelope(t,tail,0.003,0.04)*Math.exp(-3.8*t/tail)
      samples[j] += gain*level*(Math.sin(p)+0.26*Math.sin(p*2.002)+0.19*Math.exp(-42*t)*Math.sin(p*3.86))
    }
  }
  return samples
}

const tones = {
  'sfx-coin': chime([81,86],0.042,0.145,0.36),
  'sfx-ui': renderTone(0.1, [{ frequency: 620, type: 'sine', duration: 0.1, gain: 0.2 }]),
  'sfx-powerup': chime([74,78,81,86],0.061,0.24,0.38),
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
    { frequency: 260, type: 'sine', duration: 0.09, gain: 0.2 },
    { frequency: 340, type: 'triangle', start: 0.1, duration: 0.09, gain: 0.16 },
    { frequency: 260, type: 'sine', start: 0.2, duration: 0.09, gain: 0.18 }
  ]),
  'sfx-electric-arc': renderTone(0.32, [
    { frequency: 140, type: 'sine', duration: 0.1, gain: 0.24 },
    { frequency: 520, type: 'triangle', start: 0.055, duration: 0.085, gain: 0.11 },
    { frequency: 220, type: 'sine', start: 0.13, duration: 0.19, gain: 0.2 }
  ])
}

const pickupsOnly = process.argv.includes('--pickups')
if (!pickupsOnly) require('./score')
const names = pickupsOnly ? ['sfx-coin','sfx-powerup'] : Object.keys(tones)
names.forEach(name => {
  const wavPath = path.join(AUDIO_DIR, `${name}.wav`)
  writeWav(wavPath, tones[name])
  encodeMp3(wavPath, path.join(AUDIO_DIR, `${name}.mp3`), '64k')
})

console.log('Generated', names.length, 'sound effects in', AUDIO_DIR)
