'use strict'

const fs = require('node:fs')
const assert = require('node:assert/strict')
const { createCanvas, loadImage } = require('@napi-rs/canvas')
const Renderer = require('../game/renderer')
const GameEngine = require('../game/engine')
const { GAME_STATE } = require('../game/config')
const { stages } = require('../game/worlds')
const progress = require('../game/progress')
const { advanceGates } = require('../game/space')
const { SKIN_DEFINITIONS } = require('../game/skins')

async function renderDevice(width, height, safeTop, rightInset) {
  const canvas = createCanvas(width, height)
  const renderer = new Renderer(canvas.getContext('2d'), width, height, {
    safeTop, rightInset, safeBottom:safeTop>30 ? 34 : 0, controlY: safeTop + 19
  })
  renderer.birdSprite = await loadImage('assets/bird-flap.png')
  renderer.sprites.clouds = await loadImage('assets/landscapes/clouds.png')
  renderer.sprites.parallax = await loadImage('assets/landscapes/parallax.png')
  for (const {id} of stages) renderer.backgrounds[id] = await loadImage('assets/landscapes/'+id+'.jpg')
  for (const skin of SKIN_DEFINITIONS.slice(1)) renderer.skinSprites[skin.id] = await loadImage(skin.sprite)
  for (const folder of ['items', 'traps', 'hazards','ui']) {
    for (const name of fs.readdirSync('assets/' + folder)) {
      const id = name === 'golden-egg.png' ? 'goldenEgg' : name.split('.')[0]
      renderer.sprites[id] = await loadImage('assets/' + folder + '/' + name)
    }
  }
  return { canvas, renderer }
}

async function renderScenes(width,height,safeTop,rightInset) {
  const {canvas,renderer} = await renderDevice(width,height,safeTop,rightInset)
  const engine = new GameEngine({ bestScore: 186, totalCoins: 345, random: () => 0.52 })
  const sheet = createCanvas(width * 4, height * 5)
  const page = sheet.getContext('2d')
  let count = 0
  const ui = {
    soundEnabled: true, vibrationEnabled: true, musicEnabled: true,
    totalCoins: 345, selectedSkin: 'sky', ownedSkins: ['classic','sky'], menuTime: 0.11
  }
  function frame(name, options = {}) {
    if (name === 'loading') renderer.renderLoading(0.72,true)
    else renderer.render(engine, { ...ui, ...options })
    for (const { action, rect } of renderer.targets) {
      assert.ok(rect.x >= -1 && rect.y >= -1 && rect.x + rect.width <= width + 1 &&
        rect.y + rect.height <= height + 1, name + ' ' + action + ' ' + JSON.stringify(rect))
      if (['settings','shop','pause','sound'].includes(action)) {
        assert.ok(rect.x + rect.width <= width - rightInset, name + ' capsule')
      }
    }
    page.drawImage(canvas, count % 4 * width, Math.floor(count / 4) * height)
    count++
  }
  const ready = renderer.getLayout(GAME_STATE.READY)
  engine.setViewport(width, ready.playTop, ready.playBottom)
  frame('ready', {selectedSkin: 'watermelon'})
  frame('shop', {shopOpen:true})
  frame('settings', {settingsOpen:true})
  engine.setViewport(width, 0, height)
  engine.start()
  engine.elapsedSeconds = 95
  engine.score = 72
  engine.runCoins = 128
  engine.comboMultiplier = 2
  engine.comboRemaining = 1
  engine.activeEffects.magnetRemaining = 3
  engine.bird.rotation = -0.1
  engine.bird.y = height * 0.45
  engine.obstacles[0].x = width * 0.69
  engine.obstacles[0].styleVariant = 'leaf'
  engine.obstacles[0].gapY = height * 0.42
  engine.pickups = [0,1,2].map(i => ({type:'coin', x:width * 0.415 + i * 32, y:height * 0.45 - i * 8, radius:9}))
  frame('cloud')
  engine.state = GAME_STATE.REVIVING
  engine.reviveElapsed = 1
  frame('revive', {selectedSkin:'snow'})
  engine.state = GAME_STATE.PLAYING
  engine.pendingLevel = 'space'
  engine.score = 150
  engine.updateTransition(0.8)
  advanceGates(engine, 100)
  engine.bird.rotation = 0
  frame('space', {selectedSkin:'sunset'})
  engine.pause()
  frame('pause')
  engine.state = GAME_STATE.GAME_OVER
  frame('over')
  for (const [index,stage] of stages.slice(2).entries()) {
    engine.state = GAME_STATE.PLAYING
    engine.pendingLevel = stage.id
    engine.score = stage.mark
    engine.updateTransition(0.8)
    engine.elapsedSeconds += 0.36
    advanceGates(engine,width*0.23)
    engine.pickups = [-1,0,1].map(i => ({type:'coin',x:width*0.69+i*40,y:height/2-i*6,radius:9}))
    frame(stage.id,{selectedSkin:['bubble','bolt','snow'][index]})
  }
  engine.setViewport(width,ready.playTop,ready.playBottom)
  frame('shop-three',{shopOpen:true,shopPage:2,previewSkin:'night'})
  const demo = progress.load(null,new Date(2026,11,19))
  for (const clubTab of ['daily','badges','routes','rank']) {
    frame(clubTab,{clubTab,progress:{...demo,flights:8,runs:1,coins:12,score:9},bestScore:186})
  }
  frame('classic',{selectedSkin:'classic',menuTime:0.04,progress:demo})
  frame('loading')
  frame('shop-mid',{shopOpen:true,shopPage:1,previewSkin:'royal',randomSkin:true})
  engine.setViewport(width,0,height)
  engine.start()
  engine.state=GAME_STATE.GAME_OVER
  engine.newBest=true
  engine.score=engine.bestScore=213
  engine.pendingLevel='space'
  engine.updateTransition(0.8)
  advanceGates(engine,width*0.26)
  engine.elapsedSeconds=164
  engine.runCoins=297
  engine.totalCoins=642
  frame('record',{selectedSkin:'sunset'})
  if (width === 390) {
    const menu = createCanvas(4*width,height)
    const film = menu.getContext('2d')
    for (const [col,i] of [16,1,14,19].entries()) {
      film.drawImage(sheet,i%4*width,Math.floor(i/4)*height,width,height,col*width,0,width,height)
    }
    fs.writeFileSync('output/review/interface.png',menu.toBuffer('image/png'))
    const routes = createCanvas(3*width,height)
    engine.setViewport(width,ready.playTop,ready.playBottom)
    for (const [i,routeMark] of [0,150,600].entries()) {
      engine.bestScore=routeMark ? 150 : 0
      engine.routeMark=routeMark
      renderer.render(engine,{...ui,clubTab:'routes',bestScore:engine.bestScore,progress:{...demo,routeMark}})
      routes.getContext('2d').drawImage(canvas,i*width,0)
    }
    fs.writeFileSync('output/review/routes.png',routes.toBuffer('image/png'))
  }
  if (width === 320 || width === 390) {
    for (let k=0;k<5;k++) {
      const sample = createCanvas(4*width,height)
      sample.getContext('2d').drawImage(sheet,0,k*height,4*width,height,0,0,4*width,height)
      fs.writeFileSync('output/review/screens-'+width+'-row'+k+'.png',sample.toBuffer('image/png'))
    }
  }
  const file = 'output/review/screens-' + width + '.png'
  fs.writeFileSync(file, sheet.toBuffer('image/png'))
  console.log(width, height, count, 'scenes passed')
  if (width === 390) {
    const sample = createCanvas(width*5, height)
    const preview = sample.getContext('2d')
    for (const [col, index] of [3,5,8,9,10].entries()) {
      preview.drawImage(sheet, index % 4 * width, Math.floor(index/4) * height, width, height, col * width, 0, width, height)
    }
    fs.writeFileSync('output/review/gameplay.png', sample.toBuffer('image/png'))
  }
}

