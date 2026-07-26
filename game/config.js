'use strict'

const GAME_STATE = Object.freeze({
  READY: 'READY',
  PLAYING: 'PLAYING',
  REVIVING: 'REVIVING',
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
  initialLives: 3,
  reviveDuration: 1.55,
  leafObstacleScore: 5,
  patchObstacleScore: 10,
  flagObstacleScore: 20,
  speedStepScore: 5,
  speedStepRatio: 0.05,
  maxSpeedRatio: 1.5,
  maxDeltaSeconds: 0.034
})

module.exports = { CONFIG, GAME_STATE }
