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
    const game = new Game({routeMark:600})
    game.setViewport(360,0,640)
    assert.ok(game.startRoute(id))
    const c = renderer.ctx
    function picture() {
      scene(c,360,640,id,game.elapsedSeconds,renderer,null,game.flightDistance)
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

test('travel integrates actual speed across hourglass, pause, transition and restart', () => {
  const game=new Game()
  game.setViewport(360,0,640)
  game.start()
  const dt=1/60
  const speed=game.getSpeed()
  game.update(dt)
  assert.equal(game.flightDistance,speed*dt)
  game.activeEffects.hourglassRemaining=2
  game.update(dt)
  const distance=speed*dt+speed*0.6*dt
  assert.equal(game.flightDistance,distance)
  game.pause()
  game.update(dt)
  game.resume()
  game.pendingLevel='space'
  game.update(dt)
  assert.equal(game.flightDistance,distance)
  game.reset()
  assert.equal(game.flightDistance,0)
})

test('animated backdrops leave the middle of the flight lane low in contrast', async () => {
  const {renderer} = await renderDevice(360,640,0,0)
  // Count sharp edges in scenery alone. Include a full-strength ice gust,
  // but allow a few flakes, bubbles and stars to cross the central band.
  for (const [w,h] of [[320,568],[375,667],[390,844],[430,932]]) {
    const c = createCanvas(w,h).getContext('2d')
    for (const {id} of stages) for (const t of [0,1,3,6,8.5]) {
      scene(c,w,h,id,t,renderer)
      const height = Math.floor(h*0.27)
      const {data} = c.getImageData(0,Math.floor(h*0.36),w,height)
      let edges=0
      for (let y=1;y<height;y++) for (let x=1;x<w;x++) {
        const offset=(y*w+x)*4
        for (let k=offset;k<offset+3;k++) {
          if (Math.abs(data[k]-data[k-4])>32 || Math.abs(data[k]-data[k-w*4])>32) {
            edges++
            break
          }
        }
      }
      assert.ok(edges < w*height*0.01, id+' too busy at '+w+'px, '+t+'s')
    }
  }
})

test('both parallax tracks scroll at stable rates and only loop offscreen in all five worlds', async () => {
  const {renderer:r}=await renderDevice(360,640,0,0)
  const atlas=r.sprites.parallax
  assert.deepEqual([atlas.width,atlas.height],[544,560])
  const c=r.ctx
  const draw=c.drawImage.bind(c)
  const layers=[]
  c.drawImage=(image,...args)=>{
    if (image===atlas) layers.push(args)
    draw(image,...args)
  }
  for (const [row,{id}] of stages.entries()) {
    function positions(d) {
      layers.length=0
      scene(c,360,640,id,0,r,null,d)
      const visible=new Map()
      for (const [sx,sy,sw,sh,x,y,width] of layers) {
        assert.equal(sy,row*112)
        assert.ok(sx===0 || sx===272)
        assert.equal(sw,272)
        assert.equal(sh,112)
        assert.ok(y>=-256,'terrain intrudes into the middle of the route')
        visible.set(width,x)
      }
      return visible
    }
    for (const [rate,length] of [[0.17,794],[0.54,1016]]) {
      const before=positions(length/rate-1)
      const after=positions(length/rate+1)
      let matched=false
      for (const [width,x] of before) {
        if (x+width<=2 || x>=358) continue
        assert.ok(after.has(width),id+' scenery disappeared inside the viewport')
        const step=x-after.get(width)
        if (Math.abs(step-2*rate)<0.001) matched=true
      }
      assert.ok(matched,id+' missing moving track at '+rate)
    }
  }
})

test('the animated home background moves independently of its menu controls', async () => {
  const {renderer:r}=await renderDevice(390,844,47,113)
  const game=new Game()
  function sample(t) {
    r.render(game,{menuTime:t,selectedSkin:'classic'})
    return {mill:Buffer.from(r.ctx.getImageData(337,380,53,55).data),start:r.getTarget('start')}
  }
  const a=sample(0), b=sample(0.55)
  assert.ok(!a.mill.equals(b.mill))
  assert.deepEqual(a.start,b.start)
})

test('runtime only loads the current and upcoming paintings and ignores late route callbacks', () => {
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
