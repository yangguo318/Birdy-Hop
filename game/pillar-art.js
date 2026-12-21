'use strict'

const { box, oval, path, fill } = require('./ui-kit')
const { getObstacleSolidRects } = require('./obstacle-geometry')
const { getFlagGeometry } = require('./collision')

// Local width is 48. Positive Y points away from the opening, for both caps.
// Keep the outline inside the gap boundary, even on the short bypass pieces.
const ink = '#183450'
const stone = ['#f6b771','#ffca83','#f7c078']
const seam = '#b56a43'

function shaft(c,h,seed) {
  // Keep subpixel block joints opaque as the camera scrolls.
  c.fillStyle=stone[0]
  c.fillRect(1,0,46,h)
  for (let y=0,i=0;y<h;i++) {
    const step = 59 + (i*17+seed)%24
    const len = Math.min(step,h-y)
    const tone=stone[(i+seed)%stone.length]
    if (tone!==stone[0]) {
      c.fillStyle=tone
      c.fillRect(1,y,46,len)
    }
    if (i>0 && len>20) {
      const x = 9+(i*13+seed)%17
      box(c,x,y+len*0.51,8,3,1.5,'#bc623663')
      box(c,x+6,y+len*0.51+5,4,2.5,1.2,'#bc623663')
    }
    if (y>0 && len>=3) {
      const notch = (i+seed)%2 ? 12 : 32
      path(c,[1,y-2,notch-4,y-2,notch,y-5,notch+4,y-2,47,y-2,47,y+2,1,y+2],seam)
      path(c,[2,y+1,notch-4,y+1,notch,y+3,notch+4,y+1,46,y+1,46,y+3,2,y+3],'#ffe6a1')
    }
    y+=step
  }
  c.fillStyle='#ffedaaa6'
  c.fillRect(2,0,5,h)
  c.fillStyle='#c6673580'
  c.fillRect(37,0,10,h)
  c.fillStyle='#a35236a8'
  c.fillRect(43,0,4,h)
  c.strokeStyle=ink
  c.lineWidth=2.6
  c.beginPath()
  c.moveTo(1.3,0)
  c.lineTo(1.3,h)
  c.moveTo(46.7,0)
  c.lineTo(46.7,h)
  c.stroke()
}

function stud(c,x,y) {
  oval(c,x,y,2.1,2.1,'#ffcd52','#82412b',1.1)
  oval(c,x-0.5,y-0.5,0.85,0.85,'#fff7bd')
}

function turf(c) {
  // Warm stone cornice under a soft, scalloped mat of grass.
  box(c,1,10,46,16,4,'#a25636')
  box(c,-1,6,50,16,4,'#dc8036',ink,2.3)
  box(c,0.5,8,47,11,2.5,'#ffbd4a')
  box(c,5,17,23,1.8,0.9,'#ffe591')
  c.beginPath()
  c.moveTo(-2,8)
  c.quadraticCurveTo(-2,1.3,5,1.3)
  c.lineTo(43,1.3)
  c.quadraticCurveTo(50,1.3,50,8)
  c.quadraticCurveTo(50,18,41,14)
  c.bezierCurveTo(39,21,31,21,30,13)
  c.quadraticCurveTo(23,19,17,13)
  c.bezierCurveTo(15,18,7,19,6,13)
  c.quadraticCurveTo(-2,17,-2,8)
  c.closePath()
  fill(c,'#54c635',ink,2.5)
  c.beginPath()
  c.moveTo(0,8)
  c.quadraticCurveTo(0,3,6,3)
  c.lineTo(42,3)
  c.quadraticCurveTo(48,3,48,8)
  c.quadraticCurveTo(44,12,39,9)
  c.quadraticCurveTo(34,15,30,9)
  c.quadraticCurveTo(23,14,16,9)
  c.quadraticCurveTo(10,14,6,9)
  c.quadraticCurveTo(1,12,0,8)
  fill(c,'#a6eb3e')
  box(c,5,4,18,2.6,1.3,'#edff98')
  box(c,25,4,4,2.6,1.3,'#edff98')
}

function carving(c) {
  // Low contrast keeps the tiny wing relief distinct from pickups.
  for (const side of [-1,1]) {
    c.save()
    c.translate(24,36)
    c.scale(side,1)
    c.beginPath()
    c.moveTo(3,4)
    c.quadraticCurveTo(3,-2,14,-4)
    c.quadraticCurveTo(13,0,9,1)
    c.lineTo(12,1)
    c.quadraticCurveTo(10,5,3,4)
    fill(c,'#bf6d3e')
    c.restore()
  }
  path(c,[24,31,27,35,24,40,21,35],'#bf6d3e')
}

