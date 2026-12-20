'use strict'

// A complete nine-second ice storm cycle, rendered by the same scene code
// used in flight. Clip each viewport so drifting clouds cannot cross panels.
const fs = require('node:fs')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { createCanvas } = require('@napi-rs/canvas')
const { renderDevice } = require('./review')
const { stages } = require('../game/worlds')
const { scene } = require('../game/biomes')

async function capture() {
  const w=360,h=640,fps=30
  const {renderer}=await renderDevice(w,h,0,0)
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
        scene(c,w,h,id,frame/fps,renderer)
        c.restore()
      }
      if (frame===fps) fs.writeFileSync('output/review/landscapes.png',film.toBuffer('image/png'))
      if (!video.stdin.write(film.data())) await once(video.stdin,'drain')
    }
  } finally {
    video.stdin.end()
  }
  if ((await done)[0]) throw Error('Failed to encode landscape preview')
}

capture().catch(error=>{console.error(error);process.exitCode=1})
