'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('../game/engine')
const { GAME_STATE } = require('../game/config')
const { stages, moveHazards, storm, current } = require('../game/worlds')
const { createGate, safeCorridor, SPACE } = require('../game/space')
const { seeded, pilot } = require('../tools/balance')

test('one run visits all five stages, with pausable transitions and fresh gates', () => {
  const history = []
  const e = new Game({ random:seeded(52), onStage:id => history.push(id) })
  e.setViewport(320,0,568)
  e.start()
  e.runCoins = 28
  for (const stage of stages.slice(1)) {
    e.score = stage.mark-1
    const old = e.meteorGates
    const gate = old[0]
    if (gate) gate.scoreX = e.bird.x
    else e.obstacles[0].x = e.bird.x-e.obstacles[0].width
    e.update(1/60)
    assert.equal(e.pendingLevel,stage.id)
    e.update(1/60)
    e.pause()
    const time = e.transitionRemaining
    e.update(1)
    assert.equal(time,e.transitionRemaining)
    e.resume()
    for (let i=0;i<47;i++) e.update(1/60)
    assert.equal(e.level,stage.id)
    assert.equal(e.score,stage.mark)
    assert.equal(e.runCoins,28)
    assert.notEqual(old,e.meteorGates)
    assert.ok(e.meteorGates.length >= 2)
    assert.equal(e.obstacles.length,0)
  }
  assert.deepEqual(history,stages.slice(1).flatMap(stage=>['transition',stage.id]))
  e.reset()
  assert.equal(e.level,'cloud')
})

test('each checkpoint requires clearing the preceding stage and survives replays', () => {
  const unlocked=[]
  for (const [i,stage] of stages.entries()) {
    const e=new Game({routeMark:stage.mark,onUnlock:m=>unlocked.push(m)})
    e.setViewport(390,0,844)
    assert.equal(e.startRoute('unknown'),false)
    for (const locked of stages.slice(i+1)) assert.equal(e.startRoute(locked.id),false)
    assert.ok(e.startRoute(stage.id))
    e.addScoreBonus(149)
    assert.equal(e.pendingLevel,null)
    assert.equal(e.routeMark,stage.mark)
    e.addScoreBonus(1)
    const next=stages[i+1]
    if (!next) {
      assert.equal(e.pendingLevel,null)
      continue
    }
    assert.equal(e.pendingLevel,next.id)
    e.updateTransition(SPACE.transition)
    assert.equal(e.level,next.id)
    assert.equal(e.runScore,150)
    e.reset()
    assert.ok(e.startRoute('cloud'))
    e.addScoreBonus(150)
    assert.equal(e.routeMark,next.mark)
  }
  assert.deepEqual(unlocked,[150,300,450,600])
})

test('a tap-only pilot can unlock all routes across separate runs without a high score',()=>{
  let saved=0
  for (const [i,{id}] of stages.entries()) {
    const next=stages[i+1]
    let e
    for (const seed of [0,1]) {
      e=new Game({random:seeded(seed),routeMark:saved,onUnlock:mark=>{saved=mark}})
      e.setViewport(390,0,844)
      assert.ok(e.startRoute(id))
      assert.equal(e.runScore,0)
      if (!next) return
      assert.equal(e.canStartRoute(next.id),false)
      for (let tick=0;tick<24000 && e.lives>0 && e.level===id;tick++) {
        if (tick%4===0) pilot(e,0)
        e.update(1/60)
      }
      if (e.level===next.id) break
      assert.equal(e.lives,0)
      assert.equal(saved,stages[i].mark)
      assert.equal(e.canStartRoute(next.id),false)
    }
    assert.equal(e.level,next.id)
    assert.equal(saved,next.mark)
    assert.equal(e.runScore,150)
  }
})

test('old records recover only completed stages and invalid checkpoints do not grant access',()=>{
  for (const {id,mark} of stages.slice(1)) {
    assert.equal(new Game({bestScore:mark-1}).canStartRoute(id),false)
    assert.equal(new Game({bestScore:mark}).canStartRoute(id),true)
  }
  for (const invalid of [-1,999,'600',true,{},Infinity]) {
    assert.equal(new Game({routeMark:invalid}).routeMark,0)
  }
})

test('moving hazards preserve the guaranteed flight path across sizes, phases and tiers', () => {
  for (const {id} of stages.slice(1)) {
    for (const bottom of [568,667,844,932]) {
      const random = seeded(bottom)
      const bounds = {top:0,bottom}
      let previous
      for (let n=0;n<180;n++) {
        const gate = createGate(previous,340,150+n,bounds,16,random,id)
        if (previous) assert.ok(Math.abs(gate.corridor.centerY-previous.corridor.centerY)<=SPACE.maxShift)
        for (let f=0;f<180;f++) {
          moveHazards(gate,id,f/60)
          assert.ok(safeCorridor(gate,bounds,16))
        }
        previous = gate
      }
    }
  }
  assert.ok(storm(6)>storm(2))
  assert.equal(current('ice',2),1)
  assert.notEqual(current('ice',6),1)
  assert.ok(current('ocean',0)!==current('ocean',1))
})

test('route damage reports stage hazards and awards only earned points and coins', () => {
  for (const stage of stages.slice(1)) {
    const hits = []
    const e = new Game({routeMark:stage.mark,bestScore:10,totalCoins:9,onDamage:r=>hits.push(r.cause)})
    e.setViewport(390,0,844)
    assert.ok(e.startRoute(stage.id))
    assert.equal(e.runScore,0)
    e.addScoreBonus(14)
    e.runCoins = 40
    assert.equal(e.settleRunCoins().addedCoins,40)
    e.lives = 1
    Object.assign(e.bird, {x:e.meteorGates[0].meteors[0].x,y:e.meteorGates[0].meteors[0].y})
    e.update(1/60)
    assert.equal(e.state,GAME_STATE.GAME_OVER)
    assert.deepEqual(hits,[stage.hazard])
    assert.equal(e.bestScore,14)
    assert.equal(e.totalCoins,49)
    e.reset()
    assert.equal(e.runScore,0)
    assert.equal(e.routeMark,stage.mark)
  }
})
