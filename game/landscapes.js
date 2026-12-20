'use strict'

const { sparkle, balloon, sails } = require('./scenery')
const { oval, path, box } = require('./ui-kit')
const { storm, current, worlds } = require('./worlds')

// The five backdrops and their moving landmarks share a 360 x 640 artboard.
const { sin, cos, PI } = Math
const ringCenter={x:267,y:140}
const cloudBanks = [
  // Offset, height, width, speed and opacity. The lowest two drift over the hilltops.
  [108,136,118,6,0.52], [328,187,102,11,0.68], [197,234,56,5,0.26],
  [64,374,88,9,0.34], [265,415,98,5,0.44],
  [241,617,227,21,0.78], [532,645,313,31,0.95]
]

const sunsetBanks = [[238,130,85,6,0.3],[77,177,155,9,0.23],[405,221,79,5,0.17]]

function clouds(c,t,travel,banks,color,aspect=1) {
  for (const [offset,y,w,speed,opacity] of banks) {
    const x=360-((offset+travel*speed/92)%(360+w))
    c.save()
    c.translate(x,y+3*sin(t*0.6+offset))
    c.scale(w/100,w/100*aspect)
    c.globalAlpha*=opacity
    c.beginPath()
    c.moveTo(4,0)
    c.bezierCurveTo(-7,-1,5,-19,24,-15)
    c.bezierCurveTo(30,-39,64,-38,68,-16)
    c.bezierCurveTo(85,-25,106,0,94,0)
    c.closePath()
    c.fillStyle=color
    c.fill()
    c.restore()
  }
}

function meadow(c,t,travel) {
  clouds(c,t,travel,cloudBanks,'#fffefa')
  c.save()
  c.globalAlpha*=0.66
  balloon(c,385-(travel*0.085+104)%410,153+10*sin(0.8*t),0.56)
  balloon(c,380-(travel*0.055+311)%400,199+8*sin(0.95*t+2),0.36)
  c.restore()

  // Windmill on the mint hill. One silhouette and a single cool shadow.
  path(c,[245,528,249,502,265,502,269,528],'#fff5d9')
  path(c,[261,502,265,502,269,528,263,528],'#a1d3db')
  box(c,254,518,6,10,3,'#4985ac')
  path(c,[245,504,257,492,269,504],'#e16a5c')
  sails(c,257,505,0.58,t)
  // The white streaks follow the waterfall on the right island.
  for (let i=0;i<5;i++) {
    const f=(t*0.94+i*0.2)%1
    const x=294+i*3.2+5*(1-f)**4
    box(c,x,595+49*f,1.8,6+9*f,1,'#e1fffbaf')
  }
  const light=Math.max(0,cos(1.85*t))
  c.save()
  c.translate(48,537)
  c.rotate(0.16*sin(1.85*t)-0.19)
  c.globalAlpha*=light
  path(c,[0,-1,84,-12,84,12,0,1],'#fff8bc8c')
  c.restore()
  sparkle(c,48,537,2+5*light,'#fffdd1')
}

function satellite(c,t) {
  const a=t*0.92+1.1
  const depth=sin(a)
  const k=0.82+0.2*depth
  c.save()
  // On the far half of the orbit the planet occludes the solar panels.
  if (depth<0) {
    c.beginPath()
    c.rect(-135,-85,270,170)
    c.moveTo(39,0)
    c.arc(0,0,39,0,-2*PI,true)
    c.clip()
  }
  c.translate(94*cos(a),34*depth+15*cos(a))
  c.rotate(0.34*sin(a+0.8))
  c.scale(k,k)
  c.globalAlpha*=0.82
  path(c,[-13,0,13,0],null,'#b2ceff',2)
  for (const side of [-1,1]) {
    const x=side*12
    box(c,x-5,-4,10,8,0.8,'#3666b7','#9ce3ff',0.9)
    path(c,[x,-4,x,4],null,'#a3deff',0.7)
    path(c,[x-5,0,x+5,0],null,'#a3deff',0.7)
  }
  box(c,-4,-5,8,10,2,'#f6d580','#fff2d3',1)
  oval(c,0,-5,5,2,'#fbffff')
  if (cos(t*5)>0) sparkle(c,0,-8,3,'#b8feff')
  c.restore()
}

