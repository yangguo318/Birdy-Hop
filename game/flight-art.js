'use strict'

const { box, label, oval } = require('./ui-kit')
const { names } = require('./monsters')
const { sparkle } = require('./scenery')
const { SKIN_DEFINITIONS } = require('./skins')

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
  if (age >= 1.15 || engine.transitionRemaining || ((engine.level !== 'cloud' || engine.practice) && engine.elapsedSeconds-engine.spaceStart<1.15)) return
  const s = layout.scale
  ctx.save()
  ctx.globalAlpha = Math.min(1,(1.15-age)*3)
  const y = hint ? layout.controlY+77*s : layout.statsY + (116-age*13)*s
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

module.exports = { grade, trail, blinking, expression, notice }
