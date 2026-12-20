'use strict'

const { glow, sparkle, balloon } = require('./scenery')
const { oval, path } = require('./ui-kit')
const { storm, current } = require('./worlds')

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

function clouds(c,t,sheet) {
  if (!sheet) return
  const alpha=c.globalAlpha
  for (const [offset,y,w,speed,row,opacity] of cloudBanks) {
    const x=360-((offset+t*speed)%(360+w))
    c.globalAlpha=alpha*opacity
    c.drawImage(sheet,0,72*row,216,72,x,y-w/6+3*sin(t*0.6+offset),w,w/3)
  }
  c.globalAlpha=alpha
}

function meadow(c,t,stars,sheet) {
  // Distant balloons cross the frame more slowly than the low mist.
  c.save()
  c.globalAlpha*=0.69
  balloon(c,385-(t*6+104)%410,144+11*sin(0.48*t),0.56)
  balloon(c,380-(t*4+354)%400,193+8*sin(0.65*t+2),0.34)
  c.restore()
  c.save()
  c.translate(287.5,493.6)
  c.scale(0.87,1)
  c.rotate(0.72+0.88*t)
  for (let i=0;i<4;i++) {
    c.rotate(PI/2)
    path(c,[0,0,0,-43],null,'#a45527',1.9)
    path(c,[0,-12,7,-16,10,-41,0,-41],'#fff4ca','#c17941',0.95)
    for (let j=0;j<3;j++) path(c,[0,-21-j*7,8+j,-21-j*7],null,'#e7b476',0.8)
  }
  oval(c,0,0,4.6,4.6,'#d4863d','#8d4629',1.2)
  oval(c,-0.5,0,1.8,1.8,'#ffecaa')
  c.restore()
  for (const [x,y,w,h] of falls) {
    for (let i=0;i<9;i++) {
      const f=(t*(1.12+i%3*0.1)+i*0.277)%1
      c.fillStyle=i%2?'#ffffff87':'#b5f6ffb0'
      c.fillRect(x+sin(i*13)*w*0.45,y+h*0.81*f*f,0.85,2+6*f)
    }
    glow(c,x,y+h*0.83,8+2*sin(t*4+x),'#dbffff96','#b6eaff00')
  }
  const light=Math.max(0,cos(1.85*t))
  glow(c,38,506,5+15*light,'#fff9a6c0','#ffba4200')
  sparkle(c,38,506,2+4*light,'#fffdea')
  clouds(c,t,sheet)
}

function orbit(c,t,stars) {
  for (let i=0;i<stars.length;i++) {
    const star=stars[i]
    const x=366-((star.x*372+t*(3+i%4*4))%372)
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
  // Short, tapering light trails in the distance, above the main route.
  for (let i=0;i<2;i++) {
    const f=(t*0.27+0.13+i*0.55)%1
    if (f>0.27) continue
    const x=384-f*1670, y=55+i*34+f*568
    const tail=c.createLinearGradient(x,y,x+77,y-26)
    tail.addColorStop(0,'#fbffff')
    tail.addColorStop(1,'#88dcff00')
    path(c,[x,y,x+78,y-27,x+78,y-24],tail)
    sparkle(c,x,y,3,'#f5ffff')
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

function reef(c,t) {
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
  shoal(c,t,372-(t*19+137)%510,179+8*sin(t*0.78),0.95)
  shoal(c,t,375-(t*12+292)%470,390+13*cos(t*0.56),0.62)
  for (let i=0;i<27;i++) {
    const x=(i*97)%361+6*sin(t*1.7+i*2)
    const y=650-((i*79+t*(21+i%8*4))%663)
    const r=1.5+i%5
    oval(c,x,y,r,r,'#dcffff14','#d5ffff67',0.8)
    oval(c,x-r*0.3,y-r*0.46,r*0.32,r*0.16,'#ffffffb8',null,0,-0.5)
  }
}

function caldera(c,t) {
  const burst=Math.max(0,sin(2.2*t))**3
  glow(c,251,464,30+burst*39,'#ffed79c9','#ff571000')
  // Short ballistic arcs originate at the painted crater lip.
  for (let i=0;i<21;i++) {
    const age=(t*0.9+i*0.291)%1
    const launch=t-age/0.9
    const power=0.28+0.72*Math.max(0,sin(2.2*launch))
    const x=251+sin(i*8.23)*(6+age*28)
    const y=464-age*(1-age)*power*(100+i%5*26)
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
    const y=194-0.13*x+12*sin(t*0.85+i*0.22)+5*sin(t*1.63+i*0.61)
    c.save()
    c.translate(x,y-17)
    c.rotate(0.3)
    c.scale(17,36+12*sin(t+i*0.49))
    c.globalAlpha*=0.53+0.45*sin(i*0.31+t+(i%2)*PI)
    c.fillStyle=i%2?green:violet
    c.fillRect(-1,-1,2,2)
    c.restore()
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

const effects={cloud:meadow,space:orbit,ocean:reef,lava:caldera,ice:aurora}
// Bias the crop toward the lighthouse, ringed planet, sun or moon on tall phones.
const focus={cloud:0.49,space:0.82,ocean:0.5,lava:0.31,ice:0.34}

function draw(c,w,h,level,t,image,stars,sheet) {
  const k=Math.max(w/360,h/640)
  const extra=360*k-w
  const x=-extra*focus[level]+Math.min(2,extra*0.1)*sin(t*0.21)
  c.save()
  c.translate(x,(h-640*k)*0.67)
  c.scale(k,k)
  c.drawImage(image,0,0,360,640)
  effects[level](c,t,stars,sheet)
  c.restore()
  if (level==='ice') snow(c,w,h,t)
}

module.exports={draw,snow}