function planet(c,t) {
  c.save()
  c.rotate(-0.32)
  // Two halves of the same ellipse keep the ring and its glint together.
  const ring = (from,to) => {
    c.beginPath()
    c.ellipse(0,0,63,11,0,from,to)
    c.strokeStyle='#ffe0ab'
    c.lineWidth=5
    c.stroke()
  }
  ring(PI,2*PI)
  oval(c,0,0,37,37,'#ed899e')
  c.save()
  c.clip()
  oval(c,-8,-9,39,39,'#ffb389')
  c.fillStyle='#ffcf95'
  c.fillRect(-39,-23,78,9)
  c.fillStyle='#ee889b'
  c.fillRect(-39,-9,78,5)
  c.fillStyle='#df789d'
  c.fillRect(-39,19,78,6)
  c.restore()
  ring(0,PI)
  const sweep=PI*(t*0.22%1)
  sparkle(c,-63*cos(sweep),11*sin(sweep),4.8*sin(sweep),'#fffbe2')
  c.restore()
}

function orbit(c,t,travel,renderer) {
  const stars=renderer.texture
  for (let i=0;i<stars.length;i+=3) {
    const star=stars[i]
    const x=366-((star.x*372+travel*(0.035+i%4*0.063))%372)
    const y=star.y*477
    // Do not slide distant stars over the face of the planet.
    if ((x-ringCenter.x)**2+(y-ringCenter.y)**2<34*34) continue
    const pulse=(1+sin(t*(1.6+i%4)+i*1.8))*0.5
    if (i%7===0) sparkle(c,x,y,1.6+2.5*pulse,'#d6faff')
    else {
      c.fillStyle=i%3?'#ace6ff9a':'#fff4ceac'
      const r=0.4+pulse*1.35
      c.fillRect(x,y,r,r)
    }
  }
  c.save()
  c.translate(ringCenter.x,ringCenter.y)
  c.scale(0.83,0.83)
  planet(c,t)
  satellite(c,t)
  c.restore()
  // Short, tapering light trails in the distance, above the main route.
  for (let i=0;i<2;i++) {
    const f=(t*0.27+0.13+i*0.55)%1
    if (f>0.27) continue
    const x=384-f*1670, y=55+i*34+f*568
    const tail=c.createLinearGradient(x,y,x+88,y-30)
    tail.addColorStop(0,'#fbffff')
    tail.addColorStop(1,'#88dcff00')
    path(c,[x,y-1.3,x+90,y-31,x+90,y-29,x,y+1.3],tail)
    sparkle(c,x,y,4.5,'#f5ffff')
  }
}

function shoal(c,t,x,y,k) {
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  for (let i=0;i<8;i++) {
    const dx=i*14+3*sin(t+i)
    const dy=sin(i*1.7)*(8+i*2)+4*cos(2*t-i)
    const size=5+i%3
    const tail=size*(1.38+0.28*sin(t*8+i))
    const hue='#075a9075'
    oval(c,dx,dy,size,size*0.41,hue)
    path(c,[dx-size*0.6,dy-size*0.25,dx+1,dy-size*0.75,dx+size*0.6,dy-size*0.25],hue)
    path(c,[dx+size*0.72,dy,dx+tail,dy-3,dx+tail,dy+3],hue)
  }
  c.restore()
}

function whale(c,t,travel) {
  const phase=t*2.7
  const tail=10*sin(phase)
  c.save()
  c.translate(434-(travel*0.14+23*t+126)%544,381+13*sin(t*0.93))
  c.rotate(-0.06*cos(phase)-0.07)
  c.globalAlpha*=0.21
  c.fillStyle='#075282'
  c.beginPath()
  c.moveTo(-52,0)
  c.bezierCurveTo(-54,-15,-27,-21,8,-12)
  c.quadraticCurveTo(17,-16,23,-14)
  c.lineTo(18,-9)
  c.quadraticCurveTo(42,1,55,tail)
  // The flukes lag behind the tail stock and rotate through the stroke.
  const tip=tail+9*cos(phase)
  c.bezierCurveTo(61,tail-7,66,tip-4,77,tip-12)
  c.quadraticCurveTo(76,tip-2,66,tail+2)
  c.quadraticCurveTo(74,tip+4,77,tip+14)
  c.quadraticCurveTo(61,tail+12,55,tail+4)
  c.bezierCurveTo(24,6,-23,27,-47,9)
  c.quadraticCurveTo(-52,6,-52,0)
  c.fill()
  oval(c,-35,2,1.3,1.3,'#062758')
  c.fillStyle='#074887'
  c.translate(-18,9)
  c.rotate(0.29*sin(phase-1))
  c.beginPath()
  c.moveTo(-2,0)
  c.quadraticCurveTo(14,18,31,16)
  c.quadraticCurveTo(20,10,12,-3)
  c.fill()
  c.restore()
}

