'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Game = require('../game/engine')
const { GAME_STATE, CONFIG } = require('../game/config')
const { createGate, safeCorridor } = require('../game/space')
const { createChannelPlan, CHANNEL_PATTERN } = require('../game/channel-patterns')
const { getDifficulty } = require('../game/difficulty')
const { tryMonster } = require('../game/monsters')
const { seeded } = require('../tools/balance')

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
