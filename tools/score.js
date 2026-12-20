'use strict'

const {execFileSync} = require('node:child_process')
const {render,rate} = require('./music')
const assert = require('node:assert/strict')

const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg'
const format = ['-f','f32le','-ar',String(rate),'-ac','2']
const checkOnly = process.argv.includes('--check')

function levels(input) {
  const {stderr,status,error} = require('node:child_process').spawnSync(ffmpeg,
    ['-hide_banner','-nostats', ...format, '-i','pipe:0','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],
    {input,encoding:'utf8'})
  if (status !== 0) throw error || new Error(stderr)
  const loudness = Number(/I:\s+(-?[\d.]+) LUFS/.exec(stderr)[1])
  const peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(stderr)[1])
  return {loudness,peak}
}

for (const [mode,bpm,target] of [['menu',100,-18],['main',126,-17]]) {
  const file = 'assets/audio/bgm-'+mode+'.mp3'
  if (!checkOnly) {
    const pcm = Buffer.from(render(mode==='main').buffer)
    const {loudness,peak} = levels(pcm)
    const gain = Math.min(target-loudness,-1.6-peak)
    execFileSync(ffmpeg,['-v','error','-y', ...format,'-i','pipe:0','-af','volume='+gain+'dB',
      '-c:a','libmp3lame','-b:a','112k','-write_xing','1',file],{input:pcm})
  }
  const decoded = execFileSync(ffmpeg,['-v','error','-i',file,...format,'pipe:1'],{maxBuffer:40000000})
  const {loudness,peak} = levels(decoded)
  const frames = decoded.length/8
  const seam = Math.max(...[0,4].map(i => Math.abs(decoded.readFloatLE(i)-decoded.readFloatLE(decoded.length-8+i))))
  console.log(mode, bpm+' BPM,', (frames/rate).toFixed(3)+' s,', loudness+' LUFS,', peak+' dBTP, seam',seam.toFixed(5))
  assert.equal(frames,Math.round(32*4*60*rate/bpm))
  assert.ok(seam < 0.05 && peak < -1 && Math.abs(loudness-target)<1)
}
