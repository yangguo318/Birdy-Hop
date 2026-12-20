'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { createCanvas } = require('@napi-rs/canvas')
const Renderer = require('../game/renderer')
const Game = require('../game/engine')
const { stages } = require('../game/worlds')
const { scene } = require('../game/biomes')
const { renderDevice } = require('../tools/review')
const { SPACE } = require('../game/space')

test('painted stages cover every screen, animate at fixed camera position, and freeze on pause', async () => {
  const {renderer} = await renderDevice(360,640,0,0)
  for (const {id} of stages) {
    const image = renderer.backgrounds[id]
    assert.equal(image.width,576)
    assert.equal(image.height,1024)
    for (const [w,h] of [[320,568],[375,667],[390,844],[430,932]]) {
      const c = createCanvas(w,h).getContext('2d')
      scene(c,w,h,id,6,renderer)
      for (const x of [0,w-1]) for (const y of [0,h-1]) {
        assert.ok(c.getImageData(x,y,1,1).data[3]>=250,id+' uncovered corner')
      }
    }
    const game = new Game()
    game.setViewport(360,0,640)
    game.startPractice(id)
    const c = renderer.ctx
    function picture() {
      scene(c,360,640,id,game.elapsedSeconds,renderer)
      return Buffer.from(c.getImageData(0,0,360,640).data)
    }
    const start = picture()
    for (let i=0;i<14;i++) game.update(1/60)
    const moving = picture()
    assert.ok(!start.equals(moving),id+' is static')
    game.pause()
    game.update(1)
    assert.ok(moving.equals(picture()),id+' moved on pause')
  }
})

test('runtime only loads the current and upcoming paintings and ignores late practice callbacks', () => {
  const requests = []
  const c = createCanvas(320,568).getContext('2d')
  const renderer = new Renderer(c,320,568,{imageFactory() {
    const image = {}
    requests.push(image)
    return image
  }})
  requests[0].onerror()
  const loads=()=>requests.filter(image=>image.src.endsWith('.jpg') && image.src.includes('/landscapes/'))
  const e=new Game()
  e.setViewport(320,0,568)
  e.start()
  const paint=()=>renderer.drawPlayField(e,renderer.getLayout(e.state),{})
  paint()
  assert.equal(loads().length,1)
  assert.equal(loads()[0].src,'assets/landscapes/cloud.jpg')
  e.score=138
  paint()
  paint()
  assert.equal(loads().length,2)
  assert.equal(loads()[1].src,'assets/landscapes/space.jpg')
  loads()[1].onerror()
  e.pendingLevel='space'
  e.updateTransition(SPACE.transition)
  paint()
  loads()[0].onload()
  assert.deepEqual(Object.keys(renderer.backgrounds),['space'])
  assert.equal(renderer.backgrounds.space,null)
  assert.equal(c.getImageData(20,20,1,1).data[3],255)
  renderer.prepareBackgrounds('ice')
  renderer.prepareBackgrounds('ocean')
  loads()[2].onload()
  assert.deepEqual(Object.keys(renderer.backgrounds),['ocean'])
  loads()[3].onload()
  assert.equal(renderer.backgrounds.ocean,loads()[3])
})

test('all four crossfades draw the full incoming painting below the player at the blend opacity', async () => {
  const {renderer:r} = await renderDevice(390,844,47,113)
  const e = new Game()
  e.setViewport(390,0,844)
  e.start()
  const c=r.ctx, draw=c.drawImage.bind(c)
  const paints=[]
  c.drawImage=(image,...args)=>{
    if (Object.values(r.backgrounds).includes(image) || image===r.birdSprite) {
      paints.push([image,c.globalAlpha])
    }
    draw(image,...args)
  }
  for (const {id} of stages.slice(1)) {
    const previous=e.level
    e.pendingLevel=id
    e.updateTransition(SPACE.transition/2)
    paints.length=0
    r.drawPlayField(e,r.getLayout(e.state),{selectedSkin:'classic'})
    assert.equal(paints[0][0],r.backgrounds[previous])
    assert.equal(paints[1][0],r.backgrounds[id])
    assert.ok(Math.abs(paints[1][1]-0.5)<0.01)
    assert.equal(paints.at(-1)[0],r.birdSprite)
    assert.equal(paints.at(-1)[1],1)
    e.updateTransition(SPACE.transition/2)
    assert.equal(e.level,id)
  }
})
