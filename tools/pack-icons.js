'use strict'

const sharp = require('sharp')
const { ITEM_DEFINITIONS } = require('../game/items')
const { TRAP_DEFINITIONS } = require('../game/trap-config')
const assert = require('node:assert/strict')

const items = [
  'golden-egg', 'shield-bubble', 'light-feather', 'hourglass',
  'ghost-mask', 'shrink-moon', 'updraft', 'lightning',
  'spring-shoe', 'double-star', 'magnet', 'rainbow-ring',
  'portal', 'lucky-chest', 'victory-crown'
]
const traps = [
  'spike-piston', 'electric-gate', 'windmill',
  'pendulum-ball', 'headwind-cloud', 'falling-boulder'
]

async function pack(folder, ids, columns, rows, size) {
  const sheet = sharp('output/icon-art/' + folder + '.png')
  const {width, height, hasAlpha} = await sheet.metadata()
  assert.ok(hasAlpha && width * rows === height * columns, 'Expected a transparent sheet with square cells')
  let bytes = 0
  for (const [i, id] of ids.entries()) {
    const x = i % columns, y = Math.floor(i / columns)
    const left = Math.round(x * width / columns), top = Math.round(y * height / rows)
    const {data, info} = await sheet.clone().extract({
      left, top, width: Math.round((x+1)*width/columns)-left, height: Math.round((y+1)*height/rows)-top
    }).raw().toBuffer({resolveWithObject:true})
    // Use alpha for the crop so invisible RGB noise does not shrink small icons.
    let l = info.width, r = -1, t = info.height, b = -1
    for (let j = 3; j < data.length; j += 4) {
      if (data[j] < 20) data[j] = 0
      if (data[j] > 240) data[j] = 255
      if (data[j] < 96) continue
      const px = (j >> 2) % info.width, py = Math.floor((j >> 2) / info.width)
      l = Math.min(l,px)
      r = Math.max(r,px)
      t = Math.min(t,py)
      b = Math.max(b,py)
    }
    assert.ok(l > 0 && t > 0 && r < info.width-1 && b < info.height-1 && r > l && b > t, id + ' crosses cell boundary or is empty')
    const sprite = sharp(data, {raw:info}).extract({left:l-1, top:t-1, width:r-l+3, height:b-t+3})
    // The gate terminals and the piston need rectangular, unpadded source bounds.
    if (id === 'electric-gate' || id === 'spike-piston') sprite.resize(id === 'electric-gate' ? 240 : size)
    else sprite.resize(size, size, {fit:'contain', background:'#00000000'})
    const result = await sprite.png({palette:true, dither:0, compressionLevel:9, effort:9})
      .toFile('assets/' + folder + '/' + id + '.png')
    bytes += result.size
  }
  console.log(folder, ids.length, 'sprites,', bytes, 'bytes')
}

async function run() {
  assert.deepEqual(items.slice().sort(), Object.values(ITEM_DEFINITIONS).map(item => item.sprite).sort())
  assert.deepEqual(traps.slice().sort(), Object.keys(TRAP_DEFINITIONS).sort())
  await pack('items', items, 4, 4, 128)
  await pack('traps', traps, 2, 3, 176)
}

run().catch(error => { console.error(error); process.exitCode = 1 })
