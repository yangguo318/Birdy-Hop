'use strict'

const fs = require('node:fs')
const {createCanvas} = require('@napi-rs/canvas')
const {renderDevice} = require('./review')
const {scene} = require('../game/biomes')
const {GAME_STATE} = require('../game/config')
const {box,label} = require('../game/ui-kit')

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
}
review().catch(error=>{console.error(error); process.exitCode=1})
