'use strict'

const fs = require('node:fs')
const { createCanvas } = require('@napi-rs/canvas')
const createFlock = require('../game/plumage')
const { SKIN_DEFINITIONS } = require('../game/skins')
const { SIZE:size, MIDDLE, FACE } = createFlock

function build() {
  fs.mkdirSync('assets/hazards', { recursive: true })
  for (let i = 0; i < 3; i++) {
    const canvas = createCanvas(156, 156)
    const rock = canvas.getContext('2d')
    rock.translate(78, 78)
    rock.scale(1.5, 1.5)
    require('../game/hazard-art').rockArt(rock, i)
    fs.writeFileSync('assets/hazards/meteor-' + i + '.png', canvas.toBuffer('image/png'))
  }
  for (const skin of SKIN_DEFINITIONS) {
    const strip = createCanvas(size * (2 * MIDDLE + 1), size * Object.keys(FACE).length)
    const ctx = strip.getContext('2d')
    const { draw } = createFlock(ctx)
    for (const face of Object.values(FACE)) {
      for (let pose = 0; pose <= 2 * MIDDLE; pose++) {
        ctx.save()
        ctx.translate(pose * size, face * size)
        draw(skin.id, pose / MIDDLE, face)
        ctx.restore()
      }
    }
    fs.writeFileSync(skin.sprite || 'assets/bird-flap.png', strip.toBuffer('image/png'))
  }
}
function launcher() {
  const canvas = createCanvas(512,512)
  const ctx = canvas.getContext('2d')
  const { oval, star, gradient } = require('../game/ui-kit')
  ctx.fillStyle = gradient(ctx,0,512,'#53c6ef','#a8f0dc')
  ctx.fillRect(0,0,512,512)
  oval(ctx,256,248,194,194,'#ffec9c')
  for (const [x,y,r] of [[10,483,112],[128,488,78],[275,526,107],[396,498,86],[524,475,111]]) {
    oval(ctx,x,y,r,r,'#fff7dc')
  }
  ctx.save()
  ctx.translate(16,16)
  ctx.scale(15,15)
  createFlock(ctx).draw('sunset',1)
  ctx.restore()
  for (const [x,y,r] of [[380,90,28],[65,207,17],[441,330,20]]) {
    star(ctx,x,y,r,'#ffd336','#fff',6)
  }
  fs.mkdirSync('output/review',{recursive:true})
  fs.writeFileSync('output/review/icon-512.png',canvas.toBuffer('image/png'))
}
build()
launcher()
