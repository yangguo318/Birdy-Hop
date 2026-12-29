'use strict'

const fs = require('node:fs')
const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const Game = require('../game/engine')
const {seeded,pilot} = require('./balance')
const {createCanvas} = require('@napi-rs/canvas')
const {renderDevice} = require('./review')
const {scene} = require('../game/biomes')
const {stages} = require('../game/worlds')
const {label,box} = require('../game/ui-kit')

async function review() {
  const {renderer} = await renderDevice(390,844,47,113)
  const w=158, h=372
  const canvas=createCanvas(w*8,h*2)
  const c=canvas.getContext('2d')
  c.scale(2,2)
  // Show the same three variants and both orientations at a common scale.
  for (const [i,{id,title}] of stages.slice(1).entries()) {
    c.save()
    c.translate(i*w,0)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    const meteors=[0,1,2].map(variant=>({
      variant,x:w/2,y:99+variant*100,radius:34
    }))
    scene(c,w,h,id,1.35,renderer,[{index:4,corridor:{centerY:250},meteors}],215)
    box(c,0,0,w,29,0,'#183359')
    label(c,title,w/2,15,14,'#fff')
    if (i) { c.fillStyle='#183359'; c.fillRect(0,0,2,h) }
    c.restore()
  }
  fs.mkdirSync('output/review',{recursive:true})
  fs.writeFileSync('output/review/world-hazards.png',canvas.toBuffer('image/png'))
  if (process.argv.includes('--video')) await capture()
}

// Play each route up to the dense, four-obstacle gates using taps only.
async function capture() {
  const w=320, h=568
  const {renderer,canvas}=await renderDevice(w,h,20,103)
  const header=36
  const strip=createCanvas(w*4,h+header)
  const context=strip.getContext('2d')
  const games=stages.slice(1).map(({id,mark,title,accent},i)=>{
    box(context,i*w,0,w,header,0,accent)
    label(context,title,(i+0.5)*w,header/2,18,'#fff')
    const game=new Game({routeMark:mark,random:seeded(id==='space'?2:0)})
    game.setViewport(w,0,h)
    assert.ok(game.startRoute(id))
    let tick=0
    function step() {
      if (tick++%4===0) pilot(game,0)
      game.update(1/60)
    }
    while (game.score<mark+74 && tick<9000) step()
    assert.ok(game.score>=mark+74 && game.meteorGates.some(g=>g.meteors.length===4),id)
    return {game,step}
  })
  const video=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba',
    '-s',strip.width+'x'+strip.height,'-r','30','-i','pipe:0','-c:v','libx264','-crf','18','-preset','veryfast',
    '-pix_fmt','yuv420p','-movflags','+faststart','output/review/world-hazards.mp4'],
    {stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(video,'close')
  try {
    for (let frame=0;frame<240;frame++) {
      for (const [i,{game,step}] of games.entries()) {
        step()
        step()
        assert.equal(game.lives,3,game.level)
        renderer.render(game,{selectedSkin:['sunset','sailor','bolt','snow'][i],soundEnabled:false})
        context.drawImage(canvas,i*w,header)
      }
      if (!video.stdin.write(strip.data())) await once(video.stdin,'drain')
    }
  } finally {
    video.stdin.end()
  }
  assert.equal((await done)[0],0)
}

review().catch(error=>{console.error(error);process.exitCode=1})
