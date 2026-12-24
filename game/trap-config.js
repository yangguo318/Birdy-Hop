'use strict'

const TRAP_DEFINITIONS = Object.freeze({
  'spike-piston': Object.freeze({
    minimumScore: 20,
    warningSeconds: 0.5,
    activeSeconds: 0.35,
    cooldownSeconds: 0.95,
    cycleSeconds: 1.8,
    extension: 36,
    width: 20,
    safeGap: 96
  }),
  'electric-gate': Object.freeze({
    minimumScore: 30,
    warningSeconds: 0.72,
    activeSeconds: 0.86,
    cooldownSeconds: 0.82,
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
    minimumScore: 45,
    warningSeconds: 0.56,
    activeSeconds: Infinity,
    cooldownSeconds: 0,
    angularSpeed: 1.4,
    radius: 20,
    safeGap: 96
  }),
  'headwind-cloud': Object.freeze({
    minimumScore: 60,
    warningSeconds: 0.65,
    activeSeconds: 1.35,
    cooldownSeconds: 1.1,
    cycleSeconds: 3.1,
    radius: 52,
    gravityMultiplier: 1.32,
    safeGap: 100,
    effectOnly: true
  }),
  'falling-boulder': Object.freeze({
    minimumScore: 75,
    warningSeconds: 0.75,
    activeSeconds: 0.7,
    cooldownSeconds: 0.85,
    cycleSeconds: 2.3,
    radius: 24,
    fallSeconds: 0.42,
    impactInset: 30,
    safeGap: 108
  }),
  'pendulum-ball': Object.freeze({
    minimumScore: 90,
    warningSeconds: 0.65,
    activeSeconds: Infinity,
    cooldownSeconds: 0,
    angularSpeed: 2.1,
    radius: 23,
    swingAmplitude: 43,
    ropeLength: 63,
    safeGap: 112
  })
})

module.exports = { TRAP_DEFINITIONS }
