'use strict'

const FLAP_ROTATION = -0.38

function updateBird(bird, deltaSeconds, gravity) {
  bird.velocityY += gravity * deltaSeconds
  bird.y += bird.velocityY * deltaSeconds
  bird.rotation = Math.max(FLAP_ROTATION, Math.min(1.08, bird.velocityY / 620))
}

function flap(bird, flapVelocity) {
  bird.velocityY = flapVelocity
  bird.rotation = FLAP_ROTATION
}

module.exports = { FLAP_ROTATION, flap, updateBird }
