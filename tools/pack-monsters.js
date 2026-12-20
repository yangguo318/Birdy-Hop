'use strict'

const sharp = require('sharp')
const { MONSTER_FRAME } = require('../game/monster-art')

// Source bounds [left,top,right,bottom) in each 512px column. Both poses
// share a pivot at the solid body, independent of the moving limbs.
const rows = [
  { crop:[4,2,510,303],     pivot:[241,174],  scale:0.18  }, // bat
  { crop:[98,306,412,610],  pivot:[252,454],  scale:0.19  }, // squid
  { crop:[40,611,470,902],  pivot:[222,762],  scale:0.155 }, // puffer
  { crop:[45,908,440,1220], pivot:[229,1074], scale:0.175 }, // imp
  { crop:[60,1224,455,1536],pivot:[242,1392], scale:0.15  }  // yeti
]

async function pack() {
  const source = sharp('output/monster-art/monsters-source.png')
  const {width,height,hasAlpha} = await source.metadata()
  if (width !== 1024 || height !== 1536 || !hasAlpha) throw Error('Expected a transparent 1024x1536 sprite sheet')
  const {width:w,height:h}=MONSTER_FRAME
  const layers=[]
  for (const [row,{crop:[x,y,right,bottom],pivot:[cx,cy],scale}] of rows.entries()) {
    for (const col of [0,1]) {
      const input=await source.clone()
        .extract({left:x+512*col,top:y,width:right-x,height:bottom-y})
        .resize(Math.round((right-x)*scale*2))
        .png().toBuffer()
      layers.push({input,
        left:col*w+w/2-Math.round((cx-x)*scale*2),
        top:row*h+h/2-Math.round((cy-y)*scale*2)})
    }
  }
  const {data,info}=await sharp({create:{width:w*2,height:h*rows.length,channels:4,background:'#00000000'}})
    .composite(layers).raw().toBuffer({resolveWithObject:true})
  // Discard near-invisible matte noise without thresholding antialiased edges.
  for (let i=3;i<data.length;i+=4) {
    if (data[i]<12) data[i]=0
    if (data[i]>242) data[i]=255
  }
  const result=await sharp(data,{raw:info})
    .png({palette:true,dither:0,effort:9,compressionLevel:9})
    .toFile('assets/hazards/monsters.png')
  console.log('Monster atlas',result.width,result.height,result.size,'bytes')
}

pack().catch(error=>{console.error(error);process.exitCode=1})
