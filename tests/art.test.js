'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const { SKIN_DEFINITIONS } = require('../game/skins')
const { GAME_STATE } = require('../game/config')
const GameEngine = require('../game/engine')
const Renderer = require('../game/renderer')
const {renderDevice} = require('../tools/review')

test('all skins have distinct silhouettes, crisp edges and complete pixel animations', async () => {
  const silhouettes = new Set()
  for (const skin of SKIN_DEFINITIONS) {
    const image = await loadImage(skin.sprite || 'assets/bird-flap.png')
    assert.equal(image.width, 17*32)
    assert.equal(image.height, 3*32)
    const ctx = createCanvas(image.width,image.height).getContext('2d')
    ctx.drawImage(image,0,0)
    const frames = new Set()
    for (let pose=0;pose<17;pose++) {
      const expressions = new Set()
      for (let face=0;face<3;face++) {
        const pixels = ctx.getImageData(pose*32,face*32,32,32).data
        expressions.add(Buffer.from(pixels).toString('base64'))
        const alpha = pixels.filter((_,j) => j%4===3)
        assert.ok(alpha.every(v => v===0 || v===255),skin.id)
        assert.ok(alpha.some(v => v===255),skin.id)
        assert.ok(!alpha.some((v,j) => v && (j<32 || j>=31*32 || j%32===0 || j%32===31)),skin.id+' '+pose)
        if (face===0 && pose%8===0) {
          const shape = Buffer.from(alpha).toString('base64')
          frames.add(shape)
          if (pose===8) silhouettes.add(shape)
        }
      }
      assert.equal(expressions.size,3,skin.id+' '+pose)
    }
    assert.equal(frames.size,3,skin.id)
  }
  assert.equal(silhouettes.size,18)
})

test('pixel atlas switches expressions without smoothing the rest of the scene', async () => {
  const ctx = createCanvas(96,96).getContext('2d')
  const renderer = new Renderer(ctx,96,96)
  renderer.birdSprite = await loadImage('assets/bird-flap.png')
  const draw = ctx.drawImage.bind(ctx)
  const rows = []
  ctx.drawImage = (image,x,y,...rect) => {
    assert.equal(ctx.imageSmoothingEnabled,false)
    rows.push(y)
    draw(image,x,y,...rect)
  }
  ctx.imageSmoothingEnabled = true
  for (const [state,t] of [['PLAYING',0],['PLAYING',3.27],['HURT',3.27],['GAME_OVER',0]]) {
    renderer.drawBird({x:48,y:48,rotation:0},t,0,state,1,'classic')
    assert.equal(ctx.imageSmoothingEnabled,true)
  }
  assert.deepEqual(rows,[0,32,64,64])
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
      assert.equal(calls.at(-1)[1], 32*8*n)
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

test('revive holds the world still and fades between fixed hit and hatch positions', async () => {
  const {renderer:r}=await renderDevice(390,844,47,113)
  const e=new GameEngine({random:()=>0.5})
  e.setViewport(390,0,844)
  e.start()
  e.bird.y=200
  e.obstacles[0].x=e.bird.x
  e.obstacles[0].gapY=450
  e.update(1/60)
  assert.equal(e.state,GAME_STATE.REVIVING)
  const draw=r.drawBird.bind(r)
  const hits=[], hatch=[]
  r.drawBird=(bird,time,flap,state,size,skin)=>{
    const hurt=state==='HURT'
    assert.equal(bird.x,e.bird.x)
    assert.equal(bird.y,hurt ? e.lastHit.y : e.bird.y)
    assert.equal(size,1)
    if (hurt) hits.push(r.ctx.globalAlpha)
    else hatch.push(bird.rotation)
    draw(bird,time,flap,state,size,skin)
  }
  let background
  while (e.state===GAME_STATE.REVIVING) {
    r.render(e,{selectedSkin:'sky',menuTime:e.reviveElapsed})
    const right=Buffer.from(r.ctx.getImageData(180,150,210,680).data)
    if (!background) background=right
    else assert.ok(background.equals(right))
    e.update(1/60)
  }
  assert.ok(hits.length>5 && hits[0]===1 && hits.at(-1)<0.1)
  assert.ok(hits.every((a,i)=>!i || a<=hits[i-1]))
  assert.ok(hatch.length>10 && hatch.every((a,i)=>!i || a<=hatch[i-1]))
  assert.ok(Math.abs(hatch.at(-1)-e.bird.rotation)<0.001)
})

test('lost heart stays visible at either edge, freezes on pause and clears before takeoff',async()=>{
  for (const [w,h,top,inset] of [[320,568,20,103],[430,932,59,113]]) {
    const {renderer:r}=await renderDevice(w,h,top,inset)
    const labels=[]
    const drawText=r.ctx.fillText.bind(r.ctx)
    r.ctx.fillText=(text,x,y,width)=>{
      if (text==='−1') labels.push(r.ctx.getTransform().f)
      drawText(text,x,y,width)
    }
    for (const edge of [0,h]) {
      const e=new GameEngine({random:()=>0.5})
      e.setViewport(w,0,h)
      e.start()
      e.bird.y=edge
      e.update(1/60)
      for(let i=0;i<8;i++) e.update(1/60)
      e.pause()
      r.render(e,{})
      const y=labels.pop()
      const layout=r.getLayout(e.state)
      assert.ok(y>layout.controlY+70*layout.scale && y<h-15*layout.scale)
      e.update(1)
      r.render(e,{})
      assert.equal(labels.pop(),y)
      e.resume()
      for(let i=0;i<30;i++) e.update(1/60)
      r.render(e,{})
      assert.equal(labels.length,0)
      assert.equal(e.state,GAME_STATE.REVIVING)
    }
  }
})

test('result backdrop dims once and the entire result stays still, including new records',async()=>{
  const {renderer:r}=await renderDevice(320,568,20,103)
  for (const bestScore of [0,50]) {
    const e=new GameEngine({bestScore,random:()=>0.5})
    e.setViewport(320,0,568)
    e.start()
    e.score=10
    e.lives=1
    e.bird.y=-10
    e.update(1/60)
    assert.equal(e.state,GAME_STATE.GAME_OVER)
    const frame=menuTime=>{
      r.render(e,{menuTime,selectedSkin:'sunset'})
      return Buffer.from(r.ctx.getImageData(0,0,320,568).data)
    }
    const impact=frame(0)
    assert.deepEqual(r.targets,[])
    for(let i=0;i<12;i++) e.update(1/60)
    assert.ok(!impact.equals(frame(0.2)))
    assert.deepEqual(r.targets,[])
    for(let i=0;i<16;i++) e.update(1/60)
    const first=frame(0.47)
    assert.ok(r.getTarget('replay'))
    const buttons=r.targets
    for(let i=0;i<16;i++) e.update(1/60)
    const settled=frame(0.74)
    assert.ok(!first.equals(settled))
    assert.deepEqual(r.targets,buttons)
    e.update(1/60)
    assert.ok(settled.equals(frame(6.75)))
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
