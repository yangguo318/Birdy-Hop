'use strict'

const fs = require('node:fs')
const sharp = require('sharp')
const { stages } = require('../game/worlds')

async function pack() {
  fs.mkdirSync('assets/landscapes', { recursive:true })
  let total = 0
  for (const {id} of stages) {
    // The cloud tower has a bare hub so the sails can turn in the game.
    const file = id === 'cloud' ? 'cloud-tower' : id
    const source = sharp('output/landscape-art/'+file+'.png')
    const {width,height} = await source.metadata()
    if (Math.abs(width/height - 9/16) > 0.002) throw Error('Check landscape anchors for '+id)
    const result = await source.resize(576,1024).jpeg({quality:79,mozjpeg:true})
      .toFile('assets/landscapes/'+id+'.jpg')
    total += result.size
    console.log(id, result.size, 'bytes')
  }
  // Three independently scrolling banks, one transparent row each.
  const {data,info} = await sharp('output/landscape-art/clouds.png').resize(216,216)
    .ensureAlpha().raw().toBuffer({resolveWithObject:true})
  for (let i=3;i<data.length;i+=4) {
    if (data[i]<43) data[i]=0
  }
  const clouds = await sharp(data,{raw:info}).png({palette:true,dither:0,effort:9,compressionLevel:9})
    .toFile('assets/landscapes/clouds.png')
  console.log('clouds',clouds.size,'bytes')
  console.log('Total landscape bytes',total+clouds.size)
}

pack().catch(error=>{console.error(error);process.exitCode=1})
