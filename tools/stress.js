'use strict'

const assert = require('node:assert/strict')
const {performance} = require('node:perf_hooks')
const Game = require('../game/engine')
const {stages} = require('../game/worlds')
const {renderDevice} = require('./review')
const {seeded} = require('./balance')
const {GAME_STATE} = require('../game/config')

async function stress() {
  if (!global.gc) throw new Error('Run with node --expose-gc')
  const {renderer,canvas} = await renderDevice(390,844,47,113)
  const e = new Game({routeMark:600,random:seeded(331)})
  const heap = () => {
    global.gc()
    return +(process.memoryUsage().heapUsed/1048576).toFixed(2)
  }
  let before
  const times = []
  const ui = {selectedSkin:'sunset',soundEnabled:false}
  for (let i=-5;i<50;i++) {
    if (!i) before = heap()
    e.setViewport(390,0,844)
    e.startRoute(stages[(i+5)%5].id)
    for (let frame=0;frame<72;frame++) {
      if (frame === 30) {
        e.pause()
        const frozen = e.elapsedSeconds
        e.update(1)
        renderer.render(e,ui)
        assert.equal(e.elapsedSeconds,frozen)
        e.resume()
      }
      const start = performance.now()
      if (e.bird.velocityY>0 && e.bird.y>415) e.tap()
      e.update(1/60)
      renderer.render(e,ui)
      // Force the software canvas to flush each frame.
      canvas.getContext('2d').getImageData(0,0,1,1)
      if (i>=0) times.push(performance.now()-start)
      assert.ok(e.meteorGates.length <= 5 && e.obstacles.length <= 5)
    }
    assert.equal(e.state,GAME_STATE.PLAYING)
    e.setViewport(390,208,820)
    assert.equal(e.meteorGates.length,0)
    assert.equal(e.totalCoins,0)
    renderer.render(e,ui)
    assert.ok(renderer.targets.length<12)
  }
  times.sort((a,b)=>a-b)
  console.log({rounds:50,frames:times.length,medianMs:+times[1800].toFixed(2),
    p95Ms:+times[3420].toFixed(2),heapBeforeMiB:before,heapAfterMiB:heap()})
}
stress().catch(error => {console.error(error);process.exitCode=1})
