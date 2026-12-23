'use strict'

const fs = require('node:fs')
const { createCanvas } = require('@napi-rs/canvas')
const createFlock = require('../game/plumage')
const { SKIN_DEFINITIONS } = require('../game/skins')
const size = 128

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
    if (!skin.sprite) continue
    const strip = createCanvas(size * 3, size)
    const ctx = strip.getContext('2d')
    const {draw} = createFlock(ctx)
    ctx.lineCap = ctx.lineJoin = 'round'
    for (let pose = 0; pose < 3; pose++) {
      ctx.save()
      ctx.translate(pose * size, 0)
      ctx.scale(size / 120, size / 120)
      draw(skin.id,pose)
      ctx.restore()
    }
    fs.writeFileSync(skin.sprite, strip.toBuffer('image/png'))
  }
}
function launcher() {
  const canvas = createCanvas(512,512)
  const ctx = canvas.getContext('2d')
  const {draw,shade,oval,path,star} = createFlock(ctx)
  ctx.scale(512/120,512/120)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.fillStyle = shade('#53c6ef','#a8f0dc')
  ctx.fillRect(0,0,120,120)
  oval(60,57,45,45,'#ffec9c')
  path('M-6 97 Q8 72 24 95 Q35 79 49 101 Q58 98 67 104 Q79 88 91 98 Q108 74 127 86 L126 131 L-6 128Z','#fff7dc',0)
  ctx.save()
  ctx.translate(3,10)
  ctx.rotate(-0.08)
  ctx.scale(0.91,0.97)
  draw('sunset',1)
  ctx.restore()
  star(88,21,0.81)
  star(15,54,0.60)
  star(103,74,0.72)
  fs.mkdirSync('output/review',{recursive:true})
  fs.writeFileSync('output/review/icon-512.png',canvas.toBuffer('image/png'))
}
build()
launcher()