function reef(c,t,travel) {
  // Broad translucent ribbons stop above the flight lane.
  const light=c.createLinearGradient(0,22,0,192)
  light.addColorStop(0,'#c2ffef40')
  light.addColorStop(1,'#c2ffef00')
  for (const [left,width] of [[15,43],[76,16],[209,32]]) {
    const x=left+7*sin(t*0.65+left)
    const dx=75+18*cos(t*0.54+left)
    path(c,[x,14,x+width,14,x+dx+width*1.6,195,x+dx,195],light)
  }
  for (let i=0;i<7;i++) {
    const x=15+(i*93)%336, y=9+i%3*8+5*sin(t*1.5+i)
    sparkle(c,x,y,1.6+1.5*sin(t*2.7+i*2),'#edffffbe')
  }
  shoal(c,t,372-(travel*0.11+t*18+137)%526,162+10*sin(t*0.78),1)
  whale(c,t,travel)
  for (let i=0;i<13;i++) {
    const x=370-(i*97+travel*(0.05+i%3*0.04))%380+5*sin(t*1.7+i*2)
    const y=650-((i*79+t*(21+i%8*4))%663)
    const r=1.5+i%5
    oval(c,x,y,r,r,'#dcffff14','#d5ffff67',0.8)
    oval(c,x-r*0.3,y-r*0.46,r*0.32,r*0.16,'#ffffffb8',null,0,-0.5)
  }
}

function caldera(c,t,travel) {
  clouds(c,t,travel,sunsetBanks,'#ffc6a5',0.52)
  const burst=Math.max(0,sin(2.2*t))**3
  // A few round puffs peel away from the vent, staying below the flight lane.
  for (let i=0;i<4;i++) {
    const f=(t*0.29+i/4)%1
    c.save()
    c.globalAlpha*=0.28*sin(PI*f)
    oval(c,235+51*f*f+3*sin(3*t-i),505-67*f,6+14*f,6+10*f,'#bc6376')
    c.restore()
  }
  oval(c,233,512,36,3.6,'#ff9352')
  oval(c,233,511,28+5*burst,2+burst,'#ffde78')
  for (let i=-1;i<=1;i++) {
    const height=burst*(i===0?34:18+5*sin(i*4+t*8))
    const x=233+10*i
    c.beginPath()
    c.moveTo(x-6,511)
    c.bezierCurveTo(x-6,511-height*0.65,x+10*i-7,511-height,x+10*i,511-height)
    c.bezierCurveTo(x+10*i+7,511-height,x+6,511-height*0.65,x+6,511)
    c.fillStyle=i?'#ffad50':'#ffde78'
    c.fill()
  }
  for (let i=0;i<9;i++) {
    const age=(t*0.86+i*0.291)%1
    const power=0.22+0.78*Math.max(0,sin(2.2*(t-age/0.86)))
    const x=233+sin(i*8.23)*(6+age*47)
    const y=511-age*(1-age)*power*(110+i%5*34)
    const r=(1-age)*1.8+0.6
    oval(c,x,y,r,r*1.36,i%3?'#ffae4d':'#fff198')
  }
  for (let i=0;i<14;i++) {
    const f=(t*(0.11+0.009*(i%6))+i*0.191)%1
    const x=(i*97+427-54*f+8*sin(i+t*1.6))%385-8
    const y=620-f*(300+i%7*37)
    const size=(1.2+i%3*0.4)*sin(PI*f)
    oval(c,x,y,size*0.8,size*1.45,'#ffe5a59a',null,0,-0.5)
  }
  // Short flat streaks trace the painted river bend.
  for (let i=0;i<4;i++) {
    const f=(t*0.35+i/4)%1
    const x=181-26*sin(f*6.8-0.9)
    oval(c,x,602+41*f,(3+9*f)*sin(PI*f),1.6,'#ffdd72bf')
  }
}

