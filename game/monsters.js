'use strict'

const { getDifficulty } = require('./difficulty')
const { circleIntersectsCircle } = require('./trap-collision')

const names = { cloud:'云翼蝠', space:'独眼星兽', ocean:'刺球鱼', lava:'熔火鬼', ice:'冰角兽' }

function resetMonsters(engine) {
  engine.monsters=[]
  engine.monsterWait=0
  engine.introducedMonster=false
}

// [fraction of approach, fraction of available height away from the lane].
// The last beat of every approach is a dive toward the signalled side.
const approaches = {
  cloud: [[0,0.85], [0.29,0.08], [0.63,1], [1,0]],
  space: [[0,0.18], [0.39,1], [1,0]],
  ocean: [[0,0.42], [0.18,0.9], [0.42,0.07], [0.68,1], [1,0]],
  lava:  [[0,0.9], [0.33,0.16], [0.7,1], [1,0]],
  ice:   [[0,0.25], [0.22,1], [0.45,0.12], [0.69,0.8], [1,0]]
}

function smooth(t) {
  return t*t*(3-2*t)
}

function approachHeight(path,t) {
  let i=1
  while (t>path[i][0]) i++
  const [start,a]=path[i-1], [end,b]=path[i]
  return a+(b-a)*smooth((t-start)/(end-start))
}

// The attack line is fixed at spawn. Do not chase a late dodge, or change
// the dive when a shrink pickup changes the bird's hitbox.
function position(m,engine,distance) {
  const anchor=m.x-m.drift-distance
  const dx=anchor-engine.bird.x
  const contact=engine.config.birdRadius+m.radius
  let drift=0, height=0
  if (dx>contact && anchor>=engine.width) {
    // Offscreen, including when there is no room to dive at the right edge.
    height=approaches[m.level][0][1]
  } else if (dx>contact) {
    const span=engine.width-engine.bird.x-contact
    const t=(engine.width-anchor)/span
    height=approachHeight(approaches[m.level],t)
    // Slip forward, wind up and surge. Bound both speed and lateral reach
    // so a tight gate never makes the monster reverse or cross a rock.
    const reach=Math.min(m.level==='cloud'?28:18,span*0.10)
    drift=-reach*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t)
  } else if (dx < -contact) {
    const t=Math.min(1,(-dx-contact)/(engine.bird.x-contact+40))
    height=smooth(t)
    drift=10*Math.sin(Math.PI*t)**2
  }
  const x=anchor+drift
  const bob=4*(1+Math.sin(engine.elapsedSeconds*4+m.phase))
  const y=m.laneY+m.side*(m.offset+(m.travel+bob)*height)
  m.bank=distance>0 ? 0.18*Math.atan2(m.y-y,m.x-x) : 0
  m.drift=drift
  m.x=x
  m.y=y
  m.warning=x-engine.bird.x>60
}

function tryMonster(engine,previous,next,pickups=[]) {
  if (!previous) return
  if (engine.monsterWait>0) {
    engine.monsterWait--
    return
  }
  const {monsterInterval,monsterOffset:offset}=getDifficulty(engine.score,engine.config)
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
  // Even on late meadow routes leave 80px per side for the dive and its warning.
  if (Math.abs(from-to)>82 || right-left<(cloud?160:180)) return
  const x=(left+right)/2, laneY=(from+to)/2, radius=17
  if (x<engine.width+32) return
  // On bends, leave the side of the next opening free. On level sections
  // vary the side without drawing from the obstacle/pickup RNG.
  const pattern=Math.round(from*13+to*19)+(next.index || 0)
  let side=Math.abs(to-from)>24 ? Math.sign(from-to) : (pattern%2===0?-1:1)
  const top=Math.max(152,engine.bounds.top+radius+14)
  const bottom=engine.bounds.bottom-radius-14
  const room=d=>(d<0 ? laneY-top : bottom-laneY)-offset
  if (room(side)<44 && Math.abs(to-from)<=24) side=-side
  if (room(side)<44) return
  // Reserve eight pixels for the independent wing beat at every height.
  const travel=Math.min(110,room(side)-8)
  const dodgeY=laneY-side*44
  if (dodgeY<top || dodgeY>bottom) return
  const monster={level:engine.level,x,laneY,dodgeY,exitY:to,side,radius,offset,travel,drift:0,phase:pattern%31/5,spent:false}
  // Route coins around the intercept, never through the enemy.
  if (cloud && pickups.length) {
    monster.coinRoute=true
    for (const coin of pickups) {
      const t=(coin.x-left)/(right-left)
      const center=from+(to-from)*t
      coin.y=center+(dodgeY-laneY)*Math.sin(Math.PI*t)
    }
  }
  monster.intro=!engine.introducedMonster
  engine.introducedMonster=true
  position(monster,engine,0)
  engine.monsters.push(monster)
  engine.monsterWait=monsterInterval-1
}

function advanceMonsters(engine,distance) {
  for (const m of engine.monsters) {
    if (m.spent) m.x-=distance
    else position(m,engine,distance)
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
