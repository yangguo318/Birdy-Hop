'use strict'

const TAU = Math.PI * 2
const { box, oval, gradient, path } = require('./ui-kit')

function sails(c,x,y,k,t) {
  c.save()
  c.translate(x,y)
  c.scale(0.87*k,k)
  c.rotate(0.72+1.28*t)
  for (let i=0;i<4;i++) {
    c.rotate(Math.PI/2)
    path(c,[0,0,0,-43],null,'#a45527',1.9)
    path(c,[0,-12,7,-16,10,-41,0,-41],'#fff4ca','#c17941',0.95)
    for (let j=0;j<3;j++) path(c,[0,-21-j*7,8+j,-21-j*7],null,'#e7b476',0.8)
  }
  oval(c,0,0,4.6,4.6,'#d4863d','#8d4629',1.2)
  oval(c,-0.5,0,1.8,1.8,'#ffecaa')
  c.restore()
}

// Keep the tower and the waterfall attached to the painted 400 x 800 lobby.
function skyport(c,art,w,h,t) {
  c.save()
  c.scale(w/400,h/800)
  c.drawImage(art.archipelago,0,0,400,800)
  sails(c,371.52,386.79,0.9,t)
  const beam=Math.max(0,Math.cos(t*2))
  glow(c,29,405,9+beam*21,'#fff791e0','#ffca3300')
  sparkle(c,29,405,3+beam*7,'white')
  c.fillStyle='#f3ffffb5'
  for (let i=0;i<13;i++) {
    const f=(t*0.94+i*0.31)%1
    c.fillRect(51+(i*7)%15,514+102*f*f,1,3+11*f)
  }
  if (art.clouds) {
    c.globalAlpha*=0.65
    for (const [start,y,size,speed,row] of [[38,106,168,14,0],[342,287,158,25,1],[172,546,206,32,0]]) {
      const x=400-(t*speed+start)%(400+size)
      c.drawImage(art.clouds,0,72*row,216,72,x,y+4*Math.sin(t+y),size,size/3)
    }
  }
  c.restore()
}

function balloon(c,x,y,k) {
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  c.lineWidth=1.5
  c.strokeStyle='#935d5d'
  c.beginPath()
  c.moveTo(-9,19)
  c.lineTo(-5,32)
  c.lineTo(6,32)
  c.lineTo(9,19)
  c.stroke()
  box(c,-6,30,12,8,2,'#da7340','#985666',1)
  box(c,-7,29,14,3,1,'#ffcc60')
  oval(c,0,0,20,23,gradient(c,-23,46,'#ffb26b','#ff6752','#cb3853'))
  oval(c,0,0,13,23,'#fff6bb')
  oval(c,0,0,6,23,'#ff7151')
  box(c,-6,21,12,4,2,'#f19036')
  oval(c,-11,-12,5,2,'#ffffff9e',null,0,-0.85)
  c.restore()
}

function disc(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()
}

function glow(ctx, x, y, r, center, outer) {
  const paint = ctx.createRadialGradient(x, y, 0, x, y, r)
  paint.addColorStop(0, center)
  paint.addColorStop(1, outer)
  ctx.fillStyle = paint
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function sparkle(ctx, x, y, r, color) {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x + r * 0.1, y, x + r * 0.76, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r * 0.76, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fillStyle = color
  ctx.fill()
}

function sky(ctx, field, t, ready) {
  const { x, y, width: w, height: h } = field
  ctx.save()
  ctx.translate(x, y)
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#46b5ed')
  bg.addColorStop(0.52, '#8ce3f0')
  bg.addColorStop(0.85, '#fff0bd')
  bg.addColorStop(1, '#ffcca1')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const sx = w * 0.79, sy = h * 0.24
  glow(ctx, sx, sy, w * 0.44, '#fff8ca97', '#fff5c000')
  disc(ctx, sx, sy, w * 0.095, '#fff8cd78')
  disc(ctx, sx, sy, w * 0.079, '#fff7bc')
  for (let layer = 0; layer < 3; layer++) {
    const unit = w * [0.42, 0.34, 0.24][layer]
    const base = h * [0.84, 0.91, 0.965][layer]
    const offset = (t * (layer + 1) * 3.2) % (unit * 4)
    ctx.fillStyle = ['#93cee1', '#69bcc7', '#4aaab0'][layer]
    ctx.beginPath()
    ctx.moveTo(-unit, h)
    for (let i = -1; i < 12; i++) {
      const left = i * unit - offset
      const peak = base - h * [0.07, 0.13, 0.045, 0.1][(i + layer + 4) % 4]
      ctx.lineTo(left, base)
      ctx.bezierCurveTo(left + unit * 0.3, peak, left + unit * 0.64, peak, left + unit, base)
    }
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fill()
  }
  if (ready) {
    // A striped balloon well behind the start button.
    ctx.translate(w * 0.18, h * 0.64 + 5 * Math.sin(t))
    ctx.scale(w / 360, w / 360)
    ctx.strokeStyle = '#89605a'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-10, 12)
    ctx.lineTo(-5, 32)
    ctx.lineTo(5, 32)
    ctx.lineTo(10, 12)
    ctx.stroke()
    ctx.fillStyle = '#ba7353'
    ctx.fillRect(-6, 29, 12, 8)
    disc(ctx, 0, -2, 21, '#f17b67')
    ctx.beginPath()
    ctx.ellipse(0, -2, 10, 21, 0, 0, TAU)
    ctx.fillStyle = '#ffebac'
    ctx.fill()
  }
  ctx.restore()
}

