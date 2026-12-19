'use strict'

// Shared paint, typography and symbols in logical canvas units.
const ink = '#19345d', muted = '#506888'
const tau = Math.PI*2
const paint = {
  mint:['#b4f65c','#56d536','#0c9d50','#126141'],
  blue:['#62dfff','#1aa5f2','#1671cc','#18529b'],
  lilac:['#c997ff','#9d66f3','#643acd','#533196'],
  coral:['#ff9881','#ff535f','#d72e52','#a22c4c'],
  gold:['#fff376','#ffb829','#ec8113','#9d4b18'],
  white:['#ffffff','#ecf6ff','#b9d7ed','#396494'],
  gray:['#edf3fa','#cfdfed','#acbdd5','#7793b1']
}
function gradient(c,y,h,...colors) {
  if (!c.createLinearGradient) return colors[0]
  const g = c.createLinearGradient(0,y,0,y+h)
  if (!g || !g.addColorStop) return colors[0]
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function fill(c,color,border,lw=2) {
  if (color) { c.fillStyle=color; c.fill() }
  if (border) { c.lineWidth=lw; c.strokeStyle=border; c.stroke() }
}
function path(c,pts,color,border,lw=2) {
  c.beginPath()
  c.moveTo(pts[0],pts[1])
  for (let i=2;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1])
  if (color) c.closePath()
  fill(c,color,border,lw)
}
function round(c,x,y,w,h,r) {
  const k = Math.min(w/2,h/2,r)
  c.beginPath()
  c.moveTo(x+k,y)
  c.arcTo(x+w,y,x+w,y+h,k)
  c.arcTo(x+w,y+h,x,y+h,k)
  c.arcTo(x,y+h,x,y,k)
  c.arcTo(x,y,x+w,y,k)
  c.closePath()
}
function box(c,x,y,w,h,r,color,border,lw) {
  round(c,x,y,w,h,r)
  fill(c,color,border,lw)
}
function oval(c,x,y,w,h,color,border,lw,tilt=0) {
  c.beginPath()
  c.ellipse(x,y,w,h,tilt,0,tau)
  fill(c,color,border,lw)
}
function label(c,value,x,y,size,color=ink,align='center',width=320,stroke,weight=3) {
  c.fillStyle=color
  c.textBaseline='middle'
  c.textAlign=align
  const bold = size<=16 && /[\u3400-\u9fff]/.test(String(value)) ? 'bold ' : '900 '
  c.font=bold+size+'px "Arial Black","Microsoft YaHei","PingFang SC",sans-serif'
  if (stroke) {
    c.lineJoin='round'
    c.strokeStyle=stroke
    c.lineWidth=weight
    c.strokeText(String(value),x,y,width)
  }
  c.fillText(String(value),x,y,width)
}
function star(c,x,y,r,color,border,lw=1.8) {
  const pts=[]
  for (let i=0;i<10;i++) {
    const angle=i*Math.PI/5-Math.PI/2
    const size=i%2 ? 0.52*r : r
    pts.push(x+size*Math.cos(angle),y+size*Math.sin(angle))
  }
  path(c,pts,color,border,lw)
}
function shell(c,x,y,w,h,tone='blue',r=15,depth=4) {
  const [light,base,lower,dark] = paint[tone]
  const lw = h>45 ? 2.6 : 1.8
  box(c,x,y+depth+2,w,h,r,'rgba(24,49,96,0.18)')
  box(c,x,y+depth,w,h,r,lower,ink,lw)
  box(c,x,y,w,h,r,gradient(c,y,h,light,base,base),dark,lw)
  box(c,x+2,y+2,w-4,h-4,r-2,null,'rgba(255,255,250,0.54)',1.6)
  if (h>40) {
    oval(c,x+r*0.68,y+6,Math.max(4,w*0.055),1.8,'#ffffffbb',null,0,-0.12)
  }
}
function action(c,text,x,y,w,h,tone='blue',size=15,badge) {
  shell(c,x,y,w,h,tone,Math.min(h/2,16),h>=42?4:3)
  const dark = ['white','gold','gray'].includes(tone)
  const k = badge ? h*0.49 : 0
  if (badge) symbol(c,badge,x+Math.max(k*0.95,(w-Math.min(w-k-12,text.length*size))/2-k*0.58),y+h/2,k*0.57)
  label(c,text,x+w/2+k*0.62,y+h/2+0.6,size,dark ? ink : '#fff', 'center',w-k-10,
    dark ? null : paint[tone][3], size>=18 ? 3.5 : 2.2)
}
function symbol(c,name,x,y,r) {
  c.save()
  c.translate(x,y)
  c.scale(r/24,r/24)
  c.lineJoin=c.lineCap='round'
  const line=(a,color=ink,lw=3)=>path(c,a,null,color,lw)
  const poly=(a,color,stroke=ink,lw=2.2)=>path(c,a,color,stroke,lw)
  const dot=(x,y,r,color,stroke,lw)=>oval(c,x,y,r,r,color,stroke,lw)
  const gold=gradient(c,-19,38,'#fff88d','#ffcc31','#ff851d')
  if (name==='coin') {
    dot(0,1,21,'#ea7914',ink,2.8)
    dot(0,-1,20,gold,ink,2)
    dot(0,-1,15,'#ffaf16','#fff586',2)
    star(c,0,0,12,'#fff48a','#d67912',1.8)
    oval(c,-10,-14,5,2,'white',null,0,-0.57)
  } else if (name==='daily') {
    c.rotate(-0.1)
    for (const sign of [-1,1]) {
      oval(c,sign*7,-14,9,6,'#ff525c',ink,2,sign*-0.55)
      oval(c,sign*8,-14,4,2,'#b82265',null,0,sign*-0.55)
    }
    box(c,-17,-4,34,25,5,gold,ink,2.5)
    box(c,-20,-10,40,11,3,'#ffe477',ink,2.5)
    box(c,-5,-10,10,31,2,'#ff5261',ink,1.7)
    dot(0,-10,5,'#ff6b67',ink,2)
    line([-16,-6,-11,-6],'#fff',2.5)
    star(c,11,10,5,'#fff5bb')
  } else if (name==='badges' || name==='trophy') {
    for (const s of [-1,1]) {
      oval(c,s*13,-6,8,10,'#ffb217',ink,2.3)
      oval(c,s*13,-6,4,6,'#fff3b3','#c97624',1)
    }
    box(c,-5,6,10,12,3,'#ffaf1e',ink,2)
    box(c,-12,14,24,6,3,'#e28836',ink,2.3)
    c.beginPath()
    c.moveTo(-15,-16)
    c.quadraticCurveTo(-15,8,0,10)
    c.quadraticCurveTo(15,8,15,-16)
    c.closePath()
    fill(c,gold,ink,2.3)
    box(c,-17,-20,34,6,3,'#ffef71',ink,2)
    star(c,0,-4,8,'#ff753c','#a75035')
    line([-10,-10,-9,-5],'#fffadd',2.4)
  } else if (name==='shop') {
    oval(c,0,-10,10,11,null,ink,6)
    oval(c,0,-10,10,11,null,'#ffeead',2)
    poly([-17,-10,17,-10,21,17,17,21,-17,21,-21,17],gradient(c,-10,31,'#ff9d80','#ff456f','#d12568'))
    box(c,-18,-10,36,5,2,'#ffca84',ink,2)
    for (const s of [-1,1]) dot(10*s,-6,2.3,ink)
    star(c,0,6,10,'#ffec65','#952c5a')
    oval(c,-15,0,1.5,3,'white')
  } else if (name==='routes') {
    c.rotate(0.09)
    poly([-21,-11,-7,-17,7,-12,19,-16,22,13,8,20,-7,15,-21,20],'#ffe595')
    poly([-7,-15,7,-10,8,18,-7,13],'#dee99d',null)
    line([-7,-15,-7,13,7,18,7,-10],'#d6a153',1.4)
    line([-18,11,-12,7,-7,9,-1,2,5,4,10,-5],'#35a781',3.2)
    dot(-15,-3,3.5,'#77ce39',ink,1.5)
    c.beginPath()
    c.moveTo(10,5)
    c.bezierCurveTo(5,-1,-1,-7,-1,-13)
    c.bezierCurveTo(-1,-27,21,-27,21,-13)
    c.quadraticCurveTo(21,-7,10,5)
    fill(c,'#ff4b5e',ink,2.2)
    dot(10,-13,4.5,'#fff3d5')
  } else if (name==='rank') {
    box(c,-21,-1,15,18,3,'#51c6ff',ink,2.2)
    box(c,6,4,15,13,3,'#ff8372',ink,2.2)
    box(c,-8,-7,16,25,3,gold,ink,2.2)
    star(c,0,-13,12,'#ffde39',ink,2.2)
    line([-2,4,1,2,1,10],'#944b1b',2.5)
  } else if (name==='gear') {
    for(let i=0;i<8;i++) {
      c.rotate(tau/8)
      box(c,-4,-22,8,12,2,'#f2faff')
    }
    dot(0,0,17,'#f2faff')
    dot(0,0,7,'#2976ac')
  } else if (name==='play') {
    poly([-12,-18,18,0,-12,18],'#fffdf4','#147047',4)
  } else if (name==='pause') {
    box(c,-15,-16,10,32,3,'white')
    box(c,5,-16,10,32,3,'white')
  } else if (name==='home') {
    poly([-14,-3,0,-15,14,-3,14,15,4,15,4,4,-4,4,-4,15,-14,15],'#fff',ink,3)
    line([-20,1,0,-17,20,1],ink,4)
  } else if (name==='replay') {
    c.beginPath()
    c.arc(0,0,15,-1.45,3.53)
    fill(c,null,'white',5)
    poly([-18,-18,-18,-2,-4,-7],'white',null)
  } else if (name==='share') {
    line([11,-12,-12,0,11,12],'white',4)
    for(const [p,q] of [[11,-12],[-12,0],[11,12]]) dot(p,q,6,'white')
  } else if (name==='music') {
    dot(-11,12,7,'white')
    dot(11,8,7,'white')
    line([-6,12,-6,-12,16,-17,16,8],'white',5)
    line([-6,-5,16,-10],'white',3)
  } else if (name==='sound' || name==='muted') {
    poly([-19,-7,-11,-7,0,-16,0,16,-11,7,-19,7],'white',null)
    if (name==='muted') {
      line([7,-7,19,7],'#fff',4)
      line([7,7,19,-7],'#fff',4)
    } else for(const size of [10,18]) {
      c.beginPath()
      c.arc(-1,0,size,-0.8,0.8)
      fill(c,null,'white',3.5)
    }
  } else if (name==='vibration') {
    box(c,-9,-16,18,32,3,null,'white',3)
    for (const s of [-1,1]) line([s*15,-8,s*18,0,s*15,8],'white',3.5)
  } else if (name==='heart') {
    c.beginPath()
    c.moveTo(0,20)
    c.bezierCurveTo(-40,-3,-13,-30,0,-13)
    c.bezierCurveTo(13,-30,40,-3,0,20)
    fill(c,gradient(c,0,18,'#ff637b','#e81a55'),ink,3.5)
    oval(c,-10,-8,5,3,'#ffddcf',null,0,-0.6)
  } else if (name==='close') {
    line([-10,-10,10,10],'#fff',6)
    line([10,-10,-10,10],'#fff',6)
  } else if (name==='check') line([-15,-1,-5,10,16,-11],'white',6)
  else if (name==='next' || name==='prev') {
    const d=name==='prev' ? -1 : 1
    line([-6*d,-12,7*d,0,-6*d,12],'white',6)
  }
  c.restore()
}
function circle(c,name,x,y,r,tone='blue') {
  shell(c,x-r,y-r,2*r,2*r,tone,r,Math.max(2,r*0.14))
  symbol(c,name,x,y,0.78*r)
}
module.exports = { ink,muted,paint,box,oval,label,star,gradient,round,path,fill,shell,action,symbol,circle }
