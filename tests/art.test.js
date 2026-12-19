'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const { SKIN_DEFINITIONS } = require('../game/skins')
const { GAME_STATE } = require('../game/config')
const GameEngine = require('../game/engine')
const Renderer = require('../game/renderer')

test('each alternate bird has three complete poses and a distinct silhouette', async () => {
  const silhouettes = new Set()
  for (const skin of SKIN_DEFINITIONS.slice(1)) {
    const image = await loadImage(skin.sprite)
    assert.equal(image.width, 384)
    assert.equal(image.height, 128)
    const ctx = createCanvas(384,128).getContext('2d')
    ctx.drawImage(image,0,0)
    const frames = new Set()
    for (let i = 0; i < 3; i++) {
      const pixels = ctx.getImageData(i*128,0,128,128).data
      const alpha = pixels.filter((_,j) => j % 4 === 3)
      assert.ok(alpha.some(v => v > 250))
      assert.ok(!alpha.some((v,j) => v > 1 && (j < 128 || j >= 127 * 128 || j%128 === 0 || j%128 === 127)), skin.id)
      const shape = Buffer.from(alpha.map(v => v > 120 ? 1 : 0)).toString('base64')
      frames.add(shape)
      if (i === 1) silhouettes.add(shape)
    }
    assert.equal(frames.size, 3, skin.name)
  }
  assert.equal(silhouettes.size, 17)
})

test('shop, tap and hatch use the same skin strip and a missing texture keeps classic', () => {
  const calls = []
  const renderer = new Renderer(new Proxy({ drawImage(...args) { calls.push(args) } }, {
    get: (obj, key) => obj[key] || (() => {})
  }),390,844)
  const e = new GameEngine()
  const classic = renderer.birdSprite = {}
  for (const skin of SKIN_DEFINITIONS.slice(1)) {
    const strip = renderer.skinSprites[skin.id] = {}
    for (const n of [0,1,2]) {
      renderer.drawBird(e.bird,n*0.08,0,GAME_STATE.PLAYING,1,skin.id)
      assert.equal(calls.at(-1)[0], strip)
      assert.equal(calls.at(-1)[1], 128*n)
    }
    renderer.drawSkinPreview(32,32,20,skin)
    assert.equal(calls.at(-1)[0], strip)
    e.reviveElapsed = 1.2
    renderer.drawReviveAnimation(e,{scale:1},skin.id)
    assert.equal(calls.at(-1)[0], strip)
    delete renderer.skinSprites[skin.id]
    renderer.drawBird(e.bird,0,0,GAME_STATE.PLAYING,1,skin.id)
    assert.equal(calls.at(-1)[0], classic)
  }
})

test('all three pages are reachable, and menu controls do not overlap the purchase or paging targets', () => {
  for (const [w,h,top] of [[320,568,20],[375,667,20],[390,844,47],[430,932,59]]) {
    const renderer = new Renderer(createCanvas(w,h).getContext('2d'),w,h,{safeTop:top,rightInset:113,controlY:top+19})
    const e = new GameEngine()
    const ids = new Set()
    for (let page = 0; page < 3; page++) {
      renderer.render(e,{shopOpen:true,shopPage:page})
      const buttons = renderer.targets.filter(t => /^(skin-|shop-(prev|next|close))/.test(t.action))
      assert.equal(buttons.length, 9)
      for (const [i, button] of buttons.entries()) {
        if (button.action.startsWith('skin-')) ids.add(button.action.split(':')[1])
        const a = button.rect
        assert.equal(renderer.getActionAt(a.x+a.width/2,a.y+a.height/2), button.action)
        assert.ok(a.y >= top && a.y+a.height <= h)
        for (const other of buttons.slice(i+1)) {
          const b = other.rect
          assert.ok(a.x+a.width <= b.x || b.x+b.width <= a.x || a.y+a.height <= b.y || b.y+b.height <= a.y)
        }
      }
    }
    assert.equal(ids.size,18)
  }
})
