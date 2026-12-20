'use strict'

const { glow, sparkle, balloon, sails } = require('./scenery')
const { oval, path, box } = require('./ui-kit')
const { storm, current, worlds } = require('./worlds')

// Landmarks use a common 360 x 640 coordinate space. Draw them with the
// painting's camera transform so the hub, falls, crater and lake stay aligned.
const { sin, cos, PI } = Math
const cloudBanks = [
  // offset, height, width, speed, sprite row, opacity
  [106,133,164,6,1,0.55], [354,207,167,11,0,0.77], [190,254,78,5,1,0.33],
  [83,366,107,9,1,0.6], [276,410,103,5,0,0.5],
  [225,636,242,21,2,0.91], [522,655,325,31,2,1]
]
const falls = [[54,539,4,27],[184,559,9,49],[294,562,5,38]]

function clouds(c,t,sheet,travel) {
  if (!sheet) return
  const alpha=c.globalAlpha
  for (const [offset,y,w,speed,row,opacity] of cloudBanks) {
    const x=360-((offset+travel*speed/92)%(360+w))
    c.globalAlpha=alpha*opacity
    c.drawImage(sheet,0,72*row,216,72,x,y-w/6+3*sin(t*0.6+offset),w,w/3)
  }
  c.globalAlpha=alpha
}

function meadow(c,t,travel,renderer) {
  // Distant balloons cross the frame more slowly than the low mist.
  c.save()
  c.globalAlpha*=0.69
  balloon(c,385-(travel*0.085+104)%410,151+13*sin(0.8*t),0.65)
  balloon(c,380-(travel*0.055+311)%400,193+9*sin(0.95*t+2),0.38)
  c.restore()
  sails(c,287.5,493.6,1,t)
  for (const [x,y,w,h] of falls) {
    for (let i=0;i<9;i++) {
      const f=(t*(1.12+i%3*0.1)+i*0.277)%1
      c.fillStyle=i%2?'#ffffff87':'#b5f6ffb0'
      c.fillRect(x+sin(i*13)*w*0.45,y+h*0.81*f*f,0.85,2+6*f)
    }
    glow(c,x,y+h*0.83,8+2*sin(t*4+x),'#dbffff96','#b6eaff00')
  }
  const light=Math.max(0,cos(1.85*t))
  const sweep=0.22*sin(1.85*t)-0.13
  c.save()
  c.translate(38,506)
  c.rotate(sweep)
  c.globalAlpha*=light
  const beam=c.createLinearGradient(0,0,117,0)
  beam.addColorStop(0,'#fff9b9e0')
  beam.addColorStop(1,'#fffac200')
  path(c,[0,-1,118,-19,118,19,0,1],beam)
  c.restore()
  glow(c,38,506,5+15*light,'#fff9a6c0','#ffba4200')
  sparkle(c,38,506,2+4*light,'#fffdea')
  clouds(c,t,renderer.sprites.clouds,travel)
}

