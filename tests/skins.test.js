'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {
  SKIN_DEFINITIONS,
  normalizeOwnedSkins,
  purchaseSkin,
  selectSkin
} = require('../game/skins')

test('skin catalog keeps the classic skin free and normalizes ownership', () => {
  assert.equal(SKIN_DEFINITIONS.length, 18)
  assert.equal(SKIN_DEFINITIONS[0].id, 'classic')
  assert.equal(SKIN_DEFINITIONS[0].price, 0)
  assert.equal(SKIN_DEFINITIONS[0].sprite, null)
  assert.equal(SKIN_DEFINITIONS[17].id, 'acorn')
  assert.equal(SKIN_DEFINITIONS.filter((skin) => skin.sprite).length, 17)
  SKIN_DEFINITIONS.filter((skin) => skin.sprite).forEach((skin) => {
    assert.equal(fs.existsSync(path.resolve(__dirname, '..', skin.sprite)), true, skin.id)
  })
  assert.deepEqual(normalizeOwnedSkins('["sunset","sunset","unknown"]'), ['classic', 'sunset'])
  assert.deepEqual(normalizeOwnedSkins(['mint', 'classic']), ['classic', 'mint'])
})

test('skin purchases spend coins once and auto-equip the purchased skin', () => {
  const result = purchaseSkin({ totalCoins: 25, ownedSkins: ['classic'], skinId: 'sunset' })
  assert.equal(result.success, true)
  assert.equal(result.totalCoins, 5)
  assert.deepEqual(result.ownedSkins, ['classic', 'sunset'])
  assert.equal(result.skin.id, 'sunset')

  const duplicate = purchaseSkin({ totalCoins: 25, ownedSkins: result.ownedSkins, skinId: 'sunset' })
  assert.equal(duplicate.success, false)
  assert.equal(duplicate.reason, 'owned')

  const insufficient = purchaseSkin({ totalCoins: 10, ownedSkins: ['classic'], skinId: 'mint' })
  assert.equal(insufficient.success, false)
  assert.equal(insufficient.reason, 'insufficient')
})

test('skin selection falls back to classic for unowned or unknown ids', () => {
  assert.equal(selectSkin(['classic', 'sky'], 'sky'), 'sky')
  assert.equal(selectSkin(['classic'], 'sky'), 'classic')
  assert.equal(selectSkin(['classic'], 'missing'), 'classic')
})
