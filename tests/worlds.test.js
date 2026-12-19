'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('../game/engine')
const { GAME_STATE } = require('../game/config')
const { stages, moveHazards, storm, current } = require('../game/worlds')
const { createGate, safeCorridor, SPACE } = require('../game/space')
const { seeded } = require('../tools/balance')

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

test('practice damage reports stage hazards but never changes coin or score records', () => {
  for (const stage of stages.slice(1)) {
    const hits = []
    const e = new Game({bestScore:10,totalCoins:9,onDamage:r=>hits.push(r.cause)})
    e.setViewport(390,0,844)
    e.startPractice(stage.id)
    e.runCoins = 40
    assert.equal(e.settleRunCoins().addedCoins,0)
    e.lives = 1
    Object.assign(e.bird, {x:e.meteorGates[0].meteors[0].x,y:e.meteorGates[0].meteors[0].y})
    e.update(1/60)
    assert.equal(e.state,GAME_STATE.GAME_OVER)
    assert.deepEqual(hits,[stage.hazard])
    assert.equal(e.bestScore,10)
    assert.equal(e.totalCoins,9)
    e.reset()
    assert.equal(e.practice,false)
  }
})
