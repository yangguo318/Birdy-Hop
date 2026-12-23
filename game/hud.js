'use strict'

const { GAME_STATE, HIT_DURATION } = require('./config')
const { worlds } = require('./worlds')
const { ink, box, label, circle, symbol, oval } = require('./ui-kit')
const { ACTIVE_EFFECT_PRIORITY } = require('./item-effects')
const { getItemDefinition } = require('./items')
const { breakHeart } = require('./flight-art')
const shade = 'rgba(17,46,91,0.82)'
const rim = 'rgba(223,252,255,0.73)'

function pill(c,x,y,w,s) {
  box(c,x,y-13*s,w*s,26*s,13*s,shade,rim,1.3*s)
}
function coins(r,e,l) {
  const c=r.ctx, s=l.scale, y=l.controlY+46*s
  pill(c,13*s,y,76,s)
  symbol(c,'coin',24*s,y,16*s)
  label(c,e.runCoins || 0,60*s,y,15*s,'#ffed8b','center',46*s)
}
function activeEffect(r,e,l) {
  const effects=e.activeEffects || {}
  // Show seconds for the next expiry. A permanent shield gets a compact
  // badge alongside the timer, with room left for the combo and stage.
  const limit = e.comboMultiplier>1 && e.comboRemaining>0 ? 2 : 3
  let first, expiry = Infinity
  for (const entry of ACTIVE_EFFECT_PRIORITY) {
    const key = entry[1]
    if (!(effects[key]>0)) continue
    const time = key==='shieldHits' ? Infinity : effects[key]
    if (!first || time<expiry) {
      first=entry
      expiry=time
    }
  }
  if (!first) return 97
  drawEffect(r,e,l,first[0],effects[first[1]],97,false)
  let x=167, count=1
  for (const entry of ACTIVE_EFFECT_PRIORITY) {
    const [type,key]=entry
    if (entry===first || !(effects[key]>0)) continue
    drawEffect(r,e,l,type,effects[key],x,true)
    x+=33
    if (++count === limit) break
  }
  return x
}
function drawEffect(r,e,l,type,remaining,x,compact) {
  const c=r.ctx, s=l.scale, y=l.controlY+46*s
  c.save()
  c.translate(x*s,y)
  pill(c,0,0,compact ? 26 : 62,s)
  const img=r.sprites[type]
  if (img) {
    oval(c,13*s,0,11*s,11*s,'#cbf8ff')
    c.drawImage(img,3*s,-10*s,20*s,20*s)
  } else {
    c.save()
    c.translate(13*s,0)
    if (type==='magnet') r.drawMagnetPickupGlyph(8*s,s)
    else if (type==='shield-bubble') r.drawShieldPickupGlyph(8*s,s)
    else if (type==='hourglass') r.drawHourglassPickupGlyph(8*s,s)
    else if (type==='light-feather') r.drawFeatherPickupGlyph(8*s,s)
    else r.drawSpecialPickupFallback(type,8*s,s)
    c.restore()
  }
  const shield = type==='shield-bubble'
  const accent = !shield && remaining<=1 ? '#ffbd5b' : '#66ffdc'
  if (!shield) {
    const item = getItemDefinition(type)
    const duration = (e.config && e.config[item.durationConfig]) || item.duration
    c.beginPath()
    c.arc(13*s,0,12*s,-Math.PI/2,Math.PI*(2*Math.min(1,remaining/duration)-0.5))
    c.strokeStyle = accent
    c.lineWidth = 2.2*s
    c.stroke()
  }
  const text=shield ? '×'+remaining : Math.ceil(remaining)+'s'
  if (!compact) label(c,text,42*s,0,14*s,accent,'center',33*s)
  c.restore()
}
function draw(r,e,ui,l) {
  const c=r.ctx, s=l.scale, y=l.controlY
  const pauseX=r.width-r.rightInset-23*s
  const soundX=pauseX-46*s
  const canPause=[GAME_STATE.PLAYING,GAME_STATE.REVIVING].includes(e.state)
  c.save()
  for (const [x,id,glyph] of [[pauseX,'pause','pause'],[soundX,'sound',ui.soundEnabled?'sound':'muted']]) {
    circle(c,glyph,x,y,17*s,id==='sound'&&!ui.soundEnabled?'gray':'blue')
    if (id!=='pause'||canPause) r.addTarget(id,{x:x-22*s,y:y-22*s,width:44*s,height:44*s})
  }
  const world=worlds[e.level] || worlds.cloud
  const score=e.runScore == null ? e.score : e.runScore
  const size=(score>999?29:35)*(1+0.11*r.getScorePop(e))*s
  const width=Math.min(soundX-30*s,182*s)
  const cut=width*0.49
  label(c,score,cut*0.55,y+2*s,size,'#fff','center',cut-3*s,ink,5.4*s)
  symbol(c,'trophy',cut+14*s,y-9*s,12*s)
  label(c,e.bestScore || 0,cut+32*s,y-8*s,15*s,'#ffdf5c','left',width-cut-25*s,ink,3*s)
  label(c,r.formatTime(e.elapsedSeconds || 0),cut+5*s,y+12*s,14*s,'white','left',width-cut,ink,3*s)
  coins(r,e,l)
  const nextX=activeEffect(r,e,l)
  const rowY=y+46*s
  if (e.comboMultiplier>1 && e.comboRemaining>0) {
    label(c,'×'+e.comboMultiplier,(nextX+20)*s,rowY,20*s,'#ffde48','center',48*s,ink,4*s)
  }
  for (let i=0;i<3;i++) {
    c.save()
    if (i>=e.lives) c.globalAlpha=0.33
    const x=r.width-(74-i*26)*s
    symbol(c,'heart',x,rowY,14*s)
    c.restore()
    if (i===e.lives && e.hitElapsed<HIT_DURATION) breakHeart(c,x,rowY,s,e.hitElapsed)
  }
  if (world.number>1) {
    const intro=e.elapsedSeconds-e.spaceStart<1.15 && e.state===GAME_STATE.PLAYING
    const name='S'+world.number
    if (intro) {
      const title=e.unlockedLevel===e.level?'已解锁 · '+world.title:name+'  ·  '+world.title
      label(c,title,88*s,rowY+38*s,17*s,'#ffeb88','center',155*s,ink,4*s)
    } else {
      label(c,name,r.width-114*s,rowY,14*s,'#fff','center',40*s,ink,3*s)
    }
  }
  c.restore()
}
module.exports={ draw,coins,activeEffect }
