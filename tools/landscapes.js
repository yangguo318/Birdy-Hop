'use strict'

// A complete nine-second ice storm cycle, rendered by the same scene code
// used in flight. Clip each viewport so drifting clouds cannot cross panels.
const fs = require('node:fs')
const { spawn, execFileSync } = require('node:child_process')
const { once } = require('node:events')
const { createCanvas } = require('@napi-rs/canvas')
const { renderDevice } = require('./review')
const { stages } = require('../game/worlds')
const { scene } = require('../game/biomes')
const Game = require('../game/engine')
const { seeded, pilot } = require('./balance')

async function capture() {
  const w=360,h=640,fps=30
  const {renderer}=await renderDevice(w,h,0,0)
  const runs=stages.map(({id},i)=>{
    const game=new Game({routeMark:600,random:seeded([3,2,0,4,7][i])})
    game.setViewport(w,0,h)
    game.startRoute(id)
    return game
  })
  const film=createCanvas(w*stages.length,h)
  const c=film.getContext('2d')
  fs.mkdirSync('output/review',{recursive:true})
  const video=spawn('ffmpeg',[
    '-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',film.width+'x'+h,'-r',String(fps),'-i','pipe:0',
    '-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',
    'output/review/landscapes.mp4'
  ],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(video,'close')
  try {
    for (let frame=0;frame<9*fps;frame++) {
      for (const [i,{id}] of stages.entries()) {
        c.save()
        c.translate(w*i,0)
        c.beginPath()
        c.rect(0,0,w,h)
        c.clip()
        const game=runs[i]
        scene(c,w,h,id,game.elapsedSeconds,renderer,null,game.flightDistance)
        c.restore()
        if (frame%2===0) pilot(game,0)
        game.update(1/60)
        game.update(1/60)
      }
      if (frame===fps) fs.writeFileSync('output/review/landscapes.png',film.toBuffer('image/png'))
      if (!video.stdin.write(film.data())) await once(video.stdin,'drain')
    }
  } finally {
    video.stdin.end()
  }
  if ((await done)[0]) throw Error('Failed to encode landscape preview')
  execFileSync('ffmpeg',['-v','error','-y','-i','output/review/landscapes.mp4',
    '-filter_complex','fps=12,scale=900:320:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=2',
    '-loop','0','output/review/landscapes.gif'],{windowsHide:true})
}

capture().catch(error=>{console.error(error);process.exitCode=1})
