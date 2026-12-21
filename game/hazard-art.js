'use strict'

const {fill,oval,path} = require('./ui-kit')
const {sparkle} = require('./scenery')

// All designs use a 48-unit collision radius. The opening is below the
// upper hazards and above the lower ones. Keep animated tips clear of it.
const ink='#211e40'
const ores=[
  ['#914456','#d66a4b','#ffae63','#ffde92','#1b91e1','#4af8ff'],
  ['#50386c','#85508b','#c080ab','#ffceb3','#e85340','#ffcf3b'],
  ['#773647','#b85753','#eb8c61','#ffcd87','#813ee8','#f18bff']
]
const pits=[
  [[-16,-10,13],[9,17,10],[-19,21,5],[30,1,5]],
  [[12,-13,14],[-15,13,10],[-7,-29,5],[21,16,6]],
  [[-17,7,14],[17,-12,11],[13,24,6],[0,-29,5]]
]

function shard(c,x,y,angle,k,shade,light) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(k,k)
  path(c,[-11,6,-10,-13,0,-24,10,-15,11,4,2,11],shade,ink,4)
  path(c,[-10,5,-9,-12,1,-9,2,9],light)
  path(c,[-9,-12,0,-22,9,-14,1,-9],'#fffbd7')
  path(c,[-9,-12,1,-9,-2,6],'#ffffffae')
  c.restore()
}

function rockArt(c,v) {
  const [shade,mid,face,rim,ore,light]=ores[v]
  c.save()
  // Reserve a little space for the outline as corners rotate past the lane.
  c.scale(0.97,0.97)
  c.lineJoin='round'
  path(c,[-46,-5,-38,-26,-19,-41,4,-46,24,-38,37,-25,46,-4,42,15,
    28,36,7,45,-14,43,-33,32,-44,14],shade,ink,5)
  path(c,[-43,-5,-36,-24,-17,-39,4,-43,22,-36,37,-19,40,4,26,26,
    2,36,-25,30,-39,12],mid)
  path(c,[-43,-5,-36,-24,-17,-39,4,-43,22,-36,33,-17,29,2,11,21,
    -9,26,-28,18,-40,10],face)
  path(c,[-43,-5,-36,-24,-17,-39,4,-43,22,-36,-4,-34,-26,-22],rim)
  path(c,[40,6,36,17,25,33,8,40,24,29],rim)
  for (const [x,y,r] of pits[v]) {
    oval(c,x,y+2,r+1,r,rim)
    oval(c,x,y,r,r*0.92,ink)
    oval(c,x,y+r*0.22,r*0.82,r*0.63,shade)
    oval(c,x+r*0.2,y+r*0.48,r*0.38,r*0.13,mid)
  }
  // Ore is embedded in the rim, with a different seam on each asteroid.
  c.rotate([0.48,3.8,-0.66][v])
  path(c,[-5,-24,-2,-7,-8,-3,-1,5,-3,-2,4,-5,2,-25],shade)
  path(c,[-3,-24,1,-6,-6,-3,-2,-8],light)
  shard(c,12,-22,0.93,0.68,ore,light)
  shard(c,-3,-23,-0.22,0.93,ore,light)
  c.restore()
}

