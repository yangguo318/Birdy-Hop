'use strict'

const { getDifficulty } = require('./difficulty')
const { circleIntersectsCircle } = require('./trap-collision')

const names = { cloud:'云翼蝠', space:'独眼星兽', ocean:'刺球鱼', lava:'熔火鬼', ice:'冰角兽' }

function resetMonsters(engine) {
  engine.monsters=[]
  engine.monsterWait=0
  engine.introducedMonster=false
}

// Approach from one side only. Distance, rather than a frame timer, drives
// the dive so the warning lasts longer under slow motion and freezes on pause.
function position(m,birdX,time) {
  const dx=m.x-birdX
  const progress=Math.min(1,Math.max(0,(198-Math.abs(dx))/138))
  const ease=progress*progress*(3-2*progress)
  m.warning=dx>105
  m.y=m.laneY+m.side*(m.offset+36*(1-ease)+4*(1+Math.sin(time*4+m.phase)))
}

function tryMonster(engine,previous,next,pickups=[]) {
  if (!previous) return
  if (engine.monsterWait>0) {
    engine.monsterWait--
    return
  }
  const {monsterInterval,monsterClearance}=getDifficulty(engine.score,engine.config)
  if (!monsterInterval) return
  const cloud=engine.level==='cloud'
  if (cloud) {
    if (previous.channelPressure || next.channelPressure || previous.trapId || next.trapId ||
        previous.styleVariant==='flagged' || next.styleVariant==='flagged' ||
        next.verticalChallenge || (next.channelPlan && next.channelPlan.forceCoins) ||
        pickups.some(p=>p.type!=='coin')) return
  } else {
    // Two entry gates and periodic level recovery gates stay quiet.
    if (next.rest || next.index<=2 || next.index%(engine.level==='space'?4:6)===0) return
  }
  const from=cloud?previous.gapY:previous.corridor.centerY
  const to=cloud?next.gapY:next.corridor.centerY
  const left=cloud?previous.x+previous.width:previous.scoreX
  const right=cloud?next.x:next.scoreX
  if (Math.abs(from-to)>82 || right-left<180) return
  const x=(left+right)/2, laneY=(from+to)/2, radius=17
  if (x<engine.width+32) return
  // A player who has already lined up with either opening still has room
  // to correct. Steep bends must not turn into blind hits at the midpoint.
  const clearance=Math.max(monsterClearance,Math.abs(to-from)/2+28)
  const offset=clearance+engine.config.birdRadius+radius
  // Derive the attack side from the generated route. No extra random draws:
  // a seed keeps its pickups and obstacles when encounters are tuned.
  const pattern=Math.round(from*13+to*19)+(next.index || 0)
  let side=pattern%2===0?-1:1
  const fits=d=>{
    const edge=laneY+d*(offset+44)
    return edge>=Math.max(152,engine.bounds.top+radius+14) && edge<=engine.bounds.bottom-radius-14
  }
  if (!fits(side)) side=-side
  if (!fits(side)) return
  const monster={level:engine.level,x,laneY,side,radius,offset,phase:pattern%31/5,spent:false}
  monster.intro=!engine.introducedMonster
  engine.introducedMonster=true
  position(monster,engine.bird.x,engine.elapsedSeconds)
  engine.monsters.push(monster)
  engine.monsterWait=monsterInterval-1
}

function advanceMonsters(engine,distance) {
  for (const m of engine.monsters) {
    m.x-=distance
    position(m,engine.bird.x,engine.elapsedSeconds)
  }
  while (engine.monsters.length && engine.monsters[0].x < -48) engine.monsters.shift()
}

function monsterCollision(engine) {
  for (const m of engine.monsters) {
    if (m.spent || m.x>engine.width) continue
    if (engine.activeEffects.lightningRemaining>0) {
      m.spent=true
      continue
    }
    if (circleIntersectsCircle(engine.bird,m)) return {type:'monster',monster:m}
  }
  return null
}

module.exports={ names, resetMonsters, tryMonster, advanceMonsters, monsterCollision }
