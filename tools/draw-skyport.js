'use strict'

// Paint a continuous sky and the hand-lettered marque at build time.
// The running game only composites two bitmaps, plus moving details.
const { createCanvas, Path2D } = require('@napi-rs/canvas')
const fs = require('node:fs')
const root = 'assets/ui/'
fs.mkdirSync(root, { recursive:true })
let c, canvas, seed = 14877
const random = () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const pi = Math.PI
function setup(w,h,d) {
  canvas = createCanvas(w*d,h*d)
  c = canvas.getContext('2d')
  c.scale(d,d)
  c.lineJoin = c.lineCap = 'round'
}
function ramp(y,h,...colors) {
  const g = c.createLinearGradient(0,y,0,y+h)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function shape(p,fill,line,lw=1) {
  const path = typeof p === 'string' ? new Path2D(p) : p
  if (fill) { c.fillStyle = fill; c.fill(path,'evenodd') }
  if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(path) }
}
function oval(x,y,w,h,color,tilt=0) {
  c.beginPath()
  c.ellipse(x,y,w,h,tilt,0,2*pi)
  c.fillStyle=color
  c.fill()
}
function rect(x,y,w,h,color) {
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}
function at(x,y,s,fn,ang=0) {
  c.save()
  c.translate(x,y)
  c.rotate(ang)
  c.scale(s,s)
  fn()
  c.restore()
}
function haze(x,y,r,color) {
  const g = c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,'rgba(255,255,246,0)')
  rect(x-r,y-r,r*2,r*2,g)
}
function bank(x,y,s,alpha=1) {
  at(x,y,s,()=>{
    c.globalAlpha=alpha
    const profile = 'M-91 9Q-88 -5 -72 -6Q-71 -25 -53 -22C-50 -48 -9 -59 2 -29Q19 -38 33 -22C44 -25 56 -18 55 -9Q79 -14 85 6Q38 21 -91 9Z'
    shape(profile,ramp(-40,58,'#fffef6','#f3fffd','#a7dffb'))
    shape('M-58 -15C-52 -36 -29 -58 -5 -35Q4 -19 17 -21Q36 -18 36 -5Q12 -17 1 -9Q-2 -27 -21 -25Q-32 -39 -58 -15Z','#ffffff92')
    shape('M-80 7Q-62 -13 -44 0Q-22 -16 -7 -2Q11 -8 23 2Q46 -3 62 7Q23 13 -80 7Z','#9ad0ff45')
    for (let i=0;i<9;i++) oval(-77+random()*139,7+random()*8,random()*23+6,0.8+random()*1.4,'#fffef4ad')
  })
}
function hills(y,dy,count,color,accent) {
  for(let i=-1;i<count+1;i++) {
    const x=i*400/count
    const h=dy*(0.32+random()*0.92)
    const w=60+random()*45
    c.beginPath()
    c.moveTo(x-w,y)
    c.bezierCurveTo(x-w*0.3,y-h*0.45,x-w*0.46,y-h,x,y-h)
    c.bezierCurveTo(x+w*0.23,y-h,x+w*0.32,y-h*0.35,x+w,y)
    c.fillStyle=color
    c.fill()
    oval(x-2,y-h+13,6,12,accent,0.3)
  }
}
function pine(x,y,s) {
  at(x,y,s,()=>{
    shape('M-3 0V-18H3V0Z','#27557b')
    shape('M0 -48Q-7 -42 -10 -27L-6 -28L-14 -16L-10 -16L-17 -6Q-1 0 17 -6L10 -16L14 -16L6 -28L10 -27Z','#16867e')
    shape('M0 -48L-10 -27L-6 -28L-14 -16L-10 -16L-17 -6L-1 -9L-4 -10L3 -20L-2 -18Z','#63c965')
    shape('M0 -48L-7 -34L-2 -35L1 -43Z','#d4ef6b')
  })
}
function shrub(x,y,r) {
  oval(x,y,r,r*0.84,'#1a8d7d')
  oval(x-r*0.11,y-0.24*r,r*0.89,0.66*r,'#77d753')
  oval(x-r*0.18,y-0.57*r,r*0.63,0.33*r,'#c7ed60')
  for (let i=0;i<4;i++) oval(x+(random()-0.5)*r*1.45,y-r*0.3+random()*r*0.5,r*0.07,r*0.13,'#349e65',random())
}
function island(x,y,s,building) {
  at(x,y,s,()=>{
    shape('M-103 4L-86 37L-71 44L-51 77L-32 72L-23 89L-3 85L5 114L19 105L23 83L48 65L56 39L75 39L83 19L97 12L99 -9L-83 -15Z',ramp(1,120,'#414987','#677cc4','#91bce0'))
    shape('M-75 3L-66 23L-48 41L-37 35L-16 66L-2 68L9 100L-2 40L-18 19L-15 3Z','#495b99')
    shape('M47 8L36 51L24 62L30 26Z M77 8L66 30L49 36L54 21Z','#b0c8ed')
    shape('M-5 3L5 42L16 50L13 19Z','#99a4d6')
    const water = ramp(0,180,'#fcffff','#60eff8','#8de3ffaa','#c4f7ff00')
    shape('M20 4Q35 20 22 188L53 183Q57 35 47 5Z',water)
    shape('M28 12Q38 35 31 140Q44 44 35 9Z M41 12L48 83L46 12Z','#e8ffffb3')
    for(let i=0;i<18;i++) oval(23+random()*30,34+random()*115,1+random()*0.9,3+random()*4,'#eeffff70')
    oval(0,1,101,23,'#246781')
    for (let i=0;i<12;i++) {
      const x=-90+i*16
      const h=12+random()*20
      oval(x,4,10,h,'#349772')
      oval(x+1,1,11,h*0.72,'#71c857')
    }
    oval(0,-5,103,19,'#bde959')
    oval(4,-10,94,12,'#e1f37e')
    for(let i=0;i<6;i++) pine(-89+i*25,-7,0.5+random()*0.72)
    for(let i=0;i<4;i++) pine(51+11*i,-6,0.45+random()*0.4)
    at(4,-12,1,building)
    for(let i=0;i<10;i++) shrub(i*19-92,random()*8-4,7+random()*8)
    for(let i=0;i<19;i++) {
      const x = random()*167-87, y=random()*8+1
      oval(x,y,2.5,2.3,i%2?'#fffaf3':'#ff9c60')
      oval(x,y,1,1,'#ffcd24')
    }
    for(let i=0;i<7;i++) {
      const x = random()*85-56
      oval(x,72+random()*54,random()*6+2,random()*9+3,'#768dc9',random())
    }
  })
}
function mill() {
  shape('M-25 6L-18 -62H18L25 6Z','#fff1c0','#585578',2)
  shape('M8 -61H17L24 5H9Z','#f1aa74')
  shape('M-26 -59L-4 -86L6 -85L28 -59L12 -56L-21 -56Z','#e94753','#6c4058',2)
  shape('M-22 -61L-4 -84L4 -84L-4 -61Z','#ff9e53')
  shape('M-6 3V-10A7 7 0 0 1 8 -10V3Z','#794666')
  oval(1,-33,6,7,'#4a72a4')
  at(0,-55,1,()=>{
    for(let i=0;i<4;i++) {
      c.rotate(pi/2)
      shape('M0 -1V-58',null,'#6b4e6d',3)
      shape('M-14 -55L0 -60V-15H-8Z','#fff7d4','#96696b',1.4)
      for(let j=0;j<4;j++) rect(-10,-51+j*9,10,1.5,'#e1b288')
    }
    oval(0,0,7,7,'#693a5c')
    oval(-1,-1,5,5,'#ffc244')
  },0.54)
}
function beacon() {
  shape('M-22 5L-11 -86L10 -86L22 5Z','#fffde5','#4f567a',2)
  shape('M-17 -32L-14 -53H14L17 -32Z M-21 0L-19 -14H19L21 0Z','#ff6558')
  shape('M2 -84L10 -84L21 4H6Z','#96477566')
  rect(-16,-88,32,7,'#435083')
  rect(-11,-102,22,15,'#ffdb5d')
  rect(-2,-102,3,16,'#73486c')
  shape('M-17 -102L0 -120L17 -102Z','#f75055','#874165',1.5)
  shape('M0 -120V-138L23 -133L0 -127','#ff5150','#c64757',1)
  for(let j=0;j<3;j++) oval(-2,-70+j*24,3,4,'#455e96')
  haze(-8,-98,22,'#fff59f')
}
function backdrop() {
  setup(400,800,2)
  rect(0,0,400,800,ramp(0,800,'#177bdb','#36b9f7','#7ee0fb','#dcfafa','#ffebbc','#90dcff'))
  const sun = [201,355]
  haze(...sun,213,'#feffeddd')
  at(...sun,1,()=>{
    for(let i=0;i<19;i++) {
      c.rotate(2*pi/19)
      shape('M-8 -61L-56 -463L48 -463L9 -61Z',ramp(-380,310,'#fffef300','#fffde524','#ffffe42d'))
    }
  })
  for(const [x,y,s] of [[0,154,0.7],[378,107,0.65],[40,250,0.46],[377,228,0.78],[277,295,0.27],[101,304,0.26],[15,357,0.48],[390,350,0.48]]) bank(x,y,s,0.82)
  for(let i=0;i<35;i++) {
    const x=random()*400, y=random()*320
    oval(x,y,random()*1.3+0.4,0.81,'#edfcff99')
  }
  for(let i=0;i<12;i++) bank(-30+i*44,441+random()*65,0.44+random(),0.67)
  hills(678,150,7,ramp(435,210,'#79cbef','#cef0fc'),'#ffffff37')
  hills(720,175,6,ramp(475,240,'#49b7db','#a8e9ec'),'#d2fff94f')
  for(let i=0;i<10;i++) bank(i*51,605+random()*65,0.68+random()*0.44)
  island(369,429,0.63,mill)
  island(26,495,0.85,beacon)
  for(let i=0;i<4;i++) bank(i*132,702+random()*22,1.42)
  bank(-27,627,1.6)
  bank(402,607,1.5)
  for(const [x,y,s] of [[0,753,2.1],[395,739,2.4],[176,779,2.3]]) bank(x,y,s)
  rect(0,737,400,63,ramp(737,63,'#d2efff00','#84d6fd'))
  fs.writeFileSync(root+'archipelago.jpg',canvas.toBuffer('image/jpeg',91))
}
backdrop()