function planet(ctx, x, y, radius) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.32)
  ctx.scale(radius / 52, radius / 52)
  const ring = (start, end) => {
    ctx.beginPath()
    ctx.ellipse(0, 0, 84, 15, 0, start, end)
    ctx.strokeStyle = '#ffd9ab'
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(0, 0, 92, 18, 0, start, end)
    ctx.strokeStyle = '#ff9c89'
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
  ring(Math.PI, TAU)
  const p = ctx.createLinearGradient(-34, -46, 26, 46)
  p.addColorStop(0, '#ffcc8f')
  p.addColorStop(0.45, '#ef779e')
  p.addColorStop(1, '#6347a7')
  disc(ctx, 0, 0, 52, p)
  ctx.save()
  ctx.clip()
  ctx.fillStyle = '#ffe8ce52'
  ctx.fillRect(-55, -29, 110, 7)
  ctx.fillRect(-55, -18, 110, 2)
  ctx.fillRect(-55, 27, 110, 5)
  ctx.restore()
  ring(0, Math.PI)
  ctx.restore()
}

function cosmos(ctx, w, h, t, stars) {
  ctx.save()
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#0c1239')
  sky.addColorStop(0.46, '#252760')
  sky.addColorStop(1, '#101536')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  glow(ctx, w * 0.87, h * 0.23, w * 0.8, '#8343af99', '#7c39bf00')
  glow(ctx, 0, h * 0.65, w * 0.83, '#176bb584', '#487fec00')
  for (let i = 0; i < stars.length; i++) {
    const star = stars[i]
    const x = (star.x * w - t * (1 + i % 4) * 2 % w + w) % w
    const y = star.y * h
    if (i % 11 === 0) sparkle(ctx, x, y, 3 + 1.3 * Math.sin(t * 1.8 + i), '#ffecc2')
    else {
      ctx.fillStyle = i % 3 === 0 ? '#f9f4e9aa' : '#b3e0ff80'
      const r = 0.8 + i % 4 * 0.32
      ctx.fillRect(x, y, r, r)
    }
  }
  planet(ctx, w * 0.77 + Math.sin(t * 0.07) * 10, h * 0.236, Math.min(w * 0.114, h * 0.066))
  const horizon = ctx.createLinearGradient(0, h * 0.86, 0, h)
  horizon.addColorStop(0, '#91edff')
  horizon.addColorStop(0.18, '#337ad6')
  horizon.addColorStop(1, '#342f87')
  ctx.beginPath()
  ctx.moveTo(0, h * 0.87)
  ctx.quadraticCurveTo(w * 0.66, h * 0.84, w * 1.12, h)
  ctx.lineTo(0, h)
  ctx.fillStyle = horizon
  ctx.fill()
  ctx.strokeStyle = '#a2f3ff'
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.restore()
}

// Drawn on a unit rock of radius 48, also used by the offline sprite baker.
function rockArt(ctx, variant) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    const radius = 46 + 2 * Math.sin(i * 7.5 + variant)
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
    if (!i) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fillStyle = ['#be6d51', '#9e605e', '#c67f56'][variant]
  ctx.fill()
  ctx.lineWidth = 5
  ctx.strokeStyle = '#211932'
  ctx.stroke()
  ctx.clip()
  disc(ctx, -11, -17, 49, ['#e89863', '#d68b70', '#f7a561'][variant])
  ctx.beginPath()
  ctx.moveTo(-48, 9)
  ctx.lineTo(-21, -27)
  ctx.lineTo(8, -34)
  ctx.lineTo(39, -24)
  ctx.lineTo(-22, -63)
  ctx.fillStyle = '#ffdc90'
  ctx.fill()
  for (const [x,y,r] of [[-15,-10,13],[17,9,9],[-9,24,6],[16,-21,5]]) {
    disc(ctx, x, y+2, r+1, '#ffca89')
    disc(ctx, x, y, r, '#734354')
    disc(ctx, x+1, y+2, r * 0.77, '#a65b4d')
  }
  ctx.restore()
}

function rocks(ctx, gates, sprites, t, w) {
  for (const gate of gates) {
    for (const rock of gate.meteors) {
      if (rock.x - rock.radius > w) continue
      ctx.save()
      ctx.translate(rock.x, rock.y)
      ctx.rotate(rock.variant * 1.8 + (gate.index <= 2 ? 0 : t * 0.25))
      ctx.scale(rock.radius / 48, rock.radius / 48)
      const image = sprites['meteor-' + rock.variant]
      if (image) ctx.drawImage(image, -52, -52, 104, 104)
      else rockArt(ctx, rock.variant)
      ctx.restore()
    }
  }
}

module.exports = { sky, sparkle, cosmos, rocks, rockArt, balloon, glow, sails, skyport }
