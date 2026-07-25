'use strict'

const GAME_STATE = Object.freeze({
  READY: 'READY',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER'
})

const CONFIG = Object.freeze({
  gravity: 1450,
  flapVelocity: -430,
  obstacleSpeed: 150,
  obstacleSpacing: 250,
  obstacleWidth: 48,
  gapHeight: 180,
  minimumGapHeight: 148,
  verticalMargin: 72,
  birdRadius: 16,
  speedStepScore: 5,
  speedStepRatio: 0.05,
  maxSpeedRatio: 1.5,
  maxDeltaSeconds: 0.034
})

module.exports = { CONFIG, GAME_STATE }
