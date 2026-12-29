'use strict'

// Record a reproducible tap-only flight with the actual music/SFX volume changes.
// The preview starts at the menu and cuts to a busy section of a longer run.
const fs = require('node:fs')
const {execFileSync,spawn} = require('node:child_process')
const {once} = require('node:events')
const {createCanvas} = require('@napi-rs/canvas')
const {renderDevice} = require('./review')
const {seeded,pilot} = require('./balance')
const Game = require('../game/engine')
const AudioManager = require('../game/audio-manager')
const {GAME_STATE} = require('../game/config')

const rate = 44100
const fps = 30
const menuSeconds = 6, seconds = 30, skip = 1260
const dir = 'output/review/'
const mix = new Float32Array(rate*seconds*2)
const channels = []
let tick = 0
const platform = {
  createWebAudioContext: () => ({get currentTime() { return tick/60 }}),
  createInnerAudioContext() {
    const channel = {
      play() {
        if (!this.pcm) {
          const data = execFileSync('ffmpeg',['-v','error','-i',this.src,'-ar',String(rate),'-ac','2','-f','f32le','pipe:1'],{maxBuffer:40000000})
          this.pcm = new Float32Array(data.buffer,data.byteOffset,data.length/4)
        }
        this.playing = true
      },
      pos:0,
      stop() { this.playing=false; this.pos=0 }
    }
    channels.push(channel)
    return channel
  }
}
const audio = new AudioManager(platform).init()
function mixTick() {
  audio.updateMix(1/60)
  const start = tick*rate*2/60
  for (const ch of channels) {
    if (!ch.playing) continue
    for (let i=0; i<rate*2/60; i++) {
      if (ch.pos===ch.pcm.length) {
        if (!ch.loop) { ch.stop(); break }
        ch.pos=0
      }
      mix[start+i] += ch.pcm[ch.pos++]*ch.volume
    }
  }
  tick++
}

async function record() {
  fs.mkdirSync(dir,{recursive:true})
  fs.mkdirSync('.tmp',{recursive:true})
  const w=390,h=844
  const {renderer:r} = await renderDevice(w,h,47,113)
  const canvas = createCanvas(w*2,h*2)
  r.ctx = canvas.getContext('2d')
  r.ctx.scale(2,2)
  r.flock = require('../game/plumage')(r.ctx)
  let live = false
  const events = []
  function cue(name) {
    if (live && audio.play(name)) events.push(name)
  }
  const game = new Game({
    random:seeded(192),bestScore:213,
    onCoinCollect:()=>cue('coin'),
    onPowerUp:p=>cue(p.type==='shield-bubble-block' ? 'shield' : 'powerup'),
    onLifeLost:()=>cue('collision'), onRevive:()=>cue('revive'),
    onTrapState:t=>{
      if (t.type==='electric-gate' && t.state!=='cooldown') cue(t.state==='active' ? 'electricArc' : 'electricWarning')
    }
  })
  const video = spawn('ffmpeg',['-y','-v','error','-f','rawvideo','-pix_fmt','rgba','-s','780x1688','-r',String(fps),'-i','pipe:0',
    '-c:v','libx264','-pix_fmt','yuv420p','-preset','veryfast','-crf','21','.tmp/flight-video.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done = once(video,'close')
  const ui = {selectedSkin:'sky',soundEnabled:true,totalCoins:345,musicEnabled:true}
  async function frame() {
    r.render(game,{...ui,menuTime:tick/60})
    if (!video.stdin.write(canvas.data())) await once(video.stdin,'drain')
  }
  audio.startMenuMusic()
  while (tick<menuSeconds*60) {
    await frame()
    mixTick()
    mixTick()
  }
  game.setViewport(w,0,h)
  game.start()
  for (let i=0;i<skip+(seconds-menuSeconds)*60;i++) {
    if (i===skip) {
      live=true
      audio.startMusic(true)
      cue('ui')
    }
    if (game.state===GAME_STATE.PLAYING && i%3===0) pilot(game,0)
    game.update(1/60)
    if (live) {
      mixTick()
      if (i%2===1) await frame()
    }
  }
  video.stdin.end()
  if ((await done)[0]) throw Error('Video encoding failed')
  if (!events.includes('electricWarning') || !events.includes('powerup') || !events.includes('shield')) {
    throw Error('The recorded run missed a required cue: '+events.join(' '))
  }
  execFileSync('ffmpeg',['-v','error','-y','-i','.tmp/flight-video.mp4','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0',
    '-af','volume=6dB,afade=t=out:st=29:d=1','-c:a','aac','-b:a','128k','-c:v','copy','-movflags','+faststart',
    dir+'flight-mix.mp4'],{input:Buffer.from(mix.buffer)})
  console.log('Score',game.score,'cues',events.join(' '))
  audio.destroy()
}

record().catch(error=>{console.error(error);process.exitCode=1})