const bells=[
  ['#b33482','#ff65ad','#ffb3c9','#fff18b'],
  ['#682caa','#ba63fb','#f5a7fd','#75ffed'],
  ['#ca375e','#ff735e','#ffbd85','#fffc9c']
]
function jellyfish(c,v,t) {
  const [deep,body,light,glow]=bells[v]
  const wave=Math.sin(t)
  for (let i=-2;i<=2;i++) {
    const x=16*i
    const bend=5*Math.sin(t+i*0.9)
    const tip=39-4*i*i+2*Math.cos(t+i)
    c.beginPath()
    c.moveTo(x,1)
    c.bezierCurveTo(x+2*bend,21,x-2*bend,tip-8,x*0.96+bend,tip)
    fill(c,null,ink,12)
    fill(c,null,i%2 ? body : light,6)
    oval(c,x*0.96+bend,tip,3,3,glow)
  }
  c.save()
  c.scale(1,1+wave*0.018)
  c.beginPath()
  c.moveTo(-45,1)
  c.bezierCurveTo(-45,-59,45,-59,45,1)
  c.quadraticCurveTo(43,24,26,14)
  c.quadraticCurveTo(14,27,0,16)
  c.quadraticCurveTo(-14,27,-26,14)
  c.quadraticCurveTo(-43,24,-45,1)
  c.closePath()
  fill(c,deep,ink,5)
  oval(c,0,-10,41,25,body)
  oval(c,-4,-17,34,19,light)
  // Scalloped, spotted bell and a luminous fringe.
  c.beginPath()
  c.moveTo(-42,-4)
  c.bezierCurveTo(-35,-56,35,-56,42,-4)
  c.quadraticCurveTo(33,-1,24,-15)
  c.quadraticCurveTo(14,-9,0,-17)
  c.quadraticCurveTo(-15,-9,-24,-15)
  c.quadraticCurveTo(-31,-3,-42,-4)
  fill(c,body)
  oval(c,-13,-31,12,5,'#fff9ef',null,0,-0.43)
  if (v===1) sparkle(c,5,-26,8,glow)
  else oval(c,6,-26,5,5,glow)
  oval(c,21,-23,3.5,3.5,glow)
  for (let i=-2;i<=2;i++) {
    const x=17*i, y=14-i*i*1.7
    oval(c,x,y,4,2.5,glow)
  }
  const blink=Math.cos(t*0.29)>0.993
  for (const side of [-1,1]) {
    const x=side*15
    oval(c,x,-3,5.3,blink ? 1.8 : 7.3,ink)
    if (!blink) oval(c,x-1.4,-6,2,2,'#fff')
    oval(c,side*25,3,4.8,2.8,'#ef4679')
  }
  if (v===2) oval(c,0,2,3.1,4,ink)
  else {
    c.beginPath()
    c.moveTo(-4,1)
    c.quadraticCurveTo(0,7,4,1)
    fill(c,null,ink,3)
  }
  c.restore()
}

function fireball(c,v,t,side) {
  const flicker=Math.sin(t)
  const lean=6*Math.cos(t*0.73)+(v-1)*6
  // The tail curls away from the flight lane. Only the round core is solid.
  c.beginPath()
  c.moveTo(-43,-11)
  c.quadraticCurveTo(-51,-34,-30,-57+5*flicker)
  c.quadraticCurveTo(-32,-42,-23,-42)
  c.bezierCurveTo(-10,-52,-26+lean,-66,lean+6,-78-5*flicker)
  c.bezierCurveTo(lean-2,-57,25,-60,21,-38)
  c.quadraticCurveTo(35,-42,30,-57-3*flicker)
  c.quadraticCurveTo(50,-36,42,-10)
  fill(c,'#ff4929',ink,4)
  c.beginPath()
  c.moveTo(-37,-16)
  c.quadraticCurveTo(-16,-30,-27,-40)
  c.quadraticCurveTo(-8,-34,lean-6,-64-4*flicker)
  c.quadraticCurveTo(19,-44,13,-27)
  c.lineTo(35,-40)
  c.lineTo(31,-16)
  fill(c,'#ffcf36')
  oval(c,0,0,45.5,45.5,'#e83626',ink,5)
  oval(c,-1,-2,41,41,'#ff8220')
  oval(c,0,0,35+flicker,35+flicker,'#ffdf3d')
  c.save()
  c.rotate([0,0.51,-0.44][v]+0.05*flicker)
  const basalt=['#572343','#402249','#75253a'][v]
  for (let i=0;i<4;i++) {
    c.rotate(Math.PI/2)
    path(c,[-23,-31,-5,-40,15,-37,25,-29,16,-24,9,-26,-2,-19,-14,-25],basalt,ink,3)
    path(c,[-19,-31,-5,-38,12,-35,0,-34,-7,-29],'#c05558')
    path(c,[15,-21,22,-24,20,-16],'#9b3031')
  }
  c.restore()
  // Only the trailing plume points downward on a rising fireball.
  c.scale(1,-side)
  c.beginPath()
  c.moveTo(-16,12)
  c.bezierCurveTo(-27,-2,-4,-9,-4,-23-flicker*3)
  c.quadraticCurveTo(11,-15,10,-2)
  c.lineTo(16,-8)
  c.bezierCurveTo(26,15,6,23,-3,20)
  c.quadraticCurveTo(-11,19,-16,12)
  fill(c,'#ff5a18')
  c.beginPath()
  c.moveTo(-9,11)
  c.quadraticCurveTo(-10,5,1,-8-2*flicker)
  c.bezierCurveTo(1,0,15,6,7,14)
  c.quadraticCurveTo(-3,21,-9,11)
  fill(c,'#ffffa3')
}

