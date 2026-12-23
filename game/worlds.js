'use strict'

const stages = [
  { id:'cloud', title:'云端草原', mark:0, hint:'轻点拍翅，穿过云间的空隙', accent:'#167951' },
  { id:'space', title:'星环轨道', mark:150, hint:'穿过陨石群，沿着金币飞行', accent:'#7042af', hazard:'meteor' },
  { id:'ocean', title:'珊瑚深海', mark:300, hint:'水母随潮汐起伏，留意洋流', accent:'#116d92', hazard:'jellyfish' },
  { id:'lava', title:'熔岩峡谷', mark:450, hint:'火球交替喷发，靠近中线', accent:'#bd432c', hazard:'fireball' },
  { id:'ice', title:'极光冰原', mark:600, hint:'雪暴会加速，躲开浮冰', accent:'#385baa', hazard:'icicle' }
]
const worlds = {}
stages.forEach((stage,index) => {
  worlds[stage.id] = { ...stage, number:index+1, next:stages[index+1] }
})

// A legacy best came from a continuous run starting in the meadow.
function unlockedMark(best, saved) {
  const record = Number.isSafeInteger(best) ? best : 0
  let mark = 0
  for (const stage of stages) {
    if (stage.mark <= record || stage.mark === saved) mark = stage.mark
  }
  return mark
}

function storm(t) {
  const phase = t % 9
  return Math.min(1, Math.max(0, Math.min(phase - 4, 9 - phase)))
}

function current(level,t) {
  // Snow varies the vertical force during each gust. The speed
  // and angle of the flakes in glacier() track this same envelope.
  if (level === 'ice') return 1 + 0.18*storm(t)*Math.sin(2.2*t)
  return level === 'ocean' ? 0.95 + 0.085 * Math.sin(1.7*t) : 1
}

// Displacement is always away from the guaranteed clear strip.
function moveHazards(gate,level,t) {
  if (level === 'space') return
  for (const rock of gate.meteors) {
    if (rock.anchorY == null) rock.anchorY = rock.y
    const side = Math.sign(rock.anchorY - gate.corridor.centerY)
    const phase = gate.index*1.7 + (side < 0 ? Math.PI : 0)
    let distance
    if (level === 'ocean') distance = 8 + 8*Math.sin(2.6*t+phase)
    if (level === 'lava') distance = 36*Math.pow(0.5 + 0.5*Math.cos(3.3*t+phase),2)
    if (level === 'ice') distance = 9 + 9*Math.sin(1.4*t+phase)
    rock.y = rock.anchorY + side*distance
  }
}

module.exports = { stages, worlds, unlockedMark, storm, current, moveHazards }
