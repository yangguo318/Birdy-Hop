'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const {createCanvas} = require('@napi-rs/canvas')
const Progress = require('../game/progress')
const Runtime = require('../game/wechat-runtime')
const { GAME_STATE } = require('../game/config')

const date = day => new Date(2026,10,day,23,55)
test('seven-day streak wraps, a missed day resets, duplicate or backdated claims fail', () => {
  let p = Progress.load('{',date(1))
  assert.equal(Progress.claim(p,0,1,'gold',false,date(1)),null)
  for (let i=1;i<=8;i++) {
    const result = Progress.claim(p,0,1,'check',false,date(i))
    assert.equal(result.reward, i === 7 ? 40 : 10+2*((i-1)%7))
    p = result.data
    assert.equal(Progress.claim(p,0,1,'check',false,date(i)),null)
    assert.equal(Progress.claim(p,0,1,'check',false,date(i-1)),null)
  }
  assert.equal(Progress.claim(p,0,1,'check',false,date(10)).reward,10)
})

test('daily progress resets but collected achievements survive across restarts', () => {
  let p = Progress.record(null,{score:100,runCoins:56},date(1))
  p.routeMark=150
  assert.deepEqual([p.runs,p.score,p.coins],[1,100,56])
  p = Progress.claim(p,100,1,'first',true,date(1)).data
  assert.equal(Progress.claim(p,100,1,'first',true,date(2)),null)
  p = Progress.load(JSON.stringify(p),date(2))
  assert.deepEqual([p.runs,p.score,p.coins,p.flights],[0,0,0,1])
  assert.ok(Progress.claim(p,150,1,'orbit',true,date(2)))
  assert.ok(Progress.claim(p,0,1,'orbit',true,date(2)))
  assert.equal(Progress.claim({...p,routeMark:0},149,1,'orbit',true,date(2)),null)
})

function game(storage = new Map()) {
  const touch = {}
  const platform = {
    getWindowInfo:()=>({windowWidth:320,windowHeight:568,pixelRatio:1}),
    createCanvas:()=>createCanvas(320,568),
    onTouchStart:fn=>{touch.handler=fn},
    getStorageSync:k=>storage.get(k),
    setStorageSync:(k,v)=>storage.set(k,v)
  }
  let frame, time = 0
  const runtime = new Runtime(platform,{requestAnimationFrame:fn=>{frame=fn}})
  runtime.start()
  runtime.loading = false
  const tick = () => frame(time+=17)
  function tap(action) {
    const rect = runtime.renderer.getTarget(action)
    assert.ok(rect,action)
    touch.handler({changedTouches:[{clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2}]})
    tick()
  }
  tick()
  return {runtime,tap,tick,storage,platform}
}
test('real coordinate taps claim once, preview without buying and keep random skin across a revive', () => {
  const {runtime:r,tap,tick,storage} = game()
  tap('club:daily')
  tap('claim:check')
  assert.equal(r.engine.totalCoins,10)
  assert.equal(r.renderer.getTarget('claim:check'),null)
  assert.equal(storage.get(Runtime.STORAGE_KEYS.totalCoins),10)
  tap('club-close')
  tap('shop')
  tap('preview:sky')
  assert.equal(r.previewSkin,'sky')
  assert.equal(r.selectedSkin,'classic')
  tap('skin-buy:sky')
  assert.equal(r.engine.totalCoins,10)
  r.engine.totalCoins = 50
  tick()
  tap('skin-buy:sky')
  tap('random-skin')
  assert.equal(storage.get(Runtime.STORAGE_KEYS.randomSkin),true)
  tap('shop-close')
  tap('start')
  const id = r.runSkin
  assert.ok(['sky','classic'].includes(id))
  r.engine.bird.y = -12
  tick()
  assert.equal(r.engine.state,GAME_STATE.REVIVING)
  for (let i=0;i<94;i++) tick()
  assert.equal(r.runSkin,id)
  assert.equal(r.selectedSkin,'sky')
})

test('only meadow starts fresh and clearing it persists before the transition or settlement', () => {
  const {runtime:r,tap,tick,storage} = game()
  tap('club:routes')
  assert.equal(r.renderer.getTarget('route:space'),null)
  for (const action of ['practice:ice','route:space','route:ice','route:bad']) {
    r.handleClubAction(action)
    assert.equal(r.clubTab,'routes')
    assert.equal(r.engine.state,GAME_STATE.READY)
  }
  tap('route:cloud')
  r.engine.score=149
  const first=r.engine.obstacles[0]
  first.gapY=r.engine.bird.y
  first.x=r.engine.bird.x-first.width
  tick()
  assert.equal(r.engine.pendingLevel,'space')
  assert.equal(storage.get(Runtime.STORAGE_KEYS.progress).routeMark,150)
  assert.equal(storage.get(Runtime.STORAGE_KEYS.bestScore),undefined)
  const restored=game(storage)
  restored.tap('club:routes')
  assert.equal(restored.runtime.renderer.getTarget('route:ocean'),null)
  restored.tap('route:space')
  assert.equal(restored.runtime.engine.level,'space')
  assert.equal(restored.runtime.engine.runScore,0)
})

