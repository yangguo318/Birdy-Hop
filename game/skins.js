'use strict'

const SKIN_DEFINITIONS = Object.freeze([
  Object.freeze({
    id: 'classic',
    name: '经典黄',
    price: 0,
    body: '#f8c72f',
    wing: '#70cbed',
    accent: '#ef604c',
    tint: null,
    accessory: 'none'
  }),
  Object.freeze({
    id: 'sunset',
    name: '晚霞红',
    price: 20,
    body: '#ef604c',
    wing: '#f8c72f',
    accent: '#2699cf',
    tint: 'rgba(239, 96, 76, 0.72)',
    accessory: 'scarf'
  }),
  Object.freeze({
    id: 'sky',
    name: '晴空蓝',
    price: 50,
    body: '#2699cf',
    wing: '#fff1d2',
    accent: '#f8c72f',
    tint: 'rgba(38, 153, 207, 0.72)',
    accessory: 'cap'
  }),
  Object.freeze({
    id: 'mint',
    name: '薄荷绿',
    price: 90,
    body: '#12996c',
    wing: '#fff1d2',
    accent: '#ef604c',
    tint: 'rgba(18, 153, 108, 0.68)',
    accessory: 'leaf'
  })
])

const SKIN_BY_ID = new Map(SKIN_DEFINITIONS.map((skin) => [skin.id, skin]))

function getSkinDefinition(id) {
  return SKIN_BY_ID.get(id) || SKIN_BY_ID.get('classic')
}

function normalizeOwnedSkins(value) {
  let source = value
  if (typeof value === 'string') {
    try { source = JSON.parse(value) } catch (error) { source = [] }
  }
  const values = Array.isArray(source) ? source : []
  const owned = ['classic']
  values.forEach((id) => {
    if (SKIN_BY_ID.has(id) && !owned.includes(id)) owned.push(id)
  })
  return owned
}

function purchaseSkin({ totalCoins, ownedSkins, skinId }) {
  const owned = normalizeOwnedSkins(ownedSkins)
  const skin = SKIN_BY_ID.get(skinId)
  const balance = Math.max(0, Math.floor(Number(totalCoins) || 0))
  if (!skin) return { success: false, reason: 'unknown', totalCoins: balance, ownedSkins: owned }
  if (owned.includes(skin.id)) return { success: false, reason: 'owned', totalCoins: balance, ownedSkins: owned }
  if (balance < skin.price) return { success: false, reason: 'insufficient', totalCoins: balance, ownedSkins: owned }
  return {
    success: true,
    reason: 'purchased',
    totalCoins: balance - skin.price,
    ownedSkins: [...owned, skin.id],
    skin
  }
}

function selectSkin(ownedSkins, skinId) {
  const owned = normalizeOwnedSkins(ownedSkins)
  return owned.includes(skinId) ? skinId : 'classic'
}

module.exports = {
  SKIN_DEFINITIONS,
  getSkinDefinition,
  normalizeOwnedSkins,
  purchaseSkin,
  selectSkin
}
