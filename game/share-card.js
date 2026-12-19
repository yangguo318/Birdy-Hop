'use strict'

const { box, label } = require('./panels')
const { worlds } = require('./worlds')
const { sparkle } = require('./scenery')

function makeCard(runtime) {
  const {engine,platform,renderer} = runtime
  if (!engine || engine.practice || !renderer.birdSprite) return null
  try {
    const card = runtime.shareCanvas || platform.createCanvas()
    if (card === runtime.canvas || !card.toTempFilePathSync) return null
    runtime.shareCanvas = card
    card.width = 750
    card.height = 600
    const c = card.getContext('2d')
    const g = c.createLinearGradient(0,0,0,600)
    g.addColorStop(0,'#37b3ed')
    g.addColorStop(1,'#fff1ab')
    c.fillStyle = g
    c.fillRect(0,0,750,600)
    for (let i=0;i<21;i++) sparkle(c,(i*274)%750,(i*163)%570,7+i%5,'#fff9cc')
    box(c,44,92,662,454,44,'#fff4d5','#251e36',7)
    box(c,204,45,342,89,26,'#ffcb46','#251e36',7)
    label(c,'BIRDY HOP',375,93,51)
    const artist = Object.create(renderer)
    artist.ctx = c
    artist.drawBird({x:214,y:285,rotation:-0.12},0.11,0,'READY',4.2,runtime.runSkin || runtime.selectedSkin)
    label(c,worlds[engine.level].title,532,216,36,'#147855')
    label(c,engine.score,532,315,114,'#d84934','center',248)
    label(c,'轻点拍翅，一起来挑战我的纪录！',375,436,34,'#241e36','center',598)
    return card.toTempFilePathSync({fileType:'png'})
  } catch (_) {
    return null
  }
}
module.exports = makeCard
