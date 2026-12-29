'use strict'

const { oval,path,gradient,star,fill } = require('./ui-kit')

const ink='#261635'
// A 2x sprite centered on the collision circle, including space for extended wings.
const MONSTER_FRAME={width:200,height:136}
const poses={
  cloud:{row:0,speed:20,badgeX:-45,badgeY:-29},
  space:{row:1,speed:11,badgeX:-37,badgeY:-25},
  ocean:{row:2,speed:17,badgeX:-29,badgeY:-25},
  lava:{row:3,speed:15,badgeX:-30,badgeY:-21},
  ice:{row:4,speed:10,badgeX:-32,badgeY:-27}
}
const palettes={
  cloud:['#f5acff','#ac50eb','#5925a3'],
  space:['#bbff97','#35dbac','#106684'],
  ocean:['#fff8a0','#ffb335','#ed5341'],
  lava:['#ffae47','#ff4940','#992347'],
  ice:['#e7ffff','#63d9ff','#3c64d2']
}

function appendages(c,level,beat,colors) {
  for (const d of [-1,1]) {
    c.save()
    c.scale(d,1)
    if (level==='cloud') {
      c.save()
      c.translate(12,-1)
      c.rotate(beat*0.38)
      c.beginPath()
      c.moveTo(0,-6)
      c.quadraticCurveTo(7,-16,21,-14)
      c.quadraticCurveTo(16,-9,19,0)
      c.quadraticCurveTo(12,-2,9,6)
      c.quadraticCurveTo(5,2,2,8)
      c.closePath()
      fill(c,'#6f32a4',ink,2)
      path(c,[1,-5,15,-11,8,-4,7,2],'#ff83db')
      c.restore()
      path(c,[6,-13,15,-23,16,-7],colors[1],ink,2)
      path(c,[10,-13,14,-18,14,-11],'#ffbbd9')
    } else if (level==='space') {
      path(c,[9,-12,15,-21],null,ink,3)
      oval(c,15,-21,3.8,3.8,'#ff7189',ink,1.7)
      oval(c,17,4,8,5,'#8b5dff',ink,2,beat*0.33)
    } else if (level==='ocean') {
      for (const angle of [-1.2,-0.61,0.63,1.21]) {
        c.save()
        c.rotate(angle)
        path(c,[13,-5,24,0,13,5],'#ffe870',ink,2)
        c.restore()
      }
      oval(c,18,0,7,5,'#ff693c',ink,2,beat*0.55)
    } else if (level==='lava') {
      path(c,[5,-13,7,-25,13,-17,17,-25,19,-8],'#702043',ink,2)
      path(c,[9,-14,10,-20,16,-12],'#ffdc5c')
      path(c,[15,6,24,0,21,9,14,11],'#c53638',ink,2)
    } else {
      path(c,[7,-14,13,-25,21,-21,18,-16,15,-18,15,-7],'#a6a2ff',ink,2)
      path(c,[9,-13,13,-22,17,-21,13,-18],'#fff')
      path(c,[11,-5,24,-9,20,0,25,2,14,9],'#caefff',ink,2)
    }
    c.restore()
  }
}

function eye(c,x,y,r) {
  oval(c,x,y,r,r*1.05,'#fff8c5',ink,1.7)
  oval(c,x-r*0.22,y+0.3,r*0.54,r*0.76,'#ff4e40')
  oval(c,x-r*0.27,y+0.2,r*0.37,r*0.61,ink)
  oval(c,x-r*0.1,y-r*0.23,r*0.18,r*0.18,'white')
}

// A failed or pending image load must never turn an enemy invisible.
function drawFallback(c,m,beat) {
  const colors=palettes[m.level]
  appendages(c,m.level,beat,colors)
  oval(c,0,0,m.radius,m.radius,gradient(c,-17,35,...colors),ink,2.5)
  oval(c,-4,-13,5,1.5,'#ffffff9f',null,0,-0.22)
  if (m.level==='space') {
    eye(c,-1,-3,9)
    path(c,[-12,8,-4,10,6,8,2,13,-6,13],ink)
  } else {
    if (m.level==='ice') path(c,[-15,1,-12,7,-15,7,-7,14,0,16,7,14,15,7,11,7,15,1],'white')
    for (const side of [-1,1]) {
      const x=side*6
      eye(c,x,-1.8,5.6)
      path(c,[side*12,-9,side*1,-5],null,ink,3.6)
    }
    path(c,[-9,6,0,8,9,6,5,12,-4,12],ink,ink,1.6)
    path(c,[-7,7,-3,8,-5,12, -7,7],'white')
    path(c,[7,7,3,8,5,12],'white')
  }
}

function drawMonster(c,m,t,atlas) {
  c.save()
  c.translate(m.x,m.y)
  c.lineCap=c.lineJoin='round'
  if (m.spent) {
    for(let i=0;i<3;i++) {
      const a=t*5+i*2.094
      star(c,Math.cos(a)*15,Math.sin(a)*8,5,'#fff484','#a85a23',1.3)
    }
    c.restore()
    return
  }
  const beat=Math.sin(13*t+m.phase)
  const pose=poses[m.level]
  c.save()
  // Lean into the flight path. The warning arrow stays vertical.
  c.rotate(m.bank || 0)
  if (atlas) {
    const frame=Math.sin(pose.speed*t+m.phase)>=0 ? 0 : 1
    c.rotate(0.045*beat)
    const {width:w,height:h}=MONSTER_FRAME
    c.drawImage(atlas,frame*w,pose.row*h,w,h,-w/4,-h/4,w/2,h/2)
  } else {
    c.rotate(0.07*beat)
    drawFallback(c,m,beat)
  }
  c.restore()
  if (m.warning) {
    // Mark the escape height even while the sprite winds up far from it.
    // Leave the tip just short of the coin trail.
    const distance=m.dodgeY==null ? 43 : (m.y-m.dodgeY)*m.side
    c.save()
    c.scale(1,-m.side)
    c.translate(0,distance-(m.coinRoute?21:0)+2*beat)
    path(c,[-10,-5,0,0,10,-5,10,1,0,7,-10,1],'#ffe553',ink,1.9)
    path(c,[-8,-3,0,1,8,-3],null,'#fffcd4',1.4)
    c.restore()
    // Keep the warning on the leading side, clear of both poses.
    if (atlas) c.translate(pose.badgeX,pose.badgeY)
    else c.translate(-21,-19)
    oval(c,0,0,9,9,'#ff3f37','white',1.8)
    path(c,[0,-5,0,0],null,'white',2.8)
    oval(c,0,4,1.35,1.35,'white')
  }
  c.restore()
}

module.exports={ drawMonster, MONSTER_FRAME }
