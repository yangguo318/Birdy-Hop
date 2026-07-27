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
  maximumObstacleSpeed: 200,
  obstacleSpacing: 250,
  obstacleWidth: 48,
  gapHeight: 180,
  minimumGapHeight: 160,
  verticalMargin: 72,
  flagGapBonus: 8,
  flagSafeVerticalMargin: 24,
  flagMaxGapShift: 90,
  coinRadius: 9,
  coinRouteMinCount: 3,
  coinRouteMaxCount: 5,
  coinRouteEdgePadding: 38,
  coinCollectDuration: 0.32,
  itemRadius: 12,
  itemCollectDuration: 0.42,
  magnetUnlockScore: 10,
  magnetDuration: 5,
  magnetRange: 138,
  magnetPullSpeed: 520,
  birdRadius: 16,
  initialLives: 3,
  reviveDuration: 1.55,
  leafObstacleScore: 5,
  patchObstacleScore: 10,
  flagObstacleScore: 20,
  maxDeltaSeconds: 0.034
})

module.exports = { CONFIG, GAME_STATE }
