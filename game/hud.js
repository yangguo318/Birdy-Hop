'use strict'

const { GAME_STATE } = require('./config')
const { worlds } = require('./worlds')
const { ink, box, label, circle, symbol } = require('./ui-kit')
const { getPrimaryActiveEffect } = require('./item-effects')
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
  const active=getPrimaryActiveEffect(effects)
  if (!active) return
  const {type,remaining}=active
  const c=r.ctx, s=l.scale, y=l.controlY+46*s
  pill(c,97*s,y,62,s)
  const img=r.sprites[type]
  if (img) c.drawImage(img,99*s,y-11*s,22*s,22*s)
  else {
    c.save()
    c.translate(110*s,y)
    if (type==='magnet') r.drawMagnetPickupGlyph(8*s,s)
    else if (type==='shield-bubble') r.drawShieldPickupGlyph(8*s,s)
    else r.drawHourglassPickupGlyph(8*s,s)
    c.restore()
  }
  const text=type==='shield-bubble' ? effects.shieldHits : Math.ceil(remaining)+'s'
  label(c,text,139*s,y,14*s,'white','center',33*s)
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
  const score=e.practice ? e.score-world.mark : e.score
  const size=(score>999?29:35)*(1+0.11*r.getScorePop(e))*s
  const width=Math.min(soundX-30*s,182*s)
  const cut=width*0.49
  label(c,score,cut*0.55,y+2*s,size,'#fff','center',cut-3*s,ink,5.4*s)
  symbol(c,'trophy',cut+14*s,y-9*s,12*s)
  label(c,e.bestScore || 0,cut+32*s,y-8*s,15*s,'#ffdf5c','left',width-cut-25*s,ink,3*s)
  label(c,r.formatTime(e.elapsedSeconds || 0),cut+5*s,y+12*s,14*s,'white','left',width-cut,ink,3*s)
  coins(r,e,l)
  activeEffect(r,e,l)
  const rowY=y+46*s
  if (e.comboMultiplier>1 && e.comboRemaining>0) {
    const x=(getPrimaryActiveEffect(e.activeEffects || {})?167:97)*s
    label(c,'×'+e.comboMultiplier,x+20*s,rowY,20*s,'#ffde48','center',48*s,ink,4*s)
  }
  for (let i=0;i<3;i++) {
    c.save()
    if (i>=e.lives) c.globalAlpha=0.33
    symbol(c,'heart',r.width-(74-i*26)*s,rowY,14*s)
    c.restore()
  }
  if (e.practice || world.number>1) {
    const intro=e.elapsedSeconds-e.spaceStart<1.15 && e.state===GAME_STATE.PLAYING
    const name=e.practice?'练习':'S'+world.number
    if (intro) {
      label(c,name+'  ·  '+world.title,88*s,rowY+38*s,17*s,'#ffeb88','center',155*s,ink,4*s)
    } else {
      label(c,name,r.width-114*s,rowY,14*s,'#fff','center',40*s,ink,3*s)
    }
  }
  c.restore()
}
module.exports={ draw,coins,activeEffect }
