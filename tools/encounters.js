'use strict'

// Capture unmodified first encounters in five unlocked routes. The pilot uses
// the same tap-only controller as the balance report, with zero aiming jitter.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { spawn, execFileSync } = require('node:child_process')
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
const clipSeconds=3

// Replay the same uncut takes side by side at their original speed.
function preview() {
  const parts=stages.map((_,i)=>'[in'+i+']trim=start='+i*clipSeconds+':duration='+clipSeconds+
    ',setpts=PTS-STARTPTS,scale=240:-2:flags=lanczos,fps=15[out'+i+']')
  const ports=name=>stages.map((_,i)=>'['+name+i+']').join('')
  const filter=['split='+stages.length+ports('in'),...parts,
    ports('out')+'hstack=inputs='+stages.length+',split[a][b]',
    '[a]palettegen[p]','[b][p]paletteuse=dither=bayer:bayer_scale=4'].join(';')
  execFileSync('ffmpeg',['-v','error','-y','-i','output/review/monsters.mp4',
    '-filter_complex',filter,'-loop','0','output/review/monster-flight.gif'])
}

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
      let start, monster, captured=false
      for(let frame=0;frame<10800;frame++) {
        if (frame%4===0) pilot(engine,0)
        engine.update(1/60)
        if (!monster) monster=engine.monsters[0]
        if (!monster || monster.x>width+80) continue
        if (start===undefined) start=frame
        if (frame-start===clipSeconds*60) break
        if ((frame-start)%2) continue
        renderer.render(engine,{selectedSkin,soundEnabled:false})
        if (!captured && monster.x<=width-80) {
          assert.ok(monster.warning && monster.x<width)
          sheet.getContext('2d').drawImage(canvas,width*i,0,width,height)
          captured=true
        }
        if (movie && !movie.stdin.write(canvas.data())) await once(movie.stdin,'drain')
      }
      assert.ok(captured && !monster.spent && monster.x<-48 && !engine.monsters.includes(monster),id)
      assert.equal(engine.lives,3,id)
    }
    fs.writeFileSync('output/review/monsters.png',sheet.toBuffer('image/png'))
  } finally {
    if (movie) movie.stdin.end()
  }
  if (movie) {
    assert.equal((await done)[0],0)
    preview()
  }
}
capture().catch(error=>{console.error(error);process.exitCode=1})
