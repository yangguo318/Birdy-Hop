'use strict'

const TRAP_DEFINITIONS = Object.freeze({
  'spike-piston': Object.freeze({
    minimumScore: 8,
    warningSeconds: 0.5,
    activeSeconds: 0.35,
    cooldownSeconds: 0.95,
    cycleSeconds: 1.8,
    extension: 36,
    width: 20,
    safeGap: 96
  }),
  'electric-gate': Object.freeze({
    minimumScore: 12,
    warningSeconds: 0.5,
    activeSeconds: 1.1,
    cooldownSeconds: 0.8,
    cycleSeconds: 2.4,
    capInset: 4,
    bypassHeight: 112,
    bypassPosition: 0.58,
    minimumPillarEdge: 28,
    width: 16,
    thickness: 12,
    safeGap: 96
  }),
  windmill: Object.freeze({
    minimumScore: 18,
    warningSeconds: 0.35,
    activeSeconds: Infinity,
    cooldownSeconds: 0,
    angularSpeed: 1.4,
    radius: 20,
    safeGap: 96
  })
})

module.exports = { TRAP_DEFINITIONS }