async function flock() {
  const canvas = createCanvas(960, 516)
  const ctx = canvas.getContext('2d')
  const renderer = new Renderer(ctx, 960, 516)
  renderer.birdSprite = await loadImage('assets/bird-flap.png')
  for (const skin of SKIN_DEFINITIONS.slice(1)) renderer.skinSprites[skin.id] = await loadImage(skin.sprite)
  const palette = ['#ffeca9','#ffdbc6','#cceaf9','#c4eed9','#ffd6df','#dadaff']
  const animate = process.argv.includes('--gif')
  const frames = []
  for (let f = 0; f < (animate ? 16 : 1); f++) {
    ctx.fillStyle = '#e9f7ff'
    ctx.fillRect(0,0,960,516)
    for (const [i, skin] of SKIN_DEFINITIONS.entries()) {
      const row = Math.floor(i/6)
      const x = i % 6 * 156 + 90
      const y = row * 162 + 84
      ctx.beginPath()
      ctx.roundRect(x-73,y-64,146,152,19)
      ctx.fillStyle = palette[(i+row*2) % palette.length]
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(x,y+43,35,5,0,0,Math.PI*2)
      ctx.fillStyle = '#26153514'
      ctx.fill()
      const phase = animate ? (f + (i % 6) * 2 + row * 3) % 16 : 1
      const offset = animate ? Math.sin(phase * Math.PI / 8) * 6 : 0
      renderer.menuTime=phase*0.96/16
      renderer.drawBird({ x, y:y-offset, rotation:0 }, phase * 0.08 + 0.01, 0, GAME_STATE.READY, 1.62, skin.id)
      ctx.fillStyle = '#241f38'
      ctx.font = 'bold 17px "Microsoft YaHei", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(skin.name, x, y+71)
    }
    if (f === 0) fs.writeFileSync('output/review/flock.png', canvas.toBuffer('image/png'))
    if (animate) frames.push(canvas.toBuffer('image/png'))
  }
  if (animate) {
    require('node:child_process').execFileSync('ffmpeg', ['-v','error','-y','-framerate','50/3',
      '-f','image2pipe','-vcodec','png','-i','pipe:0','-filter_complex',
      'split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
      '-loop','0','output/review/flock.gif'], { input:Buffer.concat(frames) })
  }
}

async function review() {
  fs.mkdirSync('output/review', {recursive:true})
  await flock()
  for (const dimensions of [[320,568,20,103],[375,667,20,108],[390,844,47,113],[430,932,59,113]]) {
    await renderScenes(...dimensions)
  }
}
module.exports = { renderDevice }
if (require.main === module) review().catch(error => { console.error(error); process.exitCode = 1 })
