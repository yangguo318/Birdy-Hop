'use strict'

const { box, label, oval, fill, path, symbol, star, ink } = require('./ui-kit')
const { names } = require('./monsters')
const { sparkle } = require('./scenery')
const { SKIN_DEFINITIONS } = require('./skins')
const { HIT_DURATION } = require('./config')

// Eye coordinates are in the same 120-unit design space as tools/draw-flock.js.
const markings = {
  classic:[80,49,10,'#ffe474'], sunset:[78,51,11,'#ff8364'], sky:[81,50,8,'#a8eeff'],
  mint:[71,41,8.6,'#6dffc8'], strawberry:[75,32,8,'#ff93c7'], sailor:[72,48,9,'#6aecff'],
  starlight:[84,39,8,'#d1a4ff'], pumpkin:[74,44,10,'#ffac42'], snow:[69,43,9,'#dcfeff'],
  royal:[77,45,10,'#ffda67'], pirate:[79,34,7,'#ff8268'], bolt:[68,46,9,'#61f7ef'],
  bubble:[62,40,10,'#d3caff'], cloud:[81,33,6.6,'#faffff'], night:[48,52,12,'#d692ff'],
  watermelon:[55,42,8.7,'#99f180'], bee:[64,46,9,'#ffcd60'], acorn:[71,39,9,'#ffa572']
}
const itemNames = {
  goldenEgg:'补充一条生命', magnet:'磁铁吸附', 'shield-bubble':'护盾就绪', 'shield-bubble-block':'护盾抵挡',
  'light-feather':'轻羽减重', hourglass:'时间减速', 'ghost-mask':'幽灵穿透', 'shrink-moon':'体型缩小',
  updraft:'上升气流', lightning:'击退怪物 · 陷阱停用', 'spring-shoe':'强力拍翅', 'double-star':'双倍金币',
  portal:'安全传送', 'rainbow-ring':'过关加币', 'lucky-chest':'幸运宝箱', 'victory-crown':'得分 +3  金币 +6'
}
const grades = [
  { title:'普通', stars:1, color:'#236e70', paper:'#cef1e4' },
  { title:'稀有', stars:2, color:'#2661a6', paper:'#d4eeff' },
  { title:'史诗', stars:3, color:'#78419a', paper:'#ebd8ff' },
  { title:'传说', stars:4, color:'#93430c', paper:'#ffe29e' }
]

function grade(id) {
  const i = SKIN_DEFINITIONS.findIndex(s => s.id === id)
  return grades[i < 4 ? 0 : i < 9 ? 1 : i < 14 ? 2 : 3]
}

function blinking(t) {
  return t >= 0.3 && t % 3.24 <= 0.115
}

function expression(ctx, id, t, state) {
  const hurt = state === 'GAME_OVER' || state === 'HURT'
  if (!hurt && !blinking(t)) return
  const [x,y,r] = markings[id] || markings.classic
  ctx.save()
  ctx.scale(76/120, 76/120)
  ctx.translate(x-60, y-60)
  for (let i = 0; i < (id === 'night' ? 2 : 1); i++) {
    ctx.fillStyle = '#fff4d5'
    ctx.beginPath()
    ctx.ellipse(0,0,r-0.6,r*1.08-0.5,0,0,Math.PI*2)
    ctx.fill()
    ctx.lineWidth = 2.7
    ctx.strokeStyle = '#211c34'
    ctx.lineCap = 'round'
    ctx.beginPath()
    if (hurt) {
      for (const sign of [-1,1]) {
        ctx.moveTo(-r*0.45,sign*r*0.45)
        ctx.quadraticCurveTo(0,0,r*0.45,-sign*r*0.45)
      }
    } else {
      ctx.moveTo(-r*0.7,0)
      ctx.quadraticCurveTo(0,r*0.65,r*0.7,0)
    }
    ctx.stroke()
    ctx.translate(28,0)
  }
  ctx.restore()
}

function trail(ctx, bird, t, id, scale = 1) {
  const [,y,r,color] = markings[id] || markings.classic
  ctx.save()
  ctx.translate(bird.x, bird.y)
  ctx.scale(scale,scale)
  for (let i = 0; i < 5; i++) {
    const u = (i / 5 + t * 1.65) % 1
    const dx = -27 - u*52
    const dy = 6*Math.sin(i*y + t*4) - (bird.velocityY || 0)*u*0.065
    ctx.globalAlpha = (1-u)*0.94
    ctx.fillStyle = i%2 ? color : '#fff9de'
    ctx.strokeStyle = color
    const radius = (r*0.36+1)*(1-u*0.55)
    if (['bubble','snow','sailor','cloud'].includes(id)) {
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.arc(dx,dy,radius,0,Math.PI*2)
      ctx.stroke()
    } else if (['mint','strawberry','watermelon','acorn'].includes(id)) {
      ctx.beginPath()
      ctx.ellipse(dx,dy,radius*1.4,radius*0.65,6*u,0,Math.PI*2)
      ctx.fill()
    } else if (['sky','bolt','pirate','sunset'].includes(id)) {
      ctx.fillRect(dx,dy,radius*2.6,2)
    } else sparkle(ctx,dx,dy,radius*1.65,ctx.fillStyle)
  }
  ctx.restore()
}

