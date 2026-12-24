'use strict'

// Capture unmodified first encounters in five unlocked routes. The pilot uses
// the same tap-only controller as the balance report, with zero aiming jitter.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { createCanvas } = require('@napi-rs/canvas')
const { renderDevice } = require('./review')
const { seeded, pilot } = require('./balance')
const { stages } = require('../game/worlds')
const { names } = require('../game/monsters')
const { drawMonster } = require('../game/monster-art')
const { sky } = require('../game/scenery')
const { ink, label, box } = require('../game/ui-kit')
const Game = require('../game/engine')

// Compare the original vector fallback and the shipped sprites at the
// same in-game scale, without the warning graphics covering either pose.
function compare(atlas) {
  assert.ok(atlas,'Missing monster atlas')
  const canvas=createCanvas(1180,404)
  const c=canvas.getContext('2d')
  c.scale(2,2)
  sky(c,{x:0,y:0,width:590,height:230},0,false)
  c.fillStyle='#ffffff88'
  c.fillRect(0,0,590,101)
  c.fillStyle='white'
  c.fillRect(0,101,590,1)
  for (const [row,title] of ['原版','新版'].entries()) {
    const y=61+row*87
    box(c,10,y-11,47,22,11,row?'#136d9e':'#566e87',null)
    label(c,title,33.5,y,12,'white')
    for (const [i,{id}] of stages.entries()) {
      const x=118+103*i
      if (!row) label(c,names[id],x,16,14,ink)
      drawMonster(c,{level:id,x,y,phase:0,radius:17},0,row?atlas:null)
    }
  }
  fs.writeFileSync('output/review/monster-compare.png',canvas.toBuffer('image/png'))
}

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
  compare(renderer.sprites.monsters)
  const movie=process.argv.includes('--video') && spawn('ffmpeg',[
    '-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','640x1136','-r','30','-i','pipe:0',
    '-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',
    'output/review/monsters.mp4'
  ],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=movie && once(movie,'close')
  try {
    for (const [i,{id}] of stages.entries()) {
      const engine=new Game({routeMark:600,random:seeded([3,2,0,4,7][i])})
      engine.setViewport(width,0,height)
      assert.ok(engine.startRoute(id))
      const selectedSkin=['classic','sunset','sailor','bolt','snow'][i]
      let shot, monster
      for(let frame=0;frame<10800;frame++) {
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