function aurora(c,t) {
  // Two continuous paper-like ribbons replace the many individual glow gradients.
  for (let band=0;band<2;band++) {
    const y=135+band*11+9*sin(0.83*t+band*1.7)
    const wave=26*sin(t*0.86+band)
    const color=c.createLinearGradient(0,80,0,211)
    color.addColorStop(0,'#92ffe500')
    color.addColorStop(0.62,band?'#ccbaff68':'#67ffdd9c')
    color.addColorStop(1,band?'#e8beff98':'#9affdd55')
    c.beginPath()
    c.moveTo(-10,y+22)
    c.bezierCurveTo(91,y-59+wave,214,y+73-wave,370,y-19)
    c.lineTo(370,y-77)
    c.bezierCurveTo(210,y+43-wave,88,y-99+wave,-10,y-27)
    c.closePath()
    c.fillStyle=color
    c.fill()
  }
  for (let i=0;i<8;i++) {
    const x=34+(i*137)%307
    sparkle(c,x,120+i*11+7*sin(i*3),1.8+1.4*sin(t*1.86+i*3),'#f1fffbd4')
  }
  for (let i=0;i<12;i++) {
    const x=51+(i*71)%270+4*sin(t+i)
    const y=582+(i*23)%33+1.3*sin(2*t+i)
    const k=0.55+0.45*cos(t*1.72+i*96)
    oval(c,x,y,3+9*k,k*1.3,i%3?'#c4fff2bd':'#f9e7ffba')
  }
  for (const x of [213,264]) {
    for (let i=0;i<3;i++) {
      const sway=2.1*cos(t*1.7+i*5+x)
      oval(c,x+sway,580+i*5,6-i+sway,1.3,'#fff5b898')
    }
  }
}

function snow(c,w,h,t) {
  const gust = storm(t)
  const fall = 1+4*(current('ice',t)-1)
  // Integrate the 9s gust envelope so flakes never reverse when the wind drops.
  const phase=t%9
  const wind=4*Math.floor(t/9)+(phase<4?0:phase<5?(phase-4)**2/2:phase<8?phase-4.5:4-(9-phase)**2/2)
  c.strokeStyle = 'rgba(255,255,255,0.58)'
  c.beginPath()
  for (let i=0;i<38;i++) {
    const x = (w+32) - ((i*109+i*i*7+t*(28+i%21)+wind*66)%(w+40))
    const y = (i*73+i*i*17+t*(34+i%17))%h
    c.moveTo(x,y)
    c.lineTo(x-1-14*gust,y+(i%3+2)*fall)
  }
  c.lineWidth = 1.6
  c.stroke()
}

// Each band travels a fraction of actual obstacle displacement. Offsets
// are wrapped only once the complete cutout has left the screen.
const tracks=[
  {speed:0.17,cycle:794,items:[[42,134,0],[342,168,1],[583,98,0]]},
  {speed:0.54,cycle:1016,items:[[-87,228,0],[198,245,1],[504,176,0],[735,201,1]]}
]

function terrain(c,w,h,level,t,sheet,distance) {
  if (!sheet) return
  const row=worlds[level].number-1
  const k=Math.min(w/360,h/585)
  const view=w/k
  const islands=level==='cloud'
  c.save()
  c.translate(0,h)
  c.scale(k,k)
  const alpha=c.globalAlpha
  for (const [index,{speed,cycle,items}] of tracks.entries()) {
    const far=index===0
    const offset=distance*speed/k%cycle
    c.globalAlpha=alpha*(far?(islands?0.44:0.64):1)
    for (const [start,size,col] of items) {
      const width=far && islands ? size*0.66 : size
      const first=(start-offset+width+cycle)%cycle-width
      const height=width*112/272
      const y=far && islands
        ? -h/k*0.29-height*0.5+4*sin(t+col*2)
        : -height*(far?0.82:0.64)
      for (let x=first;x<view;x+=cycle) {
        c.drawImage(sheet,col*272,row*112,272,112,x,y,width,height)
      }
    }
  }
  c.restore()
}

const effects={cloud:meadow,space:orbit,ocean:reef,lava:caldera,ice:aurora}
// Bias the crop toward the lighthouse, ringed planet, sun or moon on tall phones.
const focus={cloud:0.42,space:0.78,ocean:0.5,lava:0.11,ice:0.24}

function draw(c,w,h,level,t,image,renderer,distance=185*t) {
  const k=Math.max(w/340,h/640)
  const extra=360*k-w
  const travel=distance/k
  const anchor=extra*focus[level]
  const x=-anchor-Math.min(10,extra*0.16,anchor)*sin(travel/414)
  c.save()
  c.translate(x,(h-640*k)*0.67)
  c.scale(k,k)
  c.drawImage(image,0,0,360,640)
  effects[level](c,t,travel,renderer)
  c.restore()
  terrain(c,w,h,level,t,renderer.sprites.parallax,distance)
  if (level==='ice') snow(c,w,h,t)
}

module.exports={draw,snow}