const frost=[
  ['#3155bc','#27aef4','#78edff'],
  ['#4937aa','#716dff','#a9dfff'],
  ['#1769ad','#11c3d0','#72ffe5']
]
function floe(c,v,t,side) {
  const [shade,mid,light]=frost[v]
  const tip=[0,8,-6][v]
  // Short side crystals flank the longer point facing the opening.
  path(c,[-44,-7,-35,-24,-16,-39,9,-41,34,-26,45,-5,41,14,26,32,
    20,18,tip,45,-19,19,-27,31,-41,15],shade,ink,5)
  path(c,[-42,-5,-15,-36,5,-28,-17,10,-27,26,-38,12],light)
  path(c,[-39,2,-31,7,-26,25,-23,3],mid)
  path(c,[23,-18,42,-5,38,13,27,26,25,5],mid)
  path(c,[-31,-9,-8,-34,26,-19,30,5,tip,41,-23,15],mid,shade,2)
  path(c,[-30,-9,-9,-30,-15,0,tip,40,-22,14],light)
  path(c,[tip,40,12,8,28,0,26,8],shade)
  path(c,[-22,12,-13,17,tip,40], '#d6ffff')
  path(c,[-19,-7,-7,-20,11,-18,20,-4,13,10,-5,15,-18,8],shade)
  c.save()
  c.translate(0,-3)
  c.rotate(0.14*(v-1))
  for (let i=0;i<6;i++) {
    c.rotate(Math.PI/3)
    path(c,[0,0,0,-13],null,'#ecffff',3)
    path(c,[-4,-9,0,-6,4,-9],null,'#ecffff',2.4)
  }
  c.restore()
  if (side<0) snowcap(c)
  else {
    path(c,[-34,-24,-16,-37,9,-39,32,-25,12,-28,2,-22,-13,-29],mid)
    path(c,[-16,-37,9,-39,1,-32],light)
    path(c,[tip,41,-13,19,-2,23,5,18,10,25],'#fff')
    path(c,[-37,10,-26,17,-22,13,-27,26],'#fff')
    path(c,[26,11,30,16,38,10,27,26],'#fff')
  }
  sparkle(c,-27,-4,7+3*Math.cos(t),'#fff')
  sparkle(c,29,1,5-2*Math.cos(t),'#fff')
}

function snowcap(c) {
  c.beginPath()
  c.moveTo(-41,-15)
  c.lineTo(-30,-32)
  c.lineTo(-9,-44)
  c.lineTo(12,-43)
  c.lineTo(29,-34)
  c.lineTo(41,-17)
  c.quadraticCurveTo(40,-8,31,-12)
  c.lineTo(20,-21)
  c.quadraticCurveTo(14,-17,7,-24)
  c.quadraticCurveTo(-3,-20,-13,-24)
  c.lineTo(-20,-19)
  c.quadraticCurveTo(-26,-6,-32,-14)
  c.quadraticCurveTo(-43,-5,-41,-15)
  fill(c,'#b0ebff',ink,4)
  path(c,[-39,-15,-28,-31,-9,-42,11,-41,28,-32,38,-18,18,-28,10,-25,
    -11,-31,-28,-19,-27,-24],'#fff')
}

function drawHazards(c,gates,level,t,w,sprites) {
  for (const gate of gates) {
    for (const rock of gate.meteors) {
      const {x,y,radius,variant:v=0}=rock
      if (x+radius<0 || x-radius>w) continue
      const side=y<gate.corridor.centerY ? -1 : 1
      const phase=gate.index*1.7+v+side
      c.save()
      c.translate(x,y)
      c.scale(radius/48,radius/48)
      c.lineJoin=c.lineCap='round'
      if (level==='space') {
        c.rotate(0.29*Math.sin(phase)+side*t*0.29)
        const sprite=sprites['meteor-'+v]
        if (sprite) c.drawImage(sprite,-52,-52,104,104)
        else rockArt(c,v)
      } else if (level==='ocean') {
        jellyfish(c,v,t*4.2+phase)
      } else {
        c.scale(1,-side)
        if (level==='lava') fireball(c,v,t*10+phase,side)
        else floe(c,v,t*4+phase,side)
      }
      c.restore()
    }
  }
}

module.exports={drawHazards,rockArt}
