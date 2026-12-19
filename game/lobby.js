'use strict'

const { ink,box,label,oval,gradient,circle,shell,symbol,star } = require('./ui-kit')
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
  const bird={x,y,rotation:-0.07+0.045*Math.sin(t*3.2)}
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
  box(c,mid-73*s,bestY-h/2,146*s,h,h/2,'#214478e8','#fff5c6',2*s)
  symbol(c,'trophy',mid-55*s,bestY-2*s,h*0.62)
  label(c,'最佳',mid-18*s,bestY,14*s,'#ffea95')
  label(c,engine.bestScore || 0,mid+31*s,bestY,18*s,'white','center',60*s)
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
  box(c,-3,base,w+6,h-base+32,25*s,gradient(c,base,96*s,'#299ee9','#1c70d0','#2253ad'),ink,2.5*s)
  box(c,0,base+3*s,w,h-base+32,23*s,null,'#88e5ff',3*s)
  for (const [i,[action,key,title]] of navigation.entries()) {
    const x=w/2+width*(i-2)/5
    const focus=i===2
    const y=base+(focus ? 10 : 22)*s
    if (focus) shell(c,x-31*s,y-31*s,62*s,62*s,'gold',25*s,4*s)
    else oval(c,x,y+20*s,18*s,3.5*s,'#16478961')
    symbol(c,key,x,y,(focus ? 27 : 24)*s)
    if ((i===0 && pending(false)) || (i===1 && pending(true))) {
      oval(c,x+19*s,y-15*s,7*s,7*s,'#ff404b','#fff',1.8*s)
    }
    label(c,title,x,base+61*s,15*s,'#fff','center',width*0.187,'#164581',3*s)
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
  shell(c,-123,-34,246,68,'mint',33,7)
  symbol(c,'play',-78,0,23)
  label(c,'开始飞行',19,0,30,'#fff','center',157,'#15713f',5)
  sparkle(c,100,-23,6+3*Math.cos(4*r.menuTime),'#fff')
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