function satellite(c,t) {
  const a=t*0.92+1.1
  const depth=sin(a)
  const k=0.82+0.2*depth
  c.save()
  // On the far half of the orbit the planet occludes the solar panels.
  if (depth<0) {
    c.beginPath()
    c.rect(-32,-32,424,704)
    c.moveTo(310,169)
    c.arc(271,169,39,0,-2*PI,true)
    c.clip()
  }
  c.translate(271+94*cos(a),169+34*depth+15*cos(a))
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

function orbit(c,t,travel,renderer) {
  const stars=renderer.texture
  for (let i=0;i<stars.length;i++) {
    const star=stars[i]
    const x=366-((star.x*372+travel*(0.035+i%4*0.063))%372)
    const y=star.y*477
    // Do not slide distant stars over the face of the planet.
    if ((x-271)**2+(y-169)**2<42*42) continue
    const pulse=(1+sin(t*(1.6+i%4)+i*1.8))*0.5
    if (i%10===0) sparkle(c,x,y,1.6+3.2*pulse,'#d6faff')
    else {
      c.fillStyle=i%3?'#ace6ff9a':'#fff4ceac'
      const r=0.4+pulse*1.35
      c.fillRect(x,y,r,r)
    }
  }
  glow(c,305,497,42+11*sin(t*1.9),'#fff3c080','#f695e500')
  // Only the near half of the tilted ring catches this moving highlight.
  const sweep=(t*0.22)%1
  const a=PI*sweep
  sparkle(c,271-70*cos(a)+3*sin(a),170+23*cos(a)+9*sin(a),5*sin(a),'#fff3c7')
  satellite(c,t)
  // Short, tapering light trails in the distance, above the main route.
  for (let i=0;i<2;i++) {
    const f=(t*0.27+0.13+i*0.55)%1
    if (f>0.27) continue
    const x=384-f*1670, y=55+i*34+f*568
    const tail=c.createLinearGradient(x,y,x+88,y-30)
    tail.addColorStop(0,'#fbffff')
    tail.addColorStop(1,'#88dcff00')
    path(c,[x,y-1.3,x+90,y-31,x+90,y-29,x,y+1.3],tail)
    glow(c,x,y,9,'#ffffffba','#83defb00')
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
  c.globalAlpha*=0.32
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
  // Soft shafts fan out from the moving caustics, fading with depth.
  for (let i=0;i<6;i++) {
    c.save()
    c.translate(-32+i*39+8*sin(t*0.68+i),6)
    c.rotate(-0.44+0.06*sin(t*0.75+i*0.85))
    c.scale(17+9*cos(i*4),310+60*sin(t+i))
    glow(c,0,0,1,'#baffee54','#c6f6ff00')
    c.restore()
  }
  for (let i=0;i<14;i++) {
    const x=15+(i*93)%336, y=9+i%3*8+5*sin(t*1.5+i)
    sparkle(c,x,y,1.6+1.5*sin(t*2.7+i*2),'#edffffbe')
  }
  shoal(c,t,372-(travel*0.11+t*18+137)%526,179+10*sin(t*0.78),1.19)
  shoal(c,t,375-(travel*0.09+t*12+292)%470,425+9*cos(t*0.56),0.8)
  whale(c,t,travel)
  for (let i=0;i<27;i++) {
    const x=370-(i*97+travel*(0.05+i%3*0.04))%380+5*sin(t*1.7+i*2)
    const y=650-((i*79+t*(21+i%8*4))%663)
    const r=1.5+i%5
    oval(c,x,y,r,r,'#dcffff14','#d5ffff67',0.8)
    oval(c,x-r*0.3,y-r*0.46,r*0.32,r*0.16,'#ffffffb8',null,0,-0.5)
  }
}

function caldera(c,t) {
  const burst=Math.max(0,sin(2.2*t))**3
  // Gas expands and cools as it rises to the right of the vent.
  for (let i=0;i<8;i++) {
    const f=(t*0.34+i/8)%1
    const x=251+77*f*f+5*sin(4*t-i)
    const y=458-74*f
    c.save()
    c.globalAlpha*=sin(PI*f)*0.53
    glow(c,x,y,14+25*f,'#943a63c9','#f3736300')
    c.restore()
  }
  glow(c,251,464,36+burst*64,'#ffed79e5','#ff571000')
  const jet=c.createLinearGradient(0,464,0,410)
  jet.addColorStop(0,'#fff293f0')
  jet.addColorStop(1,'#ff813b40')
  for (let i=-2;i<=2;i++) {
    const height=(9+45*burst)*(0.78+0.2*sin(i*4+t*8))
    const x=251+4*i
    c.beginPath()
    c.moveTo(x-4,464)
    c.quadraticCurveTo(x-3,464-height*0.8,x+8*i,464-height)
    c.quadraticCurveTo(x+2,464-height*0.6,x+4,464)
    c.fillStyle=jet
    c.fill()
  }
  // Short ballistic arcs originate at the painted crater lip.
  for (let i=0;i<21;i++) {
    const age=(t*0.9+i*0.291)%1
    const launch=t-age/0.9
    const power=0.28+0.72*Math.max(0,sin(2.2*launch))
    const x=251+sin(i*8.23)*(6+age*47)
    const y=464-age*(1-age)*power*(130+i%5*39)
    const r=(1-age)*1.7+0.45
    oval(c,x,y,r,r*1.55,i%3?'#ff9a37':'#fff18a')
  }
  // Eddies of hot ash at two depths. They thin out above the skyline.
  for (let i=0;i<47;i++) {
    const f=(t*(0.055+0.008*(i%6))+i*0.191)%1
    const x=(i*97+427-54*f+8*sin(i+t*1.6))%385-8
    const y=648-f*(366+i%7*33)
    const size=(1+i%3*0.48)*sin(PI*f)
    oval(c,x,y,size*0.7,size*1.6,i%4?'#ffdb80c4':'#fff9e7de',null,0,-0.5)
  }
  // The glowing highlights follow the bends in the lava river.
  for (let i=0;i<8;i++) {
    const f=(t*0.29+i/8)%1
    const y=574+73*f
    const x=156-46*sin(f*6.8-0.02)+130*f*f+7*cos(i*17)
    glow(c,x,y,5+7*f,'#fff6a894','#ff7d1e00')
  }
}

function aurora(c,t) {
  // A travelling curtain of light and its shorter reflection on the fjord.
  const green=c.createRadialGradient(0,0,0,0,0,1)
  green.addColorStop(0,'#75ffd970')
  green.addColorStop(1,'#71ffed00')
  const violet=c.createRadialGradient(0,0,0,0,0,1)
  violet.addColorStop(0,'#ceafff6a')
  violet.addColorStop(1,'#bd8fff00')
  for (let i=0;i<=40;i++) {
    const x=i*9
    const y=194-0.13*x+19*sin(t*1.25+i*0.22)+7*sin(t*1.83+i*0.61)
    c.save()
    c.translate(x,y-17)
    c.rotate(0.3)
    c.scale(24,52+16*sin(t+i*0.49))
    c.globalAlpha*=0.58+0.42*sin(i*0.31+t*1.65+(i%2)*PI)
    c.fillStyle=i%2?green:violet
    c.fillRect(-1,-1,2,2)
    c.restore()
    if (x>62 && x<300) {
      c.save()
      c.translate(x,581-(y-180)*0.32)
      c.scale(12,27+7*sin(t+i))
      c.globalAlpha*=0.32+0.22*sin(i*0.31+t*1.65+(i%2)*PI)
      c.fillStyle=i%2?green:violet
      c.fillRect(-1,-1,2,2)
      c.restore()
    }
  }
  for (let i=0;i<32;i++) {
    const x=72+(i*41)%234+4*sin(t+i)
    const y=552+(i*23)%52+1.3*sin(2*t+i)
    const k=0.55+0.45*cos(t*2.7+i*96)
    oval(c,x,y,1+8*k,k*0.8,i%3?'#91fff36b':'#f8e2ff70')
  }
  for (let i=0;i<8;i++) {
    const x=159+i*22
    const y=542-(x-159)*0.045
    glow(c,x,y,3+3*(1+sin(t*1.7+i*7)),'#fff7be96','#ffa95d00')
  }
}

function snow(c,w,h,t) {
  const gust = storm(t)
  const fall = 1+4*(current('ice',t)-1)
  // Integrate the 9s gust envelope so flakes never reverse when the wind drops.
  const phase=t%9
  const wind=4*Math.floor(t/9)+(phase<4?0:phase<5?(phase-4)**2/2:phase<8?phase-4.5:4-(9-phase)**2/2)
  c.strokeStyle = 'rgba(255,255,255,0.75)'
  c.beginPath()
  for (let i=0;i<72;i++) {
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
    c.globalAlpha=alpha*(far?(islands?0.58:0.78):1)
    for (const [start,size,col] of items) {
      const width=far && islands ? size*0.72 : size
      const first=(start-offset+width+cycle)%cycle-width
      const height=width*112/272
      const y=far && islands
        ? -h/k*0.35-height*0.5+5*sin(t+col*2)
        : -height*(far?0.86:0.76)
      for (let x=first;x<view;x+=cycle) {
        c.drawImage(sheet,col*272,row*112,272,112,x,y,width,height)
      }
    }
  }
  c.restore()
}

const effects={cloud:meadow,space:orbit,ocean:reef,lava:caldera,ice:aurora}
// Bias the crop toward the lighthouse, ringed planet, sun or moon on tall phones.
const focus={cloud:0.49,space:0.82,ocean:0.5,lava:0.31,ice:0.34}

function draw(c,w,h,level,t,image,renderer,distance=185*t) {
  const k=Math.max(w/340,h/640)
  const extra=360*k-w
  const travel=distance/k
  const x=-extra*focus[level]-Math.min(10,extra*0.16)*sin(travel/414)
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
