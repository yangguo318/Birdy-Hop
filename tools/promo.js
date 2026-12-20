'use strict'

const fs = require('node:fs')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const {createCanvas} = require('@napi-rs/canvas')
const {renderDevice} = require('./review')
const {seeded} = require('./balance')
const Game = require('../game/engine')
const {stages} = require('../game/worlds')
const {label,box,ink} = require('../game/ui-kit')
const {SKIN_DEFINITIONS} = require('../game/skins')
const card = require('../game/share-card')
const {skyport} = require('../game/scenery')

const w = 360, h = 640
const output = 'output/review/'
async function promo() {
  fs.mkdirSync(output,{recursive:true})
  const {renderer} = await renderDevice(w,h,18,0)
  const canvas = createCanvas(2*w,2*h)
  const ctx = canvas.getContext('2d')
  ctx.scale(2,2)
  renderer.ctx = ctx
  renderer.flock = require('../game/plumage')(ctx)
  const engine = new Game({bestScore:687,random:seeded(187)})
  engine.level = 'space'
  engine.score = 185
  card({
    engine,renderer,runSkin:'sunset',
    platform:{createCanvas:()=>{
      const poster = createCanvas(750,600)
      poster.toTempFilePathSync = () => fs.writeFileSync(output+'score-card.png',poster.toBuffer('image/png'))
      return poster
    }}
  })
  const processVideo = spawn('ffmpeg',[
    '-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','720x1280','-r','30','-i','pipe:0',
    '-i','assets/audio/bgm-main.mp3','-t','20','-af','afade=t=in:st=0:d=0.35,afade=t=out:st=18.8:d=1.2',
    '-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-crf','18','-c:a','aac','-b:a','112k',
    '-movflags','+faststart',output+'birdy-hop.mp4'
  ],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const result = once(processVideo,'close')
  const skins = ['watermelon','night','sailor','bolt','snow']
  function slide(f,duration) {
    const pct = Math.max(0,1-Math.min(f,duration-1-f)/7)
    if (!pct) return
    ctx.fillStyle = '#ffce50'
    ctx.fillRect(0,f<7 ? 0 : h*(1-pct*pct),w,h*pct*pct)
  }
  for (let frame=0;frame<600;frame++) {
    const t = frame/30
    if (frame<60) {
      if (frame===0) engine.setViewport(w,168,h-15)
      renderer.render(engine,{selectedSkin:'sky',menuTime:t,soundEnabled:true})
      slide(frame,60)
    } else if (frame<510) {
      const index = Math.floor((frame-60)/90)
      const f = (frame-60)%90
      const stage = stages[index]
      if (!f) {
        engine.random = seeded(72+index)
        engine.setViewport(w,0,h)
        engine.startPractice(stage.id)
      }
      for (let step=0;step<2;step++) {
        const target = engine.obstacles.find(o=>o.x+o.width>engine.bird.x-12) ||
          engine.meteorGates.find(g=>g.scoreX>engine.bird.x-44)
        const center = target ? (target.corridor ? target.corridor.centerY : target.gapY) : h/2
        if (engine.bird.velocityY>=0 && engine.bird.y>center+25) engine.tap()
        engine.update(1/60)
      }
      renderer.render(engine,{selectedSkin:skins[index],soundEnabled:true})
      const y = h-104+Math.max(0,1-f/14)**2*106
      box(ctx,26,y,308,77,18,'#f3fcff',ink,2.5)
      box(ctx,39,y+14,49,49,11,stage.accent,null)
      label(ctx,'0'+(index+1),64,y+39,20,'white')
      label(ctx,stage.title,103,y+26,19,stage.accent,'left')
      label(ctx,stage.hint,103,y+52,14,'#302140','left',211)
      slide(f,90)
    } else {
      skyport(ctx,renderer.sprites,w,h,t)
      ctx.drawImage(renderer.sprites.title,103,2,154,81)
      label(ctx,'收集 18 款小鸟，探索 5 条航线',180,99,18,'white','center',325,ink,3.5)
      renderer.menuTime = t
      for (const [i,skin] of SKIN_DEFINITIONS.entries()) {
        const x = 72+i%3*108, y = 157+Math.floor(i/3)*76
        const age = (frame-510-i*0.6)/30
        const k = Math.min(1,Math.max(0,age*4))
        box(ctx,x-49,y-34,98,68,12,['#ffd7c4','#c9ecde','#d7dcff'][(i+Math.floor(i/3))%3],ink,1.5)
        renderer.drawBird({x,y:y+4*Math.sin(6*age),rotation:0},Math.max(0,age)%0.72,0,'READY',1.08*k,skin.id)
      }
      label(ctx,'轻点拍翅，下一站见！',180,608,19,ink)
      slide(frame-510,90)
    }
    if (!processVideo.stdin.write(canvas.data())) await once(processVideo.stdin,'drain')
  }
  processVideo.stdin.end()
  const [code] = await result
  if (code) throw Error('Video generation failed: '+code)
}
promo().catch(error => {console.error(error);process.exitCode=1})
