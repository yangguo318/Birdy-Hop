'use strict'

const fs = require('node:fs')
const assert = require('node:assert/strict')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const {createCanvas} = require('@napi-rs/canvas')
const {renderDevice} = require('./review')
const {pilot,seeded} = require('./balance')
const Game = require('../game/engine')
const {scene} = require('../game/biomes')
const {GAME_STATE} = require('../game/config')
const {box,label} = require('../game/ui-kit')

// Replay three moments from the same flight. Let the old pillars scroll past
// after each score threshold before capturing the new spacing.
async function compareRoutes() {
  const {renderer,canvas}=await renderDevice(375,667,20,108)
  const w=270,h=480,header=34
  const strip=createCanvas(w*3,h+header)
  const c=strip.getContext('2d')
  const clips=[0,63,123].map((score,i)=>{
    const game=new Game({random:seeded(86)})
    game.setViewport(375,0,667)
    game.start()
    let tick=0
    function step() {
      if (tick++%4===0) pilot(game,0)
      game.update(1/60)
      assert.equal(game.lives,3)
      assert.ok(tick<18000)
    }
    while (game.score<score) step()
    c.fillStyle=['#146f62','#19599a','#703994'][i]
    c.fillRect(i*w,0,w,header)
    label(c,['起飞','60 分后','120 分后'][i],(i+0.5)*w,header/2,16,'white')
    return {game,step}
  })
  const ffmpeg=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',strip.width+'x'+strip.height,
    '-r','15','-i','pipe:0','-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
    '-loop','0','output/review/pillar-flight.gif'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(ffmpeg,'close')
  try {
    for(let frame=0;frame<75;frame++){
      for(const [i,{game,step}] of clips.entries()){
        renderer.render(game,{selectedSkin:'classic',soundEnabled:false})
        c.drawImage(canvas,i*w,header,w,h)
        for(let n=0;n<4;n++) step()
      }
      if(!ffmpeg.stdin.write(strip.data())) await once(ffmpeg.stdin,'drain')
    }
  } finally {
    ffmpeg.stdin.end()
  }
  assert.equal((await done)[0],0)
}

async function review() {
  const w=600, h=520
  const {renderer:r}=await renderDevice(390,844,47,113)
  const canvas=createCanvas(w*2,h*2)
  const c=canvas.getContext('2d')
  c.scale(2,2)
  r.ctx=c
  const layout={...r.getLayout(GAME_STATE.PLAYING),playTop:0,playBottom:h-48}
  // Same cloud scenery and drawing scale as a phone, with columns arranged for inspection.
  c.save()
  c.translate(0,-525)
  scene(c,w,1067,'cloud',1.2,r,null,350)
  c.restore()
  const examples=[
    ['classic','草原'],['leafy','藤蔓'],['patched','木板'],['flagged','彩旗'],['classic','电门']
  ]
  box(c,0,h-48,w,48,0,'#173862')
  for(const [i,[styleVariant,title]] of examples.entries()) {
    const x=60+i*120
    const pillar={x:x-24,width:48,gapY:208,gapHeight:164,decorationSeed:0.14,styleVariant,flagSection:'top'}
    if(i===4) pillar.electricGateBypass={section:'bottom',y:318,height:112}
    r.drawObstacle(pillar,layout,0.64)
    if(i===4) r.drawTrap({...pillar,type:'electric-gate',state:'active',x,phase:0},layout,1.1)
    label(c,title,x,h-24,16,'#fff')
  }
  fs.mkdirSync('output/review',{recursive:true})
  fs.writeFileSync('output/review/pillars.png',canvas.toBuffer('image/png'))
  if(process.argv.includes('--video')) await compareRoutes()
}
review().catch(error=>{console.error(error); process.exitCode=1})