test('legacy records unlock routes, earned scores and coins settle once across pause and replay', () => {
  const {runtime:r,tap,tick,storage} = game(new Map([[Runtime.STORAGE_KEYS.bestScore,186]]))
  tap('club:routes')
  assert.equal(r.renderer.getTarget('route:ocean'),null)
  tap('route:space')
  assert.equal(r.engine.level,'space')
  r.engine.addScoreBonus(17)
  assert.equal(r.getSharePayload().title,'I scored 17 in Birdy Hop!')
  r.engine.runCoins = 25
  r.onHide()
  tick()
  r.onShow()
  tick()
  assert.equal(r.engine.state,GAME_STATE.PAUSED)
  tap('resume')
  r.engine.lives = 1
  r.engine.bird.y = -10
  tick()
  assert.equal(r.engine.state,GAME_STATE.GAME_OVER)
  assert.equal(r.renderer.getTarget('share'),null)
  assert.equal(r.engine.totalCoins,25)
  assert.equal(r.engine.bestScore,186)
  assert.equal(storage.get(Runtime.STORAGE_KEYS.progress).score,17)
  assert.equal(storage.get(Runtime.STORAGE_KEYS.progress).runs,1)
  for (let i=0;i<28;i++) tick()
  assert.ok(r.renderer.getTarget('share'))
  assert.equal(storage.get(Runtime.STORAGE_KEYS.progress).runs,1)
  tap('replay')
  assert.equal(r.engine.level,'space')
  assert.equal(r.engine.runScore,0)
  assert.equal(r.engine.totalCoins,25)
  tap('pause')
  tap('home')
  tap('start')
  assert.equal(r.engine.level,'cloud')
})

test('ranking requires explicit sync and degrades to a local record without wx support', () => {
  const {runtime:r,tap,platform} = game()
  tap('club:rank')
  tap('sync-rank')
  assert.match(r.rankError,/微信/)
  const messages = []
  platform.getOpenDataContext = () => ({canvas:createCanvas(1,1),postMessage:m=>messages.push(m)})
  tap('club:daily')
  tap('club:rank')
  assert.equal(messages.length,0)
  tap('sync-rank')
  assert.deepEqual(messages,[{type:'rank',best:0}])
  tap('club-close')
  assert.equal(r.rankCanvas,null)
})

test('open data context keeps the higher record and renders sorted scores with no callback data', () => {
  let receive, old = 123
  const writes = [], texts = []
  const ctx = new Proxy({fillText:value=>texts.push(value)}, {get:(o,k)=>o[k]||(()=>{})})
  const entry = (nickname,value)=>({nickname,KVDataList:[{key:'birdyBest',value:String(value)}]})
  const wx = {
    onMessage:fn=>{receive=fn},
    getSharedCanvas:()=>({width:620,height:550,getContext:()=>ctx}),
    getUserCloudStorage:({success})=>success(entry('me',old)),
    setUserCloudStorage:({KVDataList,success})=>{writes.push(KVDataList[0].value);success()},
    getFriendCloudStorage:({success})=>success({data:[entry('a',32),entry('b',45)]})
  }
  vm.runInNewContext(fs.readFileSync('open-data/index.js','utf8'),{wx,setTimeout,clearTimeout})
  receive({type:'rank',best:75})
  assert.equal(writes.length,0)
  assert.ok(texts.indexOf('b') < texts.indexOf('a'))
  old = 12
  receive({type:'rank',best:75})
  assert.deepEqual(writes,['75'])
  wx.getFriendCloudStorage = ({fail})=>fail()
  receive({type:'rank',best:8})
  assert.match(texts.at(-1),/失败/)
})

test('only the skins in use are requested, with one load per ID while pending', () => {
  const Renderer = require('../game/renderer')
  const images = []
  const canvas = createCanvas(390,844)
  const r = new Renderer(canvas.getContext('2d'),390,844,{
    imageFactory:() => { const img = {}; images.push(img); return img },
    lazySkins:true
  })
  images[0].onload()
  const requested = () => images.map(i => i.src).filter(src => src.includes('/skins/'))
  assert.deepEqual(requested(),[])
  r.birdSprite = createCanvas(513,143)
  const e = new (require('../game/engine'))()
  r.render(e,{selectedSkin:'snow'})
  r.render(e,{selectedSkin:'snow'})
  assert.deepEqual(requested(),['assets/skins/snow.png'])
  r.render(e,{selectedSkin:'snow',shopOpen:true,shopPage:1})
  assert.equal(requested().length,6)
  assert.equal(new Set(requested()).size,6)
})

test('score card uses an offscreen canvas on explicit share and falls back when export fails', () => {
  const {runtime:r,platform} = game()
  const sent = []
  platform.shareAppMessage = payload => sent.push(payload)
  const canvas = createCanvas(1,1)
  platform.createCanvas = () => canvas
  canvas.toTempFilePathSync = ()=>'mock-score.png'
  r.renderer.birdSprite = createCanvas(513,143)
  r.engine.score = 53
  assert.equal(sent.length,0)
  r.shareScore()
  assert.equal(sent[0].imageUrl,'mock-score.png')
  assert.deepEqual([canvas.width,canvas.height],[750,600])
  assert.deepEqual([r.canvas.width,r.canvas.height],[320,568])
  canvas.toTempFilePathSync = () => {throw Error('no export')}
  r.shareScore()
  assert.deepEqual(sent[1],{title:'I scored 53 in Birdy Hop!'})
})
