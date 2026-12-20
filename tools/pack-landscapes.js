'use strict'

const fs = require('node:fs')
const sharp = require('sharp')
const { stages } = require('../game/worlds')
const root='output/landscape-art/cartoon/'
// Equal portrait panels. Leave two source pixels on both sides of each seam.
const panels = {
  cloud:['day',3,0], ocean:['day',3,1], lava:['day',3,2],
  space:['night',2,0], ice:['night',2,1]
}

async function packParallax() {
  const sheet=sharp(root+'terrain.png')
  const {width,height,hasAlpha}=await sheet.metadata()
  if (width!==1254 || height!==1254 || !hasAlpha) throw Error('Check landscape cutout boundaries')
  const rows=[0,306,517,756,984,1254]
  const layers=[]
  const background='#00000000'
  // Fit each cutout into its own cell. Clear gutters prevent neighbouring
  // terrain leaking into transparent edges during fractional scrolling.
  for (let row=0;row<5;row++) for (let col=0;col<2;col++) {
    const {data,info}=await sheet.clone()
      .extract({left:627*col,top:rows[row],width:627,height:rows[row+1]-rows[row]})
      .raw().toBuffer({resolveWithObject:true})
    // Clean up faint matte specks before fitting each silhouette to the cell.
    for (let i=3;i<data.length;i+=4) if (data[i]<38) data.fill(0,i-3,i+1)
    const input=await sharp(data,{raw:info}).trim({background,threshold:24})
      .resize(268,108,{fit:'contain',background}).png().toBuffer()
    layers.push({input,left:col*272+2,top:row*112+2})
  }
  const {data,info}=await sharp({create:{width:544,height:560,channels:4,background}})
    .composite(layers).raw().toBuffer({resolveWithObject:true})
  for (let i=3;i<data.length;i+=4) {
    if (data[i]<38) data[i]=0
    if (data[i]>236) data[i]=255
  }
  return sharp(data,{raw:info}).png({palette:true,dither:0.2,effort:9,compressionLevel:9})
    .toFile('assets/landscapes/parallax.png')
}

async function pack() {
  fs.mkdirSync('assets/landscapes', { recursive:true })
  let total = 0
  for (const {id} of stages) {
    const [file,cols,index] = panels[id]
    const source = sharp(root+file+'.png')
    const {width,height} = await source.metadata()
    const panelWidth=width/cols
    if (!Number.isInteger(panelWidth) || Math.abs(panelWidth/height - 9/16)>0.002) throw Error('Check landscape anchors for '+id)
    const panel=source.extract({left:index*panelWidth+2,top:0,width:panelWidth-4,height})
    // Reserve open sky above the crescent for the coin counter and safe area.
    if (id==='ice') panel.extend({top:176,bottom:0,left:0,right:0,extendWith:'copy'})
    const input=await panel.png().toBuffer()
    const result = await sharp(input)
      .resize(576,1024,{fit:'fill'}).jpeg({quality:84,mozjpeg:true})
      .toFile('assets/landscapes/'+id+'.jpg')
    total += result.size
    console.log(id, result.size, 'bytes')
  }
  // The lobby keeps its original clouds. In-flight clouds use simple vector silhouettes.
  const {data,info} = await sharp('output/landscape-art/clouds.png').resize(216,216)
    .ensureAlpha().raw().toBuffer({resolveWithObject:true})
  for (let i=3;i<data.length;i+=4) {
    if (data[i]<43) data[i]=0
  }
  const clouds = await sharp(data,{raw:info}).png({palette:true,dither:0,effort:9,compressionLevel:9})
    .toFile('assets/landscapes/clouds.png')
  console.log('clouds',clouds.size,'bytes')
  const parallax=await packParallax()
  console.log('parallax',parallax.size,'bytes')
  console.log('Total landscape bytes',total+clouds.size+parallax.size)
}

pack().catch(error=>{console.error(error);process.exitCode=1})
