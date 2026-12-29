'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('../game/engine')
const { GAME_STATE, CONFIG } = require('../game/config')
const { advanceGates, createGate, gateSpacing, safeCorridor } = require('../game/space')
const { stages } = require('../game/worlds')
const { createChannelPlan, CHANNEL_PATTERN } = require('../game/channel-patterns')
const { getDifficulty } = require('../game/difficulty')
const { advanceObstacles, createObstacle } = require('../game/spawner')
const { createCoinRoute } = require('../game/pickups')
const { tryMonster } = require('../game/monsters')
const { seeded } = require('../tools/balance')

test('higher scores only compress new pillars and leave room for coins in the tightest channel',()=>{
  const bounds={top:0,bottom:844}
  const obstacles=[{x:90,width:48,gapY:422,gapHeight:218},{x:340,width:48,gapY:422,gapHeight:218}]
  const [tight]=advanceObstacles(obstacles,5,390,bounds,CONFIG,()=>0,120)
  assert.equal(obstacles[1].x-obstacles[0].x,250)
  assert.equal(tight.x-obstacles[1].x,CONFIG.minimumObstacleSpacing)
  assert.equal(tight.channelPlan.kind,CHANNEL_PATTERN.CADENCE)
  const coins=createCoinRoute(obstacles[1],tight,bounds,CONFIG,()=>0.999,120,{force:true})
  assert.equal(coins.length,5)
  for(let i=1;i<coins.length;i++) assert.ok(coins[i].x-coins[i-1].x>2*CONFIG.coinRadius)
  const game=new Game()
  game.score=120
  tryMonster(game,obstacles[1],tight,coins)
  assert.equal(game.monsters.length,0)
  const steady={...tight,x:obstacles[1].x+getDifficulty(120).obstacleSpacing}
  tryMonster(game,obstacles[1],steady)
  assert.equal(game.monsters.length,1)
})

test('steep turns respect small screens and the next pillar provides a level recovery',()=>{
  for (const height of [568,667,844,932]) {
    const bounds={top:0,bottom:height}
    const previous={x:220,gapY:CONFIG.verticalMargin+90,gapHeight:180,width:48}
    const d=getDifficulty(120)
    const rolls=[0,0.999,0.99]
    const steep=createObstacle(previous.x+d.obstacleSpacing,bounds,CONFIG,()=>rolls.shift(),previous,120)
    assert.ok(steep.gapY-previous.gapY>145)
    assert.ok(steep.gapY+steep.gapHeight/2<=height-CONFIG.verticalMargin)
    assert.ok(steep.verticalChallenge && steep.gapHeight>d.gapHeight)
    const [next]=advanceObstacles([previous,steep],0,390,bounds,CONFIG,()=>0,120)
    assert.equal(next.gapY,steep.gapY)
    assert.equal(next.x-steep.x,d.obstacleSpacing+CONFIG.channelRecoverySpacingBonus)
    assert.ok(next.channelPlan.forbidFlag && next.channelPlan.forbidTrap && next.channelPlan.forceCoins)
  }
})

test('the first spike waits for a safe channel and only skips the probability roll once per run', () => {
  const game = new Game({random: () => 0.99})
  game.setViewport(390,0,844)
  const channel = (score, extra={}) => {
    game.score=score
    const p={x:500, width:48, gapHeight:210, gapY:380}
    game.createChannelContent(p,{...p,x:750,...extra})
  }
  for (let run=0;run<2;run++) {
    game.reset()
    game.start()
    channel(5)
    channel(6,{verticalChallenge:true})
    channel(7,{channelPlan:{forbidTrap:true,forceCoins:true}})
    channel(8,{styleVariant:'flagged'})
    assert.equal(game.traps.length,0)
    channel(9)
    assert.equal(game.traps[0].type,'spike-piston')
    channel(10)
    assert.equal(game.traps.length,1)
  }
})

test('later routes progressively shorten the time between gates and cap the squeeze in endless ice',()=>{
  for (let points=0;points<=150;points++) {
    let previousSpacing=Infinity
    let previousTime=Infinity
    for (const {id,mark} of stages.slice(1)) {
      const spacing=gateSpacing(id,points)
      const time=spacing/getDifficulty(mark+points).speed
      assert.ok(spacing<previousSpacing && time<previousTime,id)
      assert.ok(spacing<=gateSpacing(id,points-1))
      previousSpacing=spacing
      previousTime=time
    }
  }
  assert.equal(gateSpacing('ice',10000),gateSpacing('ice',120))
})

test('only newly generated gates tighten as the local score rises',()=>{
  for (const {id,mark} of stages.slice(1)) {
    const game=new Game({routeMark:mark,random:seeded(23)})
    game.setViewport(390,0,844)
    assert.ok(game.startRoute(id))
    const [first,second]=game.meteorGates
    const entry=gateSpacing(id,0)
    assert.equal(second.scoreX-first.scoreX,entry)
    assert.ok(game.meteorGates.length===2 && !game.monsters.length)
    game.score=mark+120
    for (let n=0;n<30 && game.meteorGates.length===2;n++) advanceGates(game,10)
    const third=game.meteorGates[2]
    assert.equal(second.scoreX-first.scoreX,entry)
    assert.equal(third.scoreX-second.scoreX,gateSpacing(id,120))
    assert.ok(third.scoreX-second.scoreX<entry)
  }
})

