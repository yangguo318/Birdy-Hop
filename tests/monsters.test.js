'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('../game/engine')
const { GAME_STATE, CONFIG } = require('../game/config')
const { stages } = require('../game/worlds')
const { getDifficulty } = require('../game/difficulty')
const { advanceGates } = require('../game/space')
const { advancePickups } = require('../game/pickups')
const { tryMonster, advanceMonsters, monsterCollision } = require('../game/monsters')
const { seeded, pilot, benchmarkRoutes } = require('../tools/balance')
const tick=1/60
const encounterSeeds=[4,11,14,4,1]

function flying(score=60) {
  const e=new Game({random:seeded(73)})
  e.setViewport(390,0,844)
  e.start()
  e.score=score
  return e
}
function channel(e,first={},second={},pickups=[]) {
  const gap={width:48,gapY:400}
  tryMonster(e,{...gap,x:500,...first},{...gap,x:750,...second},pickups)
  return e.monsters[0]
}
function onContact(e) {
  const m=channel(e)
  m.x=e.bird.x
  m.phase=-Math.PI/2
  advanceMonsters(e,0)
  e.bird.y=m.y
  e.bird.velocityY=0
  return m
}

test('total score drives speed through all four transitions, storm and speed caps',()=>{
  const e=flying()
  let prior=0
  for (let score=0;score<=1100;score++) {
    e.score=score
    const level=stages.find(s=>s.mark===score)
    if (level) e.level=level.id
    const speed=e.getSpeed()
    assert.ok(speed>=prior && speed<=CONFIG.maximumObstacleSpeed)
    if (score>0 && score<=900) assert.ok(speed>prior && speed-prior<1)
    prior=speed
  }
  assert.equal(prior,260)
  e.elapsedSeconds=6
  assert.equal(e.getSpeed(),260*1.07)
  e.activeEffects.hourglassRemaining=2
  assert.equal(e.getSpeed(),260*1.07*0.6)
  assert.equal(getDifficulty(800,{maximumObstacleSpeed:199}).speed,199)
  e.reset()
  e.routeMark=450
  assert.ok(e.startRoute('lava'))
  assert.equal(e.getSpeed(),getDifficulty(450).speed)
})

test('cloud spawns respect the tutorial, pressure, recovery, pickups and cooldown',()=>{
  const e=flying(14)
  assert.equal(channel(e),undefined)
  e.score=15
  for(const p of [{styleVariant:'flagged'},{trapId:'a'},{channelPressure:'vertical'}]) {
    assert.equal(channel(e,p),undefined)
    assert.equal(channel(e,{},p),undefined)
  }
  assert.equal(channel(e,{},{gapY:500}),undefined)
  assert.equal(channel(e,{},{channelPlan:{forceCoins:true}}),undefined)
  assert.equal(channel(e,{},{x:620}),undefined)
  assert.equal(channel(e,{},{},[{type:'portal'}]),undefined)
  const coin={type:'coin',x:649}
  const m=channel(e,{},{},[coin])
  assert.equal(coin.y,m.dodgeY)
  assert.ok(m.x>e.width && m.warning && m.intro)
  for(let i=1;i<getDifficulty(15).monsterInterval;i++) channel(e)
  assert.equal(e.monsters.length,1)
  channel(e)
  assert.equal(e.monsters.length,2)
  assert.equal(e.monsters[1].intro,false)
})

test('on bends the arrow and coin trail lead past the attack toward the next opening',()=>{
  for (const shift of [-82,82]) {
    const e=flying()
    const coins=[586,617.5,649,680.5,712].map(x=>({type:'coin',x}))
    const m=channel(e,{},{gapY:400+shift},coins)
    assert.equal(m.side,-Math.sign(shift))
    assert.equal(m.exitY,400+shift)
    assert.equal(coins[2].y,m.dodgeY)
    for (const coin of coins) {
      const center=400+shift*(coin.x-548)/202
      assert.ok((coin.y-center)*m.side<0)
      assert.ok(Math.hypot(coin.x-m.x,coin.y-(m.laneY+m.side*m.offset))>e.bird.radius+m.radius)
    }
  }
})