function vine(c,seed,t) {
  c.save()
  if (seed>0.5) { c.translate(48,0); c.scale(-1,1) }
  c.translate(12,16)
  c.rotate(0.055*Math.sin(t*2.6+seed*6.28))
  c.beginPath()
  c.moveTo(0,0)
  c.bezierCurveTo(-7,11,15,14,3,34)
  fill(c,null,'#195746',2.6)
  for (const [x,y,angle,size] of [[0,9,0.27,1],[5,17,2.56,0.94],[6,23,0.55,0.88],[5,30,2.02,0.73]]) {
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    c.scale(size,size)
    c.beginPath()
    c.moveTo(0,0)
    c.quadraticCurveTo(4,-8,14,-1)
    c.quadraticCurveTo(7,9,0,0)
    fill(c,'#54ce3d','#185746',1.9)
    path(c,[1,0,11,-1,5,2],'#bbf558')
    c.restore()
  }
  for (let i=0;i<5;i++) {
    const a=i*Math.PI*0.4
    oval(c,21+3.6*Math.cos(a),9+3.6*Math.sin(a),2.8,2.8,'#fffdeb')
  }
  oval(c,21,9,2.8,2.8,'#ffb01e','#b95c25',1)
  c.restore()
}

function plank(c) {
  c.save()
  c.translate(24,38)
  c.rotate(-0.16)
  box(c,-20,-6,40,13,2,'#934123',ink,2)
  box(c,-19,-5,38,8,1,'#d87833')
  box(c,-19,-5,38,2,1,'#ffbd64')
  box(c,-10,-1,13,1.5,0.75,'#a84b25')
  box(c,0,1,9,1.2,0.6,'#ffad54')
  stud(c,-14,0)
  stud(c,14,0)
  c.restore()
}

function gate(c,bypass) {
  const h=bypass ? 13 : 20
  box(c,-1,1.25,50,h-1.25,3.5,'#315572',ink,2.5)
  if (bypass) {
    box(c,1,3,46,3,1.5,'#6bffe4')
    box(c,8,7,32,2.5,1.2,'#39bfa9')
  } else {
    for (let i=0;i<4;i++) {
      const x=3+i*10
      path(c,[x,15,x+5,5,x+11,5,x+6,15],'#ffce46')
    }
    box(c,2,3,44,1.5,0.75,'#b9e1ec')
  }
}

function segment(c,rect,obstacle,s,t,atGap,split) {
  const top=rect.section==='top'
  const seed=obstacle.decorationSeed || 0
  const variant=obstacle.styleVariant
  // Fit both faces even when the stone between the two openings is only 28 px.
  const units=atGap ? (split ? 36 : 27) : 15
  const k=Math.min(s,rect.height/units)
  const h=rect.height/k
  c.save()
  c.translate(rect.x,top ? rect.y+rect.height : rect.y)
  c.scale(rect.width/48,top ? -k : k)
  // Recess the stone under the rounded ends so its corners cannot peek out.
  const inset=atGap ? 10 : 6
  c.save()
  c.translate(0,inset)
  shaft(c,h-inset-(atGap && split ? 6 : 0),Math.floor(seed*24))
  c.restore()
  if (atGap) {
    if (obstacle.electricGateBypass) gate(c,false)
    else {
      turf(c)
      if ((variant==='leafy' || variant==='leaf') && h>=61) vine(c,seed,t)
      else if (variant==='patched' && h>=52) plank(c)
      else if (h>=45) carving(c)
    }
  }
  if (split) {
    if (atGap) { c.translate(0,h); c.scale(1,-1) }
    gate(c,true)
  }
  c.restore()
}

function pennant(c,obstacle,t) {
  const {points:[a,tip,b],pole,section}=getFlagGeometry(obstacle)
  const end=section==='top' ? pole.y : pole.y+pole.height
  const y=section==='top' ? end-10 : end+10
  c.lineCap='round'
  path(c,[obstacle.x,y,a.x,y,a.x,end],null,ink,3.5)
  box(c,pole.x,pole.y,pole.width,pole.height,2,'#ffe49b',ink,1.7)
  path(c,[a.x,a.y,tip.x,tip.y,b.x,b.y],'#fc4a51',ink,2.2)
  const wave=1.3*Math.sin(3*t+(obstacle.decorationSeed||0)*6.28)
  path(c,[a.x-5,a.y+4,tip.x+8,tip.y,a.x-5,b.y-4,a.x-9,tip.y+wave],'#ffdf76')
  stud(c,a.x,end)
}

function drawPillar(c,obstacle,layout,t=0) {
  const rects=getObstacleSolidRects(obstacle,{top:layout.playTop,bottom:layout.playBottom})
  const bypass=obstacle.electricGateBypass
  c.save()
  c.lineJoin='round'
  for (const rect of rects) {
    const split=bypass && bypass.section===rect.section
    const atGap=!split || (rect.section==='top' ? rect.y>bypass.y : rect.y<bypass.y)
    segment(c,rect,obstacle,layout.scale,t,atGap,split)
  }
  if (obstacle.styleVariant==='flagged') pennant(c,obstacle,t)
  c.restore()
}

module.exports={drawPillar}
