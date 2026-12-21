'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const {createCanvas,loadImage} = require('@napi-rs/canvas')
const {drawHazards,rockArt} = require('../game/hazard-art')
const {stages} = require('../game/worlds')

const levels=stages.slice(1).map(s=>s.id)
async function loadRocks() {
  const sprites={}
  for (let v=0;v<3;v++) sprites['meteor-'+v]=await loadImage('assets/hazards/meteor-'+v+'.png')
  return sprites
}

test('baked meteors match the fallback and leave a transparent margin', async () => {
  const sprites=await loadRocks()
  const c=createCanvas(156,156).getContext('2d')
  for (let v=0;v<3;v++) {
    c.clearRect(0,0,156,156)
    c.drawImage(sprites['meteor-'+v],0,0)
    const png=c.getImageData(0,0,156,156).data
    c.clearRect(0,0,156,156)
    c.save()
    c.translate(78,78)
    c.scale(1.5,1.5)
    rockArt(c,v)
    c.restore()
    const art=c.getImageData(0,0,156,156).data
    for (let i=3;i<png.length;i+=4) {
      const p=(i-3)/4
      if (p<156 || p>=155*156 || p%156===0 || p%156===155) assert.equal(png[i],0)
      assert.ok(Math.abs(art[i]-png[i])<4)
    }
  }
})

test('all four worlds have three animated variants controlled by the game clock',async () => {
  const sprites=await loadRocks()
  const c=createCanvas(100,148).getContext('2d')
  function sample(level,variant,t) {
    const rock=Object.freeze({x:50,y:74,radius:38,variant})
    const gate={index:4,corridor:{centerY:200},meteors:[rock]}
    c.clearRect(0,0,100,148)
    drawHazards(c,[gate],level,t,100,sprites)
    const {data}=c.getImageData(0,0,100,148)
    assert.equal(data[(74*100+50)*4+3],255)
    return Buffer.from(data)
  }
  const styles=[]
  for (const level of levels) {
    for (let v=0;v<3;v++) {
      const start=sample(level,v,0)
      assert.ok(!start.equals(sample(level,v,0.45)),level+' '+v)
      assert.ok(start.equals(sample(level,v,0)))
      assert.ok(styles.every(frame=>!frame.equals(start)))
      styles.push(start)
    }
  }
})

test('animated edges stay out of the guaranteed lane for both sides and all variants',async () => {
  const sprites=await loadRocks()
  const c=createCanvas(288,320).getContext('2d')
  // Tightest placement, with no tidal or eruption offset away from the opening.
  for (const radius of [22,30,38]) {
    const meteors=[]
    for (const side of [-1,1]) {
      for (let variant=0;variant<3;variant++) {
        meteors.push({x:48+variant*96,y:160+side*(82+radius),radius,variant})
      }
    }
    const gate={index:6,meteors,corridor:{centerY:160,height:164}}
    for (const level of [...levels,'fallback']) {
      let peak=0
      for (let i=0;i<48;i++) {
        c.clearRect(0,0,288,320)
        if (level==='fallback') drawHazards(c,[gate],'space',i/2,288,{})
        else drawHazards(c,[gate],level,i/2,288,sprites)
        for (const y of [78,241]) {
          const {data}=c.getImageData(0,y,288,1)
          for (let j=3;j<data.length;j+=4) peak=Math.max(peak,data[j])
        }
      }
      // Allow only a faint antialiasing fringe on the first pixel.
      assert.ok(peak<32,level+' radius '+radius+' edge alpha '+peak)
    }
  }
})
