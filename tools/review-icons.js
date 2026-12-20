'use strict'

// A contact sheet and staged mobile-size scenes using the shipping Canvas renderer.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {createCanvas} = require('@napi-rs/canvas')
const {renderDevice} = require('./review')
const {createItemPickup} = require('../game/pickups')
const {createTrapForChannel} = require('../game/trap-spawner')
const {ITEM_DEFINITIONS} = require('../game/items')
const {TRAP_DEFINITIONS} = require('../game/trap-config')
const {applyItemEffect} = require('../game/item-effects')
const {GAME_STATE,CONFIG} = require('../game/config')
const Game = require('../game/engine')
const {box,label,ink} = require('../game/ui-kit')

const items = {
  goldenEgg:'生命金蛋', 'shield-bubble':'护盾', 'light-feather':'轻羽', hourglass:'减速沙漏', magnet:'磁铁',
  'ghost-mask':'幽灵穿透', 'shrink-moon':'缩小月亮', updraft:'上升气流', lightning:'闪电', 'spring-shoe':'弹簧鞋',
  'double-star':'双倍金币', 'rainbow-ring':'彩虹环', portal:'传送门', 'lucky-chest':'幸运宝箱', 'victory-crown':'胜利王冠'
}
const traps = {
  'spike-piston':'尖刺活塞', 'electric-gate':'电门', windmill:'旋转刀轮',
  'pendulum-ball':'尖刺摆锤', 'headwind-cloud':'逆风云', 'falling-boulder':'落石'
}
function exportImage(canvas, name) {
  fs.writeFileSync('output/review/'+name+'.png',canvas.toBuffer('image/png'))
}

async function chart() {
  const {renderer:r} = await renderDevice(390,844,47,113)
  const canvas = createCanvas(1200,1260), c = canvas.getContext('2d')
  c.scale(2,2)
  r.ctx=c
  c.fillStyle='#e8f6ff'
  c.fillRect(0,0,600,630)
  const layout = r.getLayout(GAME_STATE.PLAYING)
  for (const [y,title,theme] of [[0,'飞行道具  /  15','#116f84'],[409,'航道陷阱  /  06','#8b2d45']]) {
    c.fillStyle=theme
    c.fillRect(0,y,600,46)
    label(c,title,22,y+23,20,'white','left')
    label(c,'BIRDY HOP',576,y+23,15,'#fff7be','right')
  }
  const bounds = {top:0,bottom:700}
  const obs = x => ({x,width:48,gapY:350,gapHeight:180})
  for (const [i,[type,title]] of Object.entries(items).entries()) {
    const x=68+i%5*116, y=101+116*Math.floor(i/5)
    box(c,x-53,y-42,106,106,15,'#fff','#c6e2f5',1.5)
    const p=createItemPickup(type,obs(0),obs(260),bounds,CONFIG)
    const k=30/p.radius
    c.save()
    c.translate(x,y)
    c.scale(k,k)
    r.drawPickup({...p,x:0,y:0},layout,0,CONFIG)
    c.restore()
    label(c,title,x,y+45,14,ink)
  }
  c.fillStyle='#24355e'
  c.fillRect(0,455,600,175)
  for (const [i,[type,title]] of Object.entries(traps).entries()) {
    const x=58+i*97, y=523
    box(c,x-45,468,90,148,14,'#41507a','#6276a3',1.4)
    const img=r.sprites[type]
    const k=type==='electric-gate' ? 113/img.width : 72/img.width
    c.save()
    c.translate(x,y+(type==='electric-gate'?7:0))
    if (type==='electric-gate') c.rotate(Math.PI/2)
    c.drawImage(img,-img.width*k/2,-img.height*k/2,img.width*k,img.height*k)
    c.restore()
    label(c,title,x,599,14,'white')
  }
  exportImage(canvas,'icons')
}

async function scenes(width,height,top,inset) {
  const {renderer:r,canvas} = await renderDevice(width,height,top,inset)
  const sheet = createCanvas(width*3,height*3)
  const c = sheet.getContext('2d')
  const bounds = {top:0,bottom:height}
  const ids = ['shield-bubble','lightning','double-star','magnet','rainbow-ring','hourglass']
  for (const [i,type] of Object.keys(traps).entries()) {
    const e = new Game({random:()=>0.4,bestScore:178})
    e.setViewport(width,0,height)
    e.start()
    e.elapsedSeconds=18.3
    e.score=66
    e.runCoins=31
    const y=height*0.52
    const obstacle = x=>({x,width:50,gapY:y,gapHeight:170,styleVariant:'leaf'})
    const a=obstacle(width*0.51-50), b=obstacle(width*0.89)
    const p=createItemPickup(ids[(i+1)%ids.length],a,b,bounds,CONFIG)
    p.x=width*0.48
    p.y=y+27
    const trap=createTrapForChannel(a,b,bounds,CONFIG,()=>0.35,66,{force:true,type})
    const warning = i===0 || i===5
    Object.assign(trap,{state:warning ? 'warning' : 'active',stateElapsed:0.26,angle:0.57})
    e.obstacles=[b]
    e.bird.y=y+23
    e.bird.rotation=-0.1
    e.traps=[trap]
    e.pickups=[p]
    e.lastPickup={type:ids[i],time:18}
    if (ids[i]!=='lightning') applyItemEffect(e.activeEffects,ids[i],CONFIG)
    if (i===1) e.lastPickup=null
    r.render(e,{soundEnabled:true,selectedSkin:'sky'})
    c.drawImage(canvas,width*(i%3),height*Math.floor(i/3))
  }
  // Stress short timers, multiple simultaneous effects and a combo on dark backgrounds.
  for (const [i,level] of ['space','ocean','lava'].entries()) {
    const e = new Game({random:()=>0.42,bestScore:688})
    e.setViewport(width,0,height)
    e.startPractice(level)
    e.elapsedSeconds=5
    e.meteorGates=[]
    e.pickups=['goldenEgg','shield-bubble','light-feather','hourglass','magnet'].map((type,j)=>{
      const y=height*(0.29+j*0.13)
      const anchor={x:width*0.6,width:0,gapY:y,gapHeight:170}
      return createItemPickup(type,anchor,anchor,bounds,CONFIG)
    })
    Object.assign(e.activeEffects,{shieldHits:i===0 ? 1 : 0,magnetRemaining:4,hourglassRemaining:0.9,lightFeatherRemaining:3})
    e.lastPickup={type:'hourglass',time:4.8}
    e.comboMultiplier=i===2 ? 1 : 3
    e.comboRemaining=0.75
    r.render(e,{soundEnabled:true,selectedSkin:'sunset'})
    c.drawImage(canvas,width*i,height*2)
  }
  exportImage(sheet,'screens-hazards-'+width)
}

async function run() {
  fs.mkdirSync('output/review',{recursive:true})
  assert.deepEqual(Object.keys(items).sort(),Object.keys(ITEM_DEFINITIONS).sort())
  assert.deepEqual(Object.keys(traps).sort(),Object.keys(TRAP_DEFINITIONS).sort())
  await chart()
  for (const dimensions of [[320,568,20,103],[375,667,20,108],[390,844,47,113],[430,932,59,113]]) {
    await scenes(...dimensions)
  }
}

run().catch(error => { console.error(error); process.exitCode=1 })
