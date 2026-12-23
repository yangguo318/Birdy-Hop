'use strict'

const fs = require('node:fs')
const assert = require('node:assert/strict')
const {spawn,execFileSync} = require('node:child_process')
const {once} = require('node:events')
const {renderDevice} = require('./review')
const Game = require('../game/engine')
const {AUDIO_ASSETS,SFX_RULES} = require('../game/audio-manager')

// No-tap run. Mix only the gameplay cues at the frames the engine emits them.
async function capture() {
  fs.mkdirSync('.tmp',{recursive:true})
  fs.mkdirSync('output/review',{recursive:true})
  const {renderer,canvas}=await renderDevice(390,844,47,113)
  const fps=60
  const events=[]
  let frame=0
  const cue=name=>events.push({name,ms:Math.round(frame*1000/fps)})
  const engine=new Game({
    random:()=>0.5,
    onLifeLost:()=>cue('collision'),
    onRevive:()=>cue('revive'),
    onGameOver:()=>cue('gameOver')
  })
  engine.setViewport(390,0,844)
  engine.start()
  const video=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba',
    '-s','390x844','-r',String(fps),'-i','pipe:0','-c:v','libx264','-crf','16',
    '-preset','veryfast','-pix_fmt','yuv420p','.tmp/recovery-silent.mp4'],
    {stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(video,'close')
  try {
    for (;frame<7*fps;frame++) {
      engine.update(1/fps)
      renderer.render(engine,{selectedSkin:'sky',menuTime:frame/fps,soundEnabled:true})
      if (!video.stdin.write(canvas.data())) await once(video.stdin,'drain')
    }
  } finally {
    video.stdin.end()
  }
  assert.equal((await done)[0],0)
  assert.deepEqual(events.map(e=>e.name),['collision','revive','collision','revive','gameOver'])
  const inputs=events.flatMap(({name})=>['-i',AUDIO_ASSETS[name]])
  const tracks=events.map(({name,ms},i)=>
    '['+(i+1)+':a]volume='+SFX_RULES[name].volume+',adelay='+ms+':all=1[s'+i+']')
  const mix=events.map((_,i)=>'[s'+i+']').join('')+'amix=inputs='+events.length+':normalize=0,apad[a]'
  execFileSync('ffmpeg',['-v','error','-y','-i','.tmp/recovery-silent.mp4',...inputs,
    '-filter_complex',[...tracks,mix].join(';'),'-map','0:v','-map','[a]','-t','7',
    '-c:v','copy','-c:a','aac','-movflags','+faststart','output/review/recovery.mp4'])
}
capture().catch(error=>{console.error(error);process.exitCode=1})