test('on four screens each monster blocks the flight line, leaves the marked escape clear and avoids gate edges',()=>{
  for(const [w,h] of [[320,568],[375,667],[390,844],[430,932]]) {
    for(const {id,mark} of stages) {
      const e=new Game({routeMark:mark,random:seeded(w+mark)})
      e.setViewport(w,0,h)
      assert.ok(e.startRoute(id))
      e.score=mark+(id==='ice'?330:110)
      const tracks=new Map()
      let completed=0
      for(let frame=0;frame<7200;frame++) {
        const distance=e.getSpeed()*tick
        e.elapsedSeconds+=tick
        advancePickups(e.pickups,distance,tick,e.config)
        if(id==='cloud') e.advanceCloud(distance,tick)
        else advanceGates(e,distance)
        assert.ok(e.monsters.length<=3)
        for(const m of e.monsters) {
          if(!tracks.has(m)) {
            assert.ok(m.x>w && m.warning)
            tracks.set(m,{x:m.x,y:m.y,travel:0})
          } else {
            const track=tracks.get(m)
            assert.ok(m.x<track.x,id+' stopped scrolling')
            if (m.x>=0 && m.x<=w) track.travel+=Math.abs(m.y-track.y)
            track.x=m.x
            track.y=m.y
          }
          assert.ok(m.y>=152 && m.y+m.radius<h)
          assert.ok((m.y-m.laneY)*m.side>=m.offset-0.001)
          assert.ok(m.offset<m.radius+e.bird.radius)
          assert.ok(m.dodgeY>=152 && m.dodgeY+e.bird.radius<h)
          for(const p of e.obstacles) assert.ok(p.x>m.x+32 || p.x+p.width<m.x-32)
          for(const gate of e.meteorGates) {
            for(const r of gate.meteors) assert.ok(Math.abs(r.x-m.x)>r.radius+m.radius)
          }
          // A second encounter can be queued off screen at high scores.
          // Follow only the corridor currently crossing the bird's x position.
          if (Math.abs(m.x-e.bird.x)<=e.bird.radius+m.radius) {
            e.bird.y=m.dodgeY
            assert.equal(monsterCollision(e),null)
            if (Math.abs(m.x-e.bird.x)<=8) {
              e.bird.y=m.laneY
              assert.equal(monsterCollision(e).monster,m)
              tracks.get(m).intercepted=true
            }
          }
        }
      }
      for (const [m,track] of tracks) {
        if (e.monsters.includes(m)) continue
        assert.ok(track.intercepted,id+' '+w+' missed the flight line')
        assert.ok(m.x < -48 && track.travel>m.travel*1.5,id+' '+w+' stopped mid-flight')
        completed++
      }
      assert.ok(completed>=2,id+' '+w+' needs repeat encounters')
    }
  }
})

test('each first encounter moves from entry through the dive and pulls away before leaving the screen',()=>{
  for (const [i,{id}] of stages.entries()) {
    const e=new Game({routeMark:600,random:seeded(encounterSeeds[i])})
    e.setViewport(390,0,844)
    e.startRoute(id)
    let m, last
    let entry=0, exit=0, travel=0, warned=false, passed=false
    for (let frame=0;frame<10800;frame++) {
      if (frame%4===0) pilot(e,0)
      e.update(tick)
      if (!m) m=e.monsters[0]
      if (!m || m.x>e.width) continue
      if (!e.monsters.includes(m)) break
      const dx=m.x-e.bird.x
      if (last) {
        assert.ok(m.x<last.x,id+' must keep moving left')
        const dy=Math.abs(m.y-last.y)
        assert.ok(dy<12,id+' must not jump between path segments')
        if (m.x>=0) travel+=dy
        if (m.x>e.width-80) entry+=dy
        if (m.x<e.bird.x-33 && m.x>=0) exit+=dy
      }
      if (m.warning) {
        assert.ok(!passed)
        warned=true
      }
      if (Math.abs(dx)<=33) {
        passed=true
        assert.equal(m.drift,0)
        assert.equal(m.y,m.laneY+m.side*m.offset)
      }
      last={x:m.x,y:m.y}
    }
    assert.ok(warned && passed && !m.spent && last.x<-40 && !e.monsters.includes(m),id)
    assert.ok(entry>20 && travel>170 && exit>30,id+' must move throughout the visible flight')
  }
})

test('offscreen monsters stay finite even with no visible approach space',()=>{
  const e=flying()
  const m=channel(e)
  for (const x of [e.width-33,e.width-10,e.width]) {
    e.bird.x=x
    advanceMonsters(e,2)
    assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.bank))
    assert.equal(m.drift,0)
  }
})

test('approach follows distance in slow motion and stays still on pause',()=>{
  const fast=flying(), slow=flying()
  const a=channel(fast), b=channel(slow)
  slow.activeEffects.hourglassRemaining=4
  // The wing beat follows the game clock, the dive follows the scrolling gap.
  for (const [e,frames] of [[fast,150],[slow,250]]) {
    for(let n=0;n<frames;n++) {
      e.elapsedSeconds+=tick
      advanceMonsters(e,e.getSpeed()*tick)
    }
  }
  const height=(m,e)=>((m.y-m.laneY)*m.side-m.offset)/(m.travel+4*(1+Math.sin(e.elapsedSeconds*4+m.phase)))
  assert.ok(a.x>fast.bird.x+33 && a.x<fast.width)
  assert.ok(Math.abs(a.x-b.x)<1e-8)
  assert.ok(Math.abs(height(a,fast)-height(b,slow))<1e-8)
  slow.pause()
  const frozen={...b}
  for (let i=0;i<60;i++) slow.update(tick)
  assert.deepEqual(b,frozen)
})