test('later routes ask for steeper turns but keep regular level gates free of intercepts',()=>{
  let lastShift=0
  for (const {id,mark} of stages.slice(1)) {
    const game=new Game({routeMark:mark})
    game.setViewport(390,0,844)
    game.startRoute(id)
    game.score=mark+45
    const previous={index:2,scoreX:500,corridor:{centerY:422}}
    const gate=(points=45)=>createGate(previous,750,150+points,game.bounds,16,()=>0.5,id)
    const shift=gate().corridor.centerY-previous.corridor.centerY
    assert.ok(shift>lastShift,id)
    if (id==='space') assert.ok(gate(60).corridor.centerY>gate(59).corridor.centerY)
    lastShift=shift
    previous.index=(id==='space'?4:6)-1
    const calm=gate()
    assert.ok(calm.recovery && !calm.rest)
    assert.equal(calm.corridor.centerY,previous.corridor.centerY)
    tryMonster(game,previous,calm)
    assert.equal(game.monsters.length,0)
    previous.index++
    tryMonster(game,previous,gate())
    assert.equal(game.monsters.length,1)
  }
})

test('later routes introduce denser formations before narrowing the flight corridor',()=>{
  const previous={index:2,scoreX:480,corridor:{centerY:422}}
  for (const level of ['space','ocean','lava','ice']) {
    const gate=points=>createGate(previous,750,150+points,{top:0,bottom:844},16,()=>0.999,level)
    const entry=level==='space'?204:190
    const middle=level==='space'?180:172
    for (const [points,count,height,shift] of [
      [9,2,entry,40],[10,3,entry,62],[19,3,entry,62],[20,3,middle,62],
      [29,3,middle,62],[30,4,middle,72],[44,4,middle,72],[45,4,164,72],
      [59,4,164,72],[60,4,164,78],[89,4,164,78],[90,4,164,82]
    ]) {
      const g=gate(points)
      assert.equal(g.meteors.length,count)
      assert.equal(g.corridor.height,height)
      const offset=Math.abs(g.corridor.centerY-422)
      assert.ok(offset<=shift)
      if (level!=='space') assert.equal(offset,shift)
    }
  }
})

function hitAndHatch(game) {
  game.bird.y = game.bounds.bottom
  game.bird.velocityY = 0
  game.update(1/60)
  assert.equal(game.state, GAME_STATE.REVIVING)
  const time = game.elapsedSeconds
  for (let i=0;i<120 && game.state===GAME_STATE.REVIVING;i++) game.update(1/60)
  assert.equal(game.state, GAME_STATE.PLAYING)
  assert.equal(game.elapsedSeconds, time)
}

test('two quick hits ease only the next unseen channels, with no timer loss during pause or hatch', () => {
  const game = new Game({ random:seeded(12) })
  game.setViewport(320,0,568)
  game.start()
  game.score=40
  const first = game.obstacles[0]
  const opening = first.gapHeight
  hitAndHatch(game)
  assert.equal(game.reliefUntil,0)
  hitAndHatch(game)
  assert.equal(game.lives,1)
  assert.equal(game.reliefUntil-game.elapsedSeconds,3)
  game.pause()
  for (let i=0;i<300;i++) game.update(1/60)
  game.resume()
  assert.equal(game.reliefUntil-game.elapsedSeconds,3)
  game.advanceCloud(240,1/60)
  assert.equal(first.gapHeight,opening)
  const recovery = game.obstacles.at(-1)
  assert.equal(recovery.channelPlan.kind,CHANNEL_PATTERN.RECOVERY)
  assert.equal(recovery.gapHeight,getDifficulty(40).gapHeight+54+CONFIG.channelRecoveryGapBonus)
  assert.equal(recovery.trapId,undefined)
  game.pendingLevel='space'
  game.updateTransition(1)
  assert.equal(game.reliefUntil,0)
  assert.equal(game.earlyStruggle,false)
  game.reset()
  assert.equal(game.lastDamageTime,-Infinity)
})

test('separate hits do not trigger consecutive damage relief', () => {
  const game = new Game({random:seeded(1)})
  game.setViewport(390,0,844)
  game.start()
  game.score=90
  hitAndHatch(game)
  game.elapsedSeconds+=11
  hitAndHatch(game)
  assert.equal(game.reliefUntil,0)
  assert.equal(game.earlyStruggle,false)
})

test('finish and relief gates protect the middle without narrowing a wide entry or ending endless ice', () => {
  const bounds = { top:0, bottom:568 }
  const previous = {index:2,scoreX:480,corridor:{centerY:284}}
  for (const level of ['space','ocean','lava','ice']) {
    const gate = (points,relief=false) => createGate(previous,750,150+points,bounds,16,seeded(4),level,relief)
    assert.equal(gate(144).rest,false)
    assert.equal(gate(145).rest,level!=='ice')
    assert.ok(gate(15,true).corridor.height>=gate(15).corridor.height)
    const calm = gate(100,true)
    assert.ok(safeCorridor(calm,bounds,16))
    assert.equal(calm.corridor.height,188)
    assert.equal(calm.corridor.centerY,previous.corridor.centerY)
    const game = new Game()
    game.level=level
    game.score=700
    tryMonster(game,previous,calm)
    assert.equal(game.monsters.length,0)
  }
  const plan = createChannelPlan({},getDifficulty(145),CONFIG,()=>0,145)
  assert.equal(plan.kind,CHANNEL_PATTERN.RECOVERY)
  assert.ok(plan.forbidTrap && plan.forbidFlag && plan.forceCoins)
})
