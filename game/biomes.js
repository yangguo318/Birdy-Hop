'use strict'

const { storm, current } = require('./worlds')
const scenery = require('./scenery')
const ink = '#261e40'
const tau = Math.PI * 2

function paint(c, fill, line) {
  c.fillStyle = fill
  c.fill()
  if (line) {
    c.lineWidth = line
    c.strokeStyle = ink
    c.stroke()
  }
}
function oval(c,x,y,rx,ry,color,line) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,tau)
  paint(c,color,line)
}
function poly(c, color, points, line) {
  c.beginPath()
  c.moveTo(points[0],points[1])
  for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
  paint(c,color,line)
}
function wash(c,h,colors) {
  const g = c.createLinearGradient(0,0,0,h)
  colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color))
  return g
}
function sea(c,w,h,t) {
  c.fillStyle = wash(c,h,['#86f1de','#169aca','#193577','#161e53'])
  c.fillRect(0,0,w,h)
  const rays = c.createLinearGradient(0,0,0,h*0.7)
  rays.addColorStop(0,'rgba(187,255,249,0.23)')
  rays.addColorStop(1,'rgba(187,255,249,0)')
  for (let i=0; i<7; i++) {
    const x = w*(i/5+0.035*Math.sin(t+i))
    poly(c,rays,[x,0,x+8+i%3*12,0,x-h*0.08,h*0.7,x-h*0.29,h*0.7])
  }
  for (let i=0; i<10; i++) {
    const x = (w+55) - (t*13+i*128)%(w+100), y = h*(0.18+0.125*(i%5))+Math.sin(2*t+i)*6
    const size = 6+i%4*2
    const hue = 'rgba(14,70,123,0.34)'
    oval(c,x,y,size,0.47*size,hue)
    poly(c,hue,[x+size*0.82,y,x+size*1.55,y-5,x+size*1.55,y+5])
  }
  for (let i=0; i<25; i++) {
    const x = (i*97)%w+8*Math.sin(2*t+i)
    const y = h+9-(i*73+t*(16+i%8))%(h+20), r = 2+i%5
    oval(c,x,y,r,r,'rgba(171,250,255,0.16)')
    oval(c,x-r*0.32,y-r*0.48,r*0.38,r*0.18,'rgba(221,255,255,0.55)')
  }
  for (let i=0;i<=8;i++) {
    const x = w*i/8, y = h-22-12*Math.sin(7*i)
    oval(c,x,y+32,60,40,'#152457')
    c.lineCap = 'round'
    c.strokeStyle = i%3 === 0 ? '#c75480' : '#246981'
    c.lineWidth = 5
    for (let j=-1;j<=1;j++) {
      c.beginPath()
      c.moveTo(x,y+30)
      c.bezierCurveTo(x-3,y-21,x+j*19,y+3,x+j*20+4*Math.sin(t+i),y-16-23*Math.abs(Math.cos(8*i+j)))
      c.stroke()
    }
    oval(c,x,h+8,45,25+9*Math.sin(4*i),'#12193f')
  }
}
function volcano(c,w,h,t) {
  c.fillStyle = wash(c,h,['#372052','#b64160','#ff9759','#ffdb68'])
  c.fillRect(0,0,w,h)
  oval(c,w*0.75,h*0.22,45,45,'#ffb269')
  oval(c,w*0.75,h*0.22,38,38,'#ffdc83')
  for (let i=0;i<7;i++) {
    const x = (i*147+t*7)%(w+160)-80
    oval(c,x,h*(0.16+0.06*(i%4)),55,5,'rgba(255,190,136,0.21)')
  }
  for (const [u,v,k] of [[0.86,0.73,0.78],[0.25,0.65,1]]) {
    c.save()
    c.translate(u*w,v*h)
    c.scale(k*w/390,k*h/720)
    poly(c,'#723056',[-220,380,-82,91,-29,0,29,0,72,90,260,380])
    poly(c,'#482143',[-220,380,-82,91,-29,0,-2,47,-20,105,8,167,20,380])
    poly(c,'#ff6335',[-48,35,-29,0,29,0,59,62,20,29,35,89,-4,26,-21,68,-19,22])
    oval(c,0,1,31,7,'#ffce58')
    const burst = Math.pow(Math.max(0,Math.sin(2.4*t+k*12)),2)
    for (let i=0;i<12;i++) {
      const f = (t*0.95+i/12)%1
      const x = f*105*Math.sin(i*75)
      const y = -f*(1-f)*(220+320*burst) + 26*f
      oval(c,x,y,2+i%3,5,i%2 ? '#fff381' : '#ff753d')
    }
    c.restore()
  }
  for (let i=0;i<10;i++) {
    const x = w*i/8-20
    poly(c,'#321c3b',[x-75,h,x,h-100-60*Math.sin(i*9),x+50,h-70,x+110,h])
  }
  c.fillStyle = '#f74f32'
  c.fillRect(0,h-48,w,48)
  for (let i=0;i<12;i++) {
    const x = i*w/10, y = h-45+Math.sin(t*2+i)*4
    oval(c,x,y,30,7,'#ffcf4b')
    oval(c,x,h-20+Math.cos(t*3+i)*8,14,3,'#ff8937')
  }
  for (let i=0;i<35;i++) {
    oval(c,(i*147)%w+8*Math.sin(t+i),h-((37*i+t*44)%(h-10)),1+i%2,2+i%3,'#ffb455')
  }
}
function glacier(c,w,h,t) {
  c.fillStyle = wash(c,h,['#172359','#365caa','#7acddc','#ffefd5'])
  c.fillRect(0,0,w,h)
  for (let j=0;j<2;j++) {
    const g = c.createLinearGradient(0,0,0,h*0.45)
    g.addColorStop(0,'rgba(84,222,219,0)')
    g.addColorStop(1,j ? 'rgba(207,149,251,0.50)' : 'rgba(87,255,207,0.72)')
    c.beginPath()
    c.moveTo(-10,0)
    for (let i=-1;i<=21;i++) {
      c.lineTo(w*i/20,h*(0.31+0.11*Math.cos(i*0.21+t*0.58+j*1.8)+0.025*Math.sin(i*0.72+t)))
    }
    c.lineTo(w+20,0)
    paint(c,g)
  }
  for (let i=0;i<6;i++) {
    const x = w*i/5, y = h*(0.6+0.18*Math.abs(Math.sin(i*4)))
    poly(c,'#6d8fc3',[x-170,h,x,y,x+137,h])
    poly(c,'#46659e',[x,y,x+21,y+70,x-25,h,x+137,h])
    poly(c,'#d9fbff',[x-34,y+(h-y)/5,x,y,x+27,y+(h-y)/5,x+9,y+29,x,y+50,x-10,y+27])
  }
  for (let i=0;i<10;i++) {
    const x = w*i/9-6, y = h-55-30*Math.cos(i*10)
    poly(c,'#b6ecf8',[x-56,h,x,y,x+45,y+16,x+74,h])
    poly(c,'#609ac3',[x,y,x+45,y+16,x+74,h,x+10,h])
  }
  const gust = storm(t)
  const fall = 1+4*(current('ice',t)-1)
  c.strokeStyle = 'rgba(255,255,255,0.75)'
  c.beginPath()
  for (let i=0;i<72;i++) {
    const x = (w+32) - ((i*109+t*39+gust*64)%(w+40)), y = (i*73+t*(34+i%17))%h
    c.moveTo(x,y)
    c.lineTo(x-1-14*gust,y+(i%3+2)*fall)
  }
  c.lineWidth = 1.6
  c.stroke()
}
function hazard(c, rock, level, t, side) {
  const {x,y,radius:r} = rock
  c.save()
  c.translate(x,y)
  c.scale(r/30,r/30)
  c.lineJoin = 'round'
  if (level === 'ocean') {
    const wiggle = 4*Math.sin(t*6+x/55)
    for (let i=-2;i<=2;i++) {
      const a = 9*i
      c.beginPath()
      c.moveTo(a,0)
      c.bezierCurveTo(a+wiggle,13,a-2*wiggle,16,a+wiggle,28-3*Math.abs(i))
      c.lineCap = 'round'
      c.lineWidth = 7
      c.strokeStyle = ink
      c.stroke()
      c.lineWidth = 3
      c.strokeStyle = '#ff96dc'
      c.stroke()
    }
    c.beginPath()
    c.arc(0,0,29,Math.PI,tau)
    c.bezierCurveTo(28,16,17,7,12,8)
    c.quadraticCurveTo(0,17,-12,8)
    c.bezierCurveTo(-18,7,-28,16,-29,0)
    paint(c,'#fa7cbd',3)
    oval(c,0,-8,23,15,'#ffb0d6')
    oval(c,-10,-17,6,3,'#fff7d3')
    for (const i of [-1,1]) oval(c,9*i,-3,3,4,ink)
  } else if (level === 'lava') {
    c.scale(1,-side)
    const f = 6*Math.sin(t*11+x)
    poly(c,'#ff973d',[-24,-10,-27,-38,-12,-29,0,-51-f,13,-24,22,-36,24,-9],2)
    oval(c,0,0,29,29,'#d93035',3)
    oval(c,-1,1,25,25,'#ff812f')
    poly(c,'#ffe565',[-18,-5,-7,0,0,-16,10,-5,16,-9,19,7,8,19,-9,20,-20,7])
    oval(c,-2,8,8,8,'#fff6bb')
  } else {
    c.scale(1,-side)
    poly(c,'#71bcf7',[-29,-5,-18,-23,7,-29,27,-15,25,7,15,22,12,9,1,32,-10,13,-16,22,-22,15],3)
    poly(c,'#e1ffff',[-27,-6,-17,-21,6,-27,13,-13,-5,-9,0,28,-11,7,-16,16,-19,12])
    poly(c,'#5873cd',[0,28,12,-12,25,-14,23,6,16,15,13,4])
    poly(c,'#fff',[-15,-16,6,-24,-3,-14,-19,-8])
    scenery.sparkle(c,-20,-10,6+2*Math.cos(t*5),'white')
  }
  c.restore()
}
function scene(c, w, h, level, t, renderer, gates) {
  if (level === 'space') {
    scenery.cosmos(c,w,h,t,renderer.texture)
    if (gates) scenery.rocks(c,gates,renderer.sprites,t,w)
    return
  }
  c.save()
  if (level === 'ocean') sea(c,w,h,t)
  else if (level === 'lava') volcano(c,w,h,t)
  else glacier(c,w,h,t)
  for (const gate of gates || []) {
    for (const rock of gate.meteors) {
      if (rock.x < w+48 && rock.x > -48) hazard(c,rock,level,t,Math.sign(rock.y-gate.corridor.centerY))
    }
  }
  c.restore()
}
module.exports = { scene }
