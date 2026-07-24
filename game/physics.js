'use strict'

function updateBird(bird, deltaSeconds, gravity) {
  bird.velocityY += gravity * deltaSeconds
  bird.y += bird.velocityY * deltaSeconds
  bird.rotation = Math.max(-0.38, Math.min(1.08, bird.velocityY / 620))
}

function flap(bird, flapVelocity) {
  bird.velocityY = flapVelocity
  bird.rotation = -0.38
}

module.exports = { flap, updateBird }
