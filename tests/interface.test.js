'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const {createCanvas}=require('@napi-rs/canvas')
const {renderDevice}=require('../tools/review')
const Game=require('../game/engine')
const Progress=require('../game/progress')
const {GAME_STATE}=require('../game/config')
const {SKIN_DEFINITIONS}=require('../game/skins')
const createFlock=require('../game/plumage')

const sizes=[[320,568,20,103],[375,667,20,108],[390,844,47,113],[430,932,59,113]]

function center(r,{action,rect}) {
  assert.equal(r.getActionAt(rect.x+rect.width/2,rect.y+rect.height/2),action,action)
}
test('all five dock actions, the start area and both shop shortcuts work within safe insets',async()=>{
  for (const size of sizes) {
    const {renderer:r}=await renderDevice(...size)
    const e=new Game()
    r.render(e,{selectedSkin:'classic',totalCoins:999999})
    const shortcuts=r.targets.filter(t=>t.action==='shop')
    assert.equal(shortcuts.length,2)
    const dock=r.targets.filter(t=>t.rect.y>r.height*0.72)
    assert.equal(dock.length,5)
    for(const t of r.targets) {
      center(r,t)
      assert.ok(t.rect.y+t.rect.height<=r.height-r.safeBottom)
    }
    assert.equal(r.getActionAt(size[0]/2,size[1]*0.75),'start')
    assert.equal(r.getActionAt(size[0]-20,r.controlY),null)
    const dockY=dock[0].rect.y+dock[0].rect.height/2
    r.render(e,{settingsOpen:true})
    assert.equal(r.getActionAt(size[0]/2,dockY),'settings-dismiss')
    for(const t of r.targets.filter(t=>/^settings-(close|sound|music|vibration)$/.test(t.action))) center(r,t)
  }
})
test('shop preview taps cannot purchase and route buttons stay independent on every screen',async()=>{
  for (const size of sizes) {
    const {renderer:r}=await renderDevice(...size)
    const e=new Game()
    for (let page=0;page<3;page++) {
      r.render(e,{shopPage:page,shopOpen:true,randomSkin:true})
      const list=r.targets.filter(t=>/^(preview:|skin-|random-skin|shop-(next|prev|close))/.test(t.action))
      assert.equal(list.length,16)
      list.forEach(t=>center(r,t))
    }
    for (let i=0;i<5;i++) {
      r.render(e,{clubTab:'routes',progress:Progress.load({routeMark:150*i})})
      const routes=r.targets.filter(t=>t.action.startsWith('route:'))
      assert.deepEqual(routes.map(t=>t.action),['route:cloud','route:space','route:ocean','route:lava','route:ice'].slice(0,i+1))
      routes.forEach(t=>center(r,t))
    }
    e.state=GAME_STATE.GAME_OVER
    r.render(e,{})
    assert.deepEqual(r.targets.map(t=>t.action),['home','replay','share'])
    r.targets.forEach(t=>center(r,t))
  }
})
test('all 54 enlarged poses draw nonempty artwork inside the preview bounds',()=>{
  const c=createCanvas(360,360).getContext('2d')
  const flock=createFlock(c)
  c.scale(360/createFlock.SIZE,360/createFlock.SIZE)
  for (const skin of SKIN_DEFINITIONS) {
    const frames=new Set()
    for (let i=0;i<3;i++) {
      c.clearRect(0,0,createFlock.SIZE,createFlock.SIZE)
      flock.draw(skin.id,i)
      const data=c.getImageData(0,0,360,360).data
      let covered=0,hash=0
      for(let p=3;p<data.length;p+=4) {
        if (!data[p]) continue
        const n=(p-3)/4,x=n%360,y=Math.floor(n/360)
        assert.ok(x>0&&x<359&&y>0&&y<359,skin.id)
        covered++
        hash+=x*data[p-2]+y*data[p-1]
      }
      assert.ok(covered>11000,skin.id)
      frames.add(hash)
    }
    assert.equal(frames.size,3,skin.id)
  }
})

test('portraits flap between sprite poses, blink and stay within the shop stage',async()=>{
  const {renderer:r,canvas}=await renderDevice(320,568,20,103)
  const c=canvas.getContext('2d')
  for (const {id} of SKIN_DEFINITIONS) {
    function render(t,bob=true) {
      c.clearRect(0,0,320,568)
      r.menuTime=t
      r.drawBird({x:97,y:138+(bob?Math.sin(t*3)*3:0),rotation:-0.06},0,0,'READY',1.86,id)
      return c.getImageData(0,60,184,166).data
    }
    // The shop stage is clipped at x=11 and y=69..218. Its labels start at x=184.
    for(let i=0;i<16;i++) {
      const pixels=render(i*0.96/16)
      for(let p=3;p<pixels.length;p+=4) {
        if (!pixels[p]) continue
        const n=(p-3)/4,x=n%184,y=Math.floor(n/184)+60
        assert.ok(x>11 && x<183 && y>69 && y<217,id+' pose '+i+' at '+x+','+y)
      }
    }
    // Hold the portrait at a fixed height to isolate wing and eyelid motion.
    const portrait=t=>Buffer.from(render(t,false))
    assert.ok(!portrait(0.36).equals(portrait(0.37)),id+' sweep')
    // 3.27 s is three full wing beats after 0.39 s, during a blink.
    assert.ok(!portrait(0.39).equals(portrait(3.27)),id+' blink')
    assert.ok(portrait(0.39).equals(portrait(1.35)),id+' cycle')
  }
})