test('shield breaks the attacking monster and protects through a slowed overlap',()=>{
  const e=flying()
  const m=onContact(e)
  const x=m.x
  e.activeEffects.shieldHits=1
  e.activeEffects.hourglassRemaining=2
  e.update(tick)
  assert.ok(Math.abs(x-m.x-getDifficulty(60).speed*tick*0.6)<1e-6)
  assert.ok(m.spent && !e.activeEffects.shieldHits)
  for(let i=0;i<17;i++) {
    e.bird.y=m.y
    e.bird.velocityY=0
    e.update(tick)
  }
  assert.equal(e.lives,3)
  assert.equal(e.state,GAME_STATE.PLAYING)
})

test('ghost passes through, shrink reduces contact radius, lightning only clears visible enemies',()=>{
  const e=flying()
  const m=onContact(e)
  e.activeEffects.ghostMaskRemaining=1
  e.update(tick)
  assert.ok(!m.spent && e.lives===3)
  e.bird.y=m.y+30
  assert.equal(monsterCollision(e).monster,m)
  e.activeEffects.shrinkMoonRemaining=1
  e.syncBirdRadius()
  assert.equal(monsterCollision(e),null)
  const offscreen={...m,x:500}
  e.monsters.push(offscreen)
  e.activeEffects.lightningRemaining=1
  e.update(tick)
  assert.ok(m.spent && !offscreen.spent)
})

test('pausing freezes a dive, a hit clears one enemy and revives in the open lane',()=>{
  const e=flying()
  const events=[]
  e.onDamage=event=>events.push(event.cause)
  const m=onContact(e)
  const before={...m}
  e.pause()
  e.update(tick)
  assert.deepEqual(m,before)
  e.resume()
  e.update(tick)
  assert.equal(e.state,GAME_STATE.REVIVING)
  assert.equal(e.lives,2)
  assert.ok(m.spent)
  const x=m.x
  for(let i=0;i<100 && e.state===GAME_STATE.REVIVING;i++) e.update(tick)
  assert.equal(m.x,x)
  assert.equal(e.state,GAME_STATE.PLAYING)
  assert.equal(e.bird.y,m.laneY+24)
  for(let i=0;i<24;i++) e.update(tick)
  assert.deepEqual(events,['monster'])
  e.pendingLevel='space'
  e.updateTransition(0.8)
  assert.ok(!e.monsters.includes(m))
  e.reset()
  assert.equal(e.monsters.length,0)
  assert.equal(e.monsterWait,0)
})

test('a lethal monster settles the run once',()=>{
  const e=flying()
  onContact(e)
  e.lives=1
  e.runCoins=31
  e.update(tick)
  e.update(tick)
  assert.equal(e.state,GAME_STATE.GAME_OVER)
  assert.equal(e.totalCoins,31)
  assert.equal(e.bestScore,60)
  assert.equal(e.settleRunCoins().addedCoins,0)
})

test('all five first encounters hit a gate-following bird but allow a tap-only escape after a visible warning',()=>{
  for(const [i,{id}] of stages.entries()) {
    const e=new Game({routeMark:600,random:seeded(encounterSeeds[i])})
    const damage=[]
    const control=new Game({routeMark:600,random:seeded(encounterSeeds[i]),onDamage:ev=>damage.push(ev.cause)})
    control.setViewport(320,0,568)
    assert.ok(control.startRoute(id))
    e.setViewport(320,0,568)
    assert.ok(e.startRoute(id))
    let warning=0, first
    for(let frame=0;frame<10800;frame++) {
      if(frame%4===0) pilot(e,0)
      if(frame%4===0) pilot(control,0,false)
      e.update(tick)
      control.update(tick)
      if (!first) first=e.monsters[0]
      if (!first) continue
      if (first.warning && first.x<=e.width) warning+=tick
      if (first.x<e.bird.x-40) break
    }
    assert.ok(first && first.x<e.bird.x-40 && !first.spent,id)
    assert.ok(warning>0.5,id)
    assert.equal(e.lives,3,id)
    assert.deepEqual(damage,['monster'],id)
    assert.equal(control.bird.y,first.exitY+24,id)
  }
})

test('over ten seeds per stage, following the arrow reduces monster damage and improves distance',()=>{
  const direct=benchmarkRoutes(20261219,10,'regular',false)
  const dodging=benchmarkRoutes(20261219,10,'regular',true)
  for (const [i,a] of direct.results.entries()) {
    const b=dodging.results[i]
    assert.ok(a.seen>0 && b.seen>0,a.id)
    assert.ok(a.hits/a.seen>0.2,a.id+' rarely threatens the normal path')
    assert.ok(b.hits/b.seen<a.hits/a.seen/2,a.id+' arrow does not lead to safety')
    assert.ok(b.meanScore>a.meanScore,a.id+' dodge does not help')
  }
})