function notice(ctx, engine, layout, width, sprites) {
  const item = engine.lastPickup
  const first = engine.monsters && engine.monsters[0]
  const hint = first && first.intro && !first.spent && first.warning && first.x <= width
  if (!hint && (!item || !itemNames[item.type])) return
  const age = hint ? 0 : engine.elapsedSeconds - item.time
  const message = hint ? names[first.level] + (first.side < 0 ? ' · 从下方绕过' : ' · 从上方绕过') : itemNames[item.type]
  if (age >= 1.15 || engine.transitionRemaining || (engine.level !== 'cloud' && engine.elapsedSeconds-engine.spaceStart<1.15)) return
  const s = layout.scale
  ctx.save()
  ctx.globalAlpha = Math.min(1,(1.15-age)*3)
  const y = hint ? layout.controlY+77*s : layout.statsY+110*s
  const icon = !hint && sprites && sprites[item.type === 'shield-bubble-block' ? 'shield-bubble' : item.type]
  const textWidth = Math.min(width-62*s, (hint ? 166 : message.length*15)*s)
  const w = textWidth + (icon ? 44 : 18)*s
  box(ctx,(width-w)/2,y-14*s,w,28*s,14*s,'#192e55ed',hint ? '#ffdb65' : '#6fffea',1.6*s)
  if (icon) {
    oval(ctx,(width-w)/2+15*s,y,11*s,11*s,'#cbf8ff')
    ctx.drawImage(icon, (width-w)/2+5*s, y-10*s, 20*s, 20*s)
  }
  label(ctx,message,width/2+(icon ? 10*s : 0),y,15*s,hint ? '#fff2a3' : 'white','center',textWidth)
  ctx.restore()
}

// One outward burst at the collision point, on the frozen game clock.
const burst = [-45,-5,-26,-15,-36,-37,-12,-27,-4,-46,6,-29,31,-41,24,-18,
  48,-14,33,2,46,24,19,20,11,41,-3,25,-25,38,-23,18,-48,20,-33,6]

function impactBurst(c,hit,age,s) {
  if (age>=0.25) return
  const k=s*(1-0.35*Math.pow(1-Math.min(1,age/0.09),2))
  c.save()
  c.translate(hit.x,hit.y)
  c.scale(k,k)
  c.lineJoin='round'
  c.globalAlpha=Math.min(1,(0.25-age)/0.14)
  path(c,burst,'#ff6a31','#772338',3)
  c.scale(0.82,0.82)
  path(c,burst,'#ffe347','#fff5ad',2)
  c.scale(0.8,0.8)
  path(c,burst,'#fffce3')
  c.restore()
}

function feather(c,x,y,angle,color) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.beginPath()
  c.moveTo(-8,5)
  c.quadraticCurveTo(-11,-5,10,-7)
  c.quadraticCurveTo(10,-2,6,1)
  c.lineTo(2,1)
  c.lineTo(4,3)
  c.quadraticCurveTo(-2,7,-8,5)
  fill(c,color,ink,1.7)
  path(c,[-11,8,4,-3],null,ink,1.3)
  c.restore()
}

function lostLife(c,e,layout,height,skinId) {
  const {x,y}=e.lastHit
  const s=layout.scale
  const t=e.hitElapsed/HIT_DURATION
  const out=1-(1-t)**2
  const fade=Math.min(1,(1-t)*3)
  const color=(markings[skinId] || markings.classic)[3]
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  c.lineJoin=c.lineCap='round'
  c.globalAlpha=fade
  const direction=y>height/2 ? -1 : 1
  for (const sign of [-1,1]) {
    const drift=sign*(35+28*out)
    const fall=direction*(66*t-48*t*t)
    feather(c,drift,fall+sign*10,sign*(out*1.9-0.7),sign<0?color:'#fff9e3')
    star(c,drift*0.81,-direction*(16+19*out),7-2*t,'#ffe13e','#82322f',1.8)
  }
  // Keep the lost heart on screen even when the hit is against a boundary.
  const top=(layout.controlY-y)/s+90
  const offset=top>-62 ? Math.max(top,58)+10*out : -50-12*out
  c.translate(0,offset)
  box(c,-32,-15,64,30,15,'#712343','#fff2c8',2)
  symbol(c,'heart',-15,0,13)
  label(c,'−1',11,1,20,'#fff','center',29)
  c.restore()
}

function breakHeart(c,x,y,s,age) {
  const t=age/HIT_DURATION
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  c.globalAlpha=Math.min(1,(1-t)*2)
  c.lineJoin='round'
  for (const sign of [-1,1]) {
    c.save()
    c.translate(sign*t*6,10*t*t)
    c.rotate(sign*t*0.58)
    c.beginPath()
    c.moveTo(0,-8)
    c.bezierCurveTo(sign*9,-19,sign*23,-2,0,12)
    c.lineTo(2,3)
    c.lineTo(-2,-1)
    c.closePath()
    fill(c,'#ff4564',ink,1.9)
    oval(c,sign*6,-6,2.5,1.5,'#ffd6cb')
    c.restore()
  }
  c.restore()
}

function reviveRing(c,x,y,s,progress,opacity) {
  const start=-Math.PI/2
  const end=start+Math.PI*2*Math.max(0,(progress-0.2)/0.8)
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  c.globalAlpha=opacity*Math.min(1,(1-progress)*14)
  c.lineCap='round'
  c.beginPath()
  c.arc(0,0,48,0,2*Math.PI)
  fill(c,null,'#17345fb3',5)
  c.beginPath()
  c.arc(0,0,48,start,end)
  fill(c,null,'#76ffe4',3)
  star(c,48*Math.cos(end),48*Math.sin(end),7,'#ffdf42',ink,1.5)
  c.restore()
}

module.exports = { grade, trail, blinking, expression, notice,
  impactBurst, lostLife, breakHeart, reviveRing }
