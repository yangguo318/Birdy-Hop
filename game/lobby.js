'use strict'

const { ink,box,label,oval,gradient,circle,shell,symbol,timber,bolt,path,round } = require('./ui-kit')
const { sparkle } = require('./scenery')
const { trail } = require('./flight-art')
const progress = require('./progress')
const navigation = [
  ['club:daily','daily','每日'], ['club:badges','badges','成就'], ['shop','shop','商店'],
  ['club:routes','routes','航线'], ['club:rank','rank','好友榜']
]

function placement(r,l) {
  const s=l.scale, w=r.width, h=r.height
  const top=l.controlY+25*s
  const dock=h-Math.max(r.safeBottom || 0,9*s)-91*s
  return {s,w,h,top,dock,room:dock-top,mid:w/2}
}
function targets(r,name,x,y,w,h) {
  r.addTarget(name,{x:x-w/2,y:y-h/2,width:w,height:h})
}
function balloon(c,x,y,k) {
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  c.lineWidth=1.5
  c.strokeStyle='#935d5d'
  c.beginPath()
  c.moveTo(-9,19)
  c.lineTo(-5,32)
  c.lineTo(6,32)
  c.lineTo(9,19)
  c.stroke()
  box(c,-6,30,12,8,2,'#da7340','#985666',1)
  box(c,-7,29,14,3,1,'#ffcc60')
  oval(c,0,0,20,23,gradient(c,-23,46,'#ffb26b','#ff6752','#cb3853'))
  oval(c,0,0,13,23,'#fff6bb')
  oval(c,0,0,6,23,'#ff7151')
  box(c,-6,21,12,4,2,'#f19036')
  oval(c,-11,-12,5,2,'#ffffff9e',null,0,-0.85)
  c.restore()
}
function sky(c,r,ui,l) {
  const {s,w,h,mid,room,top}=placement(r,l)
  const t=r.menuTime
  if (r.sprites.archipelago) c.drawImage(r.sprites.archipelago,0,0,w,h)
  else {
    c.fillStyle=gradient(c,0,h,'#248de2','#76e0ff','#fff7d0')
    c.fillRect(0,0,w,h)
  }
  const logoW=Math.min(353*s,room*0.546,w-12*s)
  const logoH=logoW*178/340
  const logoY=top+room*0.018
  if (r.sprites.title) {
    c.drawImage(r.sprites.title,mid-logoW/2,logoY,logoW,logoH)
  } else {
    label(c,'BIRDY HOP',mid,logoY+logoH/2,47*s,'#ffdd45','center',logoW,ink,8*s)
  }
  balloon(c,w*0.116,top+room*0.355+6*Math.sin(t),s*0.75)
  balloon(c,w*0.887,top+room*0.317+4*Math.cos(1.6*t),s*0.44)
  const k=Math.min(2.82*s,room*0.0042)
  const x=mid+Math.sin(1.9*t)*4*s
  const y=top+room*0.517+Math.sin(3.2*t)*5*s
  c.save()
  c.translate(mid,y)
  c.scale(k,k)
  for (const [dx,dy,size,i] of [[-40,-11,4,1],[36,-17,3,2],[43,5,4,0],[-31,20,3,4],[26,22,2,5],[-18,-27,2,3]]) {
    const radius=size*(0.9+0.3*Math.sin(t*3+i))
    sparkle(c,dx,dy,radius+0.8,'white')
    sparkle(c,dx,dy,radius,'#ffcb33')
  }
  c.restore()
  const bird={x,y,rotation:-0.074+0.053*Math.sin(t*3.2)}
  trail(c,bird,t,ui.selectedSkin,k*0.76)
  r.drawBird(bird,t%0.93,0,'READY',k,ui.selectedSkin)
}
function header(r,engine,ui,l) {
  const {ctx:c}=r
  const {s,mid,room,top}=placement(r,l)
  c.save()
  sky(c,r,ui,l)
  const y=l.controlY
  const gear=r.getHeaderControlPositions(s).soundX
  circle(c,'gear',gear,y,18*s)
  targets(r,'settings',gear,y,45*s,44*s)
  const left=64*s
  box(c,left,y-14*s,102*s,28*s,14*s,'#143b70e0','#b3efff',1.7*s)
  symbol(c,'coin',left+6*s,y,19*s)
  label(c,Number(ui.totalCoins || engine.totalCoins || 0),left+58*s,y,17*s,'#fff','center',71*s)
  targets(r,'shop',left+45*s,y,109*s,40*s)
  const bestY=top+room*0.72
  const h=Math.min(34*s,room*0.066)
  c.save()
  c.translate(mid,bestY)
  c.scale(h/34,h/34)
  for (const d of [-1,1]) {
    c.save()
    c.scale(d,1)
    path(c,[55,-10,91,-6,82,5,90,17,54,14],gradient(c,-8,25,'#1888cd','#144691'),ink,2)
    path(c,[58,0,70,13,60,19],'#152250',ink,2)
    path(c,[68,-7,87,-5,85,-3,70,-4],'#91eaff')
    c.restore()
  }
  box(c,-71,-17,142,35,12,'#be6419',ink,2)
  box(c,-71,-19,142,35,12,gradient(c,-19,35,'#fff59e','#ffac26'),ink,2)
  box(c,-68,-16,136,29,10,gradient(c,-16,29,'#3077bc','#183c72'))
  symbol(c,'trophy',-51,-4,22)
  label(c,'最佳',-15,-1,14,'#ffea95')
  label(c,engine.bestScore || 0,31,-1,18,'white','center',54)
  c.restore()
  c.restore()
}
function dockBar(r,l,ui) {
  const {ctx:c}=r
  const {s,w,h,dock}=placement(r,l)
  const width=Math.min(w,430*s)
  const pending=badges=>ui.progress && progress.rows(ui.progress,ui.bestScore || 0,
    (ui.ownedSkins || ['classic']).length,badges).some(item=>!item.done && item.value>=item.goal)
  c.save()
  const base=dock+13*s
  timber(c,-3,base,w+6,h-base+32,19*s)
  box(c,-2,base+7*s,w+4,35*s,12*s,gradient(c,base,43*s,'#e79643','#a54c26'),'#783621',1.6*s)
  path(c,[0,base+44*s,w,base+44*s],null,'#ffc16f99',2*s)
  for(const d of [-1.5,-0.5,0.5,1.5]) {
    const x=w/2+width*d/5
    bolt(c,x,base+16*s,3*s)
    path(c,[x-1,base+51*s,x-1,base+70*s],null,'#f8b4614f',2*s)
    path(c,[x,base+50*s,x,base+69*s],null,'#6132289c',2*s)
  }
  for (const [i,[action,key,title]] of navigation.entries()) {
    const x=w/2+width*(i-2)/5
    const focus=i===2
    const y=base+(focus ? 10 : 22)*s
    if (focus) {
      oval(c,x,y+3*s,34*s,34*s,'#582634',ink,1.8*s)
      shell(c,x-32*s,y-32*s,64*s,64*s,'gold',32*s,4*s)
      for (const side of [-1,1]) sparkle(c,x+side*26*s,y-side*16*s,5*s,'#fffbe0')
    } else oval(c,x,y+20*s,20*s,4.5*s,'#54143861')
    symbol(c,key,x,y,(focus ? 27 : 25)*s)
    if ((i===0 && pending(false)) || (i===1 && pending(true))) {
      oval(c,x+19*s,y-15*s,7*s,7*s,'#ff404b','#fff',1.8*s)
    }
    label(c,title,x,base+61*s,15*s,'#fff','center',width*0.187,'#572637',3*s)
    const upper=base+(focus ? -22 : -4)*s
    const bottom=base+76*s
    targets(r,action,x,(upper+bottom)/2,width/5-2,bottom-upper)
  }
  c.restore()
}
function start(r,l,ui) {
  const {ctx:c}=r
  const {s,w,top,mid,room,dock}=placement(r,l)
  const y=top+room*0.862
  const k=Math.min(s,room/487)
  c.save()
  c.translate(mid,y)
  c.scale(k,k)
  oval(c,0,41,112,8,'#175e883b')
  box(c,-128,-38,256,82,39,'#f8ffdf',ink,3)
  shell(c,-124,-35,248,68,'mint',34,7)
  const gleam=(r.menuTime % 4.8)-1.4
  if (gleam>0 && gleam<1) {
    c.save()
    round(c,-121,-32,242,62,31)
    c.clip()
    const u=gleam*355-155
    path(c,[u,-35,u+24,-35,u-23,35,u-48,35],'#fffdc744')
    path(c,[u+29,-35,u+36,-35,u-11,35,u-18,35],'#ffffff42')
    c.restore()
  }
  symbol(c,'play',-79,0,24)
  label(c,'开始飞行',19,2,30,'#147942','center',157,'#147942',6)
  label(c,'开始飞行',19,0,30,'#fff','center',157,'#15713f',5)
  sparkle(c,102,-26,7+3*Math.cos(4*r.menuTime),'#fff')
  c.restore()
  targets(r,'start',mid,(top+dock-24*s)/2,w,dock-24*s-top)
  dockBar(r,l,ui)
}
function loading(r,l,t,ready,duration) {
  const {ctx:c}=r
  const {s,top,mid,room}=placement(r,l)
  c.save()
  r.menuTime=t
  sky(c,r,{},l)
  const y=top+room*0.815
  const progress=Math.min(ready ? 1 : 0.91,t/duration)
  box(c,mid-116*s,y,232*s,21*s,11*s,ink,'#fff',2*s)
  if (progress>0.03) box(c,mid-113*s,y+3*s,226*s*progress,15*s,8*s,gradient(c,y,18*s,'#fffa8f','#ffb219'))
  label(c,'准备起飞  '+Math.floor(progress*100)+'%',mid,y+45*s,17*s,'white','center',215*s,ink,3.5*s)
  c.restore()
}
module.exports={ header,start,loading }
