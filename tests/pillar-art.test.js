'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const {createCanvas} = require('@napi-rs/canvas')
const Renderer = require('../game/renderer')
const {GAME_STATE} = require('../game/config')
const {getFlagGeometry} = require('../game/collision')
const {getObstacleSolidRects} = require('../game/obstacle-geometry')
const {TRAP_DEFINITIONS} = require('../game/trap-config')
const {getTrapGeometry} = require('../game/trap-motion')
const {renderDevice} = require('../tools/review')

const base={x:52,width:48,gapHeight:164,decorationSeed:0.14}

test('stone and trim stop at both openings on short and long pillars', () => {
  const {minimumPillarEdge:edge,bypassHeight}=TRAP_DEFINITIONS['electric-gate']
  for (const [w,h] of [[320,568],[375,667],[390,844],[430,932]]) {
    const ctx=createCanvas(w,h).getContext('2d')
    const r=new Renderer(ctx,w,h)
    const layout=r.getLayout(GAME_STATE.PLAYING)
    const gapY=h/2|0
    const normal=['classic','patched','leafy'].map(styleVariant=>({...base,styleVariant,gapY}))
    const gates=['top','bottom'].map(section=>({
      ...base,gapY,styleVariant:'classic',
      electricGateBypass:{section,height:bypassHeight,
        y:section==='top' ? gapY-82-edge-bypassHeight : gapY+82+edge}
    }))
    for (const obstacle of [...normal,...gates]) {
      ctx.clearRect(0,0,w,h)
      r.drawObstacle(obstacle,layout,1.4)
      const rects=getObstacleSolidRects(obstacle,{top:0,bottom:h})
      const {data}=ctx.getImageData(0,0,w,h)
      for (let y=0;y<h;y++) {
        const solid=rects.some(rect=>y>=rect.y && y<rect.y+rect.height)
        if (solid) {
          assert.ok(data[(y*w+76)*4+3]>230,'missing stone at '+y)
        } else {
          for (let x=44;x<108;x++) {
            if (data[(y*w+x)*4+3]>10) assert.fail('blocked opening at '+[w,h,x,y])
          }
        }
      }
    }
  }
})

test('flag tip and pole match the collision geometry on either side', () => {
  const ctx=createCanvas(390,844).getContext('2d')
  const r=new Renderer(ctx,390,844)
  const layout=r.getLayout(GAME_STATE.PLAYING)
  for (const flagSection of ['top','bottom']) {
    const obstacle={...base,gapY:410,styleVariant:'flagged',flagSection}
    ctx.clearRect(0,0,390,844)
    r.drawObstacle(obstacle,layout,1.2)
    const {points,pole}=getFlagGeometry(obstacle)
    assert.ok(ctx.getImageData(points[1].x+3,points[1].y,1,1).data[3]>230)
    assert.ok(ctx.getImageData(pole.x+2,pole.y+16,1,1).data[3]>230)
    assert.equal(ctx.getImageData(pole.x,410,1,1).data[3],0)
  }
})

test('foliage sways on the game clock without changing obstacle geometry', () => {
  const ctx=createCanvas(390,844).getContext('2d')
  const r=new Renderer(ctx,390,844)
  const obstacle=Object.freeze({...base,gapY:410,styleVariant:'leafy'})
  const sample=t=>{
    ctx.clearRect(0,0,390,844)
    r.drawObstacle(obstacle,r.getLayout(GAME_STATE.PLAYING),t)
    return Buffer.from(ctx.getImageData(48,492,56,64).data)
  }
  const start=sample(0)
  assert.ok(!start.equals(sample(1.4)))
  assert.ok(start.equals(sample(0)))
})

test('offset electrodes connect to the pillar without drawing live current over stone', async () => {
  const {renderer:r}=await renderDevice(390,844,47,113)
  const obstacle=Object.freeze({...base,gapY:410})
  const layout=r.getLayout(GAME_STATE.PLAYING)
  const drawArc=r.drawElectricArc.bind(r)
  let span
  r.drawElectricArc=(gate,g,t,s)=>{
    span=g
    drawArc(gate,g,t,s)
  }
  for (const shift of [-45,45]) {
    const gate=Object.freeze({type:'electric-gate',state:'active',x:76,
      gapHeight:164,gapY:410+shift,obstacle})
    const before=getTrapGeometry(gate)
    r.ctx.clearRect(0,0,390,844)
    r.drawTrap(gate,layout,0.7)
    assert.deepEqual(getTrapGeometry(gate),before)
    assert.equal(span.y,Math.max(328,before.y))
    assert.equal(span.y+span.height,Math.min(492,before.y+before.height))
    const {data}=r.ctx.getImageData(56,328,40,164)
    for (let y=0;y<164;y++) {
      const row=data.subarray(y*160,(y+1)*160)
      assert.ok(row.some((value,i)=>i%4===3 && value>120),'floating terminal at row '+y)
    }
  }
})
