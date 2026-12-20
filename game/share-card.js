'use strict'

const { box, label, symbol, gradient, ink } = require('./ui-kit')
const { worlds } = require('./worlds')
const { sparkle, skyport } = require('./scenery')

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
    const art=renderer.sprites || {}
    c.fillStyle=gradient(c,0,600,'#2f9dea','#78e4ff','#ffefbb')
    c.fillRect(0,0,750,600)
    if (art.archipelago) {
      c.save()
      c.translate(0,-154*600/1050)
      skyport(c,art,750,1600*600/1050,0)
      c.restore()
    }
    if (art.title) c.drawImage(art.title,196,8,358,187)
    else label(c,'BIRDY HOP',375,97,62,'#ffde47','center',610,ink,9)
    for (let i=0;i<13;i++) sparkle(c,((i*274)%680)+41,(i*163)%420+61,9+i%5,'#fff9cc')
    box(c,358,239,296,171,36,'#183766df','#fff',5)
    symbol(c,'trophy',429,282,31)
    label(c,worlds[engine.level].title,538,283,33,'white','center',174)
    label(c,engine.score,508,358,83,'#ffe460','center',250,ink,8)
    const artist = Object.create(renderer)
    artist.ctx = c
    artist.flock = require('./plumage')(c)
    artist.menuTime = 0
    artist.drawBird({x:200,y:332,rotation:-0.12},0.11,0,'READY',3.86,runtime.runSkin || runtime.selectedSkin)
    label(c,'轻点拍翅，来挑战我的纪录！',375,513,39,'#fff','center',660,ink,8)
    return card.toTempFilePathSync({fileType:'png'})
  } catch (_) {
    return null
  }
}
module.exports = makeCard