const letters = {
  B:'M4 3Q50 -8 51 18Q52 28 43 32C58 37 58 67 32 68L3 67Z M22 16V27Q34 28 33 21Q33 15 22 16Z M22 41V53Q37 55 36 47Q36 40 22 41Z',
  I:'M4 2L26 0L24 67L3 68Z',
  R:'M3 3Q51 -8 52 21Q53 36 42 42L57 62L36 70L24 47L22 68H2Z M22 16V32Q35 33 34 23Q34 15 22 16Z',
  D:'M1 3Q52 -9 54 32Q55 72 2 67Z M22 18V50Q34 49 34 33Q34 18 22 18Z',
  Y:'M-1 5L20 -1L30 25L40 -1L60 3L40 44L41 67H18L19 43Z',
  H:'M2 2L22 0L21 25H36V1L56 2V67L35 68L36 43H21L22 66H1Z',
  O:'M31 -1C68 -2 70 69 30 69C-10 69 -10 0 31 -1Z M30 17C18 17 17 52 30 52C43 52 43 17 30 17Z',
  P:'M1 3Q54 -9 54 24Q54 52 23 49L24 66L2 68Z M22 16V33Q35 34 35 24Q35 15 22 16Z'
}
function logo() {
  setup(340,178,2)
  const top = [['B',36,30,-0.18],['I',92,20,-0.09],['R',124,14,-0.05],['D',183,12,0.06],['Y',247,17,0.15]]
  const low = [['H',88,90,-0.1],['O',145,81,-0.01],['P',209,81,0.12]]
  const blue = '#1c3663'
  // Single silhouette around both words, then individual raised letter faces.
  for (const [y,w,color] of [[8,22,'#1a53875e'],[4,19,'#fffef0'],[5,12,blue],[0,12,blue]]) {
    for (const [key,x,dy,a] of [...top,...low]) {
      at(x,dy+y,1,()=>shape(letters[key],color,color,w),a)
    }
  }
  for(const side of [-1,1]) {
    c.save()
    c.translate(170,0)
    c.scale(side,1)
    const feather = 'M81 111C110 108 133 91 150 88Q161 96 133 114Q155 116 121 129Q140 138 101 144L79 142Z'
    shape(feather,blue,'#fffef0',12)
    shape(feather,'#93d7ff',blue,6)
    shape('M89 114Q124 105 149 91Q148 104 113 116L133 117Q130 124 106 130L120 132Q105 139 88 137Z','#fffef9')
    c.restore()
  }
  for(const [key,x,y,a] of [...top,...low]) {
    const upper = 'BIRDY'.includes(key)
    at(x,y,1,()=>{
      const p = new Path2D(letters[key])
      at(0,5,1,()=>shape(p,upper?'#cb5623':'#b02261',blue,7))
      shape(p,blue,blue,6)
      const gradient = upper ? ramp(1,65,'#fffb9e','#ffdd36','#ffaf18') : ramp(1,68,'#ff9676','#ff574d','#fe3775')
      shape(p,gradient)
      c.save()
      c.clip(p,'evenodd')
      shape('M-10 -6H71L63 25Q17 11 -5 38Z',upper?'#fff9a05c':'#ffbea142')
      shape('M-4 66Q31 55 67 45L67 78H-4Z','#a4384221')
      c.restore()
      shape(p,undefined,upper?'#ffef80':'#ffae6b',1.5)
      if (key === 'O') oval(16,10,7,3,'#ffe3ce',-0.67)
      else {
        oval(11,7,5,2.2,'#ffffffdb',-0.12)
        oval(7,13,1.8,2.1,'#ffffffbc')
      }
    },a)
  }
  for(const [x,y,r] of [[17,45,11],[319,65,12],[69,17,6],[267,154,8]]) {
    at(x,y,r/10,()=>shape('M0 -12 Q1 -2 9 0Q2 1 0 12Q-1 2 -9 0Q-2 -1 0 -12Z','#ffdc40','#fffded',2.8))
  }
  fs.writeFileSync(root+'title.png',canvas.toBuffer('image/png'))
}
logo()
