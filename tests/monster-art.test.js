'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const { drawMonster, MONSTER_FRAME } = require('../game/monster-art')
const { stages } = require('../game/worlds')
const Game = require('../game/engine')
const Renderer = require('../game/renderer')

const atlasPath = 'assets/hazards/monsters.png'

test('the ten monster poses have distinct silhouettes, clear gutters and a solid center', async () => {
  const atlas = await loadImage(atlasPath)
  const { width:w, height:h } = MONSTER_FRAME
  assert.equal(atlas.width,2*w)
  assert.equal(atlas.height,stages.length*h)
  const c = createCanvas(atlas.width,atlas.height).getContext('2d')
  c.drawImage(atlas,0,0)
  const shapes = new Set()
  for (const [row,{id}] of stages.entries()) {
    for (const col of [0,1]) {
      const pixels = c.getImageData(col*w,row*h,w,h).data
      const mask = Buffer.alloc(w*h)
      for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
        const i = y*w+x
        const alpha = pixels[4*i+3]
        if (x===0 || y===0 || x===w-1 || y===h-1) assert.equal(alpha,0,id)
        mask[i] = alpha>=128 ? 1 : 0
        // Allow half a logical pixel for antialiasing around the 17px hit circle.
        if (Math.hypot(x+0.5-w/2,y+0.5-h/2)<=33) assert.ok(mask[i],id)
      }
      shapes.add(mask.toString('base64'))
    }
  }
  assert.equal(shapes.size,10)
})

test('the play field animates the right row around the same pivot and skips cleared monsters', () => {
  const draws = []
  const atlas = {}
  const c = createCanvas(320,568).getContext('2d')
  const drawImage = c.drawImage.bind(c)
  c.drawImage = (image,...args) => {
    if (image===atlas) draws.push(args)
    else drawImage(image,...args)
  }
  const renderer = new Renderer(c,320,568)
  renderer.sprites.monsters = atlas
  const game = new Game()
  game.start()
  const layout = renderer.getLayout(game.state)
  const {width:w,height:h} = MONSTER_FRAME
  for (const [row,{id}] of stages.entries()) {
    const m = {x:220,y:250,level:id,radius:17,phase:0,side:1,warning:true}
    game.monsters = [m]
    draws.length = 0
    for (let frame=0;frame<30;frame++) {
      game.elapsedSeconds = frame/60
      renderer.drawPlayField(game,layout,{selectedSkin:'classic'})
    }
    assert.equal(draws.length,30)
    assert.deepEqual(new Set(draws.map(d=>d[0])),new Set([0,w]))
    for (const draw of draws) assert.deepEqual(draw.slice(1),[row*h,w,h,-w/4,-h/4,w/2,h/2])
    m.spent = true
    renderer.drawPlayField(game,layout,{selectedSkin:'classic'})
    assert.equal(draws.length,30)
  }
})

test('both poses leave room for the warning and dodge arrow, and an unloaded atlas keeps enemies visible', async () => {
  const atlas = await loadImage(atlasPath)
  const c = createCanvas(240,240).getContext('2d')
  c.scale(2,2)
  function paint(m,image) {
    c.clearRect(0,0,120,120)
    drawMonster(c,m,0,image)
    return c.getImageData(0,0,240,240).data
  }
  for (const {id} of stages) {
    const m = {x:60,y:60,level:id,radius:17,phase:0}
    assert.ok(paint(m,null)[(120*240+120)*4+3]>250,id)
    for (const phase of [-Math.PI/2,Math.PI/2]) for (const bank of [-0.28,0,0.28]) {
      m.phase = phase
      m.bank = bank
      const body = paint(m,atlas)
      for (const side of [-1,1]) {
        const warned = paint({...m,side,warning:true},atlas)
        let badge=0, arrow=0
        for (let i=0;i<body.length;i+=4) {
          if (body[i]!==warned[i] || body[i+3]!==warned[i+3]) {
            assert.ok(body[i+3]<128,id+' warning covers sprite')
            const x=i/4%240, y=Math.floor(i/4/240)
            if (x<84 && y<100) badge++
            if (Math.abs(x-120)<22 && (120-y)*side>60) arrow++
          }
        }
        assert.ok(badge>500 && arrow>200,id)
      }
    }
  }
})
