'use strict'

// Capture unmodified first encounters in five practice runs. The pilot uses
// the same tap-only controller as the balance report, with zero aiming jitter.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { createCanvas } = require('@napi-rs/canvas')
const { renderDevice } = require('./review')
const { seeded, pilot } = require('./balance')
const { stages } = require('../game/worlds')
const Game = require('../game/engine')

async function capture() {
  const width=320, height=568
  const {renderer}=await renderDevice(width,height,20,103)
  const sheet=createCanvas(5*width,height)
  const canvas=createCanvas(width*2,height*2)
  const c=canvas.getContext('2d')
  c.scale(2,2)
  renderer.ctx=c
  renderer.flock=require('../game/plumage')(c)
  fs.mkdirSync('output/review',{recursive:true})
  const movie=process.argv.includes('--video') && spawn('ffmpeg',[
    '-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','640x1136','-r','30','-i','pipe:0',
    '-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
    'output/review/monsters.mp4'
  ],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=movie && once(movie,'close')
  try {
    for (const [i,{id}] of stages.entries()) {
      const engine=new Game({random:seeded([3,2,0,4,7][i])})
      engine.setViewport(width,0,height)
      engine.startPractice(id)
      const selectedSkin=['classic','sunset','sailor','bolt','snow'][i]
      let shot, monster
      for(let frame=0;frame<5400;frame++) {
        if (frame%4===0) pilot(engine,0)
        engine.update(1/60)
        if (!monster && engine.monsters.length) {
          monster=engine.monsters[0]
          shot=frame+Math.floor((monster.x-240)/engine.getSpeed()*60)
        }
        if (!monster || frame<shot-48) continue
        if (frame===shot+102) break
        if ((frame-shot)%2) continue
        renderer.render(engine,{selectedSkin,soundEnabled:false})
        if (frame===shot) {
          assert.ok(monster.warning && monster.x<width)
          sheet.getContext('2d').drawImage(canvas,width*i,0,width,height)
        }
        if (movie && !movie.stdin.write(canvas.data())) await once(movie.stdin,'drain')
      }
      assert.ok(monster && !monster.spent && monster.x<engine.bird.x-38,id)
      assert.equal(engine.lives,3,id)
    }
    fs.writeFileSync('output/review/monsters.png',sheet.toBuffer('image/png'))
  } finally {
    if (movie) movie.stdin.end()
  }
  if (movie) assert.equal((await done)[0],0)
}
capture().catch(error=>{console.error(error);process.exitCode=1})
