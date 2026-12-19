'use strict'

const SKIN_DEFINITIONS = Object.freeze([
  Object.freeze({ id: 'classic', name: '经典黄', price: 0, sprite: null }),
  Object.freeze({ id: 'sunset', name: '晚霞红雀', price: 20, sprite: 'assets/skins/sunset.png' }),
  Object.freeze({ id: 'sky', name: '晴空燕', price: 50, sprite: 'assets/skins/sky.png' }),
  Object.freeze({ id: 'mint', name: '薄荷蜂鸟', price: 90, sprite: 'assets/skins/mint.png' }),
  Object.freeze({ id: 'strawberry', name: '草莓火烈鸟', price: 140, sprite: 'assets/skins/strawberry.png' }),
  Object.freeze({ id: 'sailor', name: '水手海鹦', price: 190, sprite: 'assets/skins/sailor.png' }),
  Object.freeze({ id: 'starlight', name: '星光孔雀', price: 250, sprite: 'assets/skins/starlight.png' }),
  Object.freeze({ id: 'pumpkin', name: '南瓜小鸭', price: 320, sprite: 'assets/skins/pumpkin.png' }),
  Object.freeze({ id: 'snow', name: '雪原企鹅', price: 400, sprite: 'assets/skins/snow.png' }),
  Object.freeze({ id: 'royal', name: '皇冠凤头鹦鹉', price: 500, sprite: 'assets/skins/royal.png' }),
  Object.freeze({ id: 'pirate', name: '海盗金刚鹦鹉', price: 620, sprite: 'assets/skins/pirate.png' }),
  Object.freeze({ id: 'bolt', name: '闪电翠鸟', price: 750, sprite: 'assets/skins/bolt.png' }),
  Object.freeze({ id: 'bubble', name: '泡泡鹈鹕', price: 900, sprite: 'assets/skins/bubble.png' }),
  Object.freeze({ id: 'cloud', name: '云端仙鹤', price: 1080, sprite: 'assets/skins/cloud.png' }),
  Object.freeze({ id: 'night', name: '月夜猫头鹰', price: 1280, sprite: 'assets/skins/night.png' }),
  Object.freeze({ id: 'watermelon', name: '西瓜巨嘴鸟', price: 1500, sprite: 'assets/skins/watermelon.png' }),
  Object.freeze({ id: 'bee', name: '蜜糖奇异鸟', price: 1750, sprite: 'assets/skins/bee.png' }),
  Object.freeze({ id: 'acorn', name: '橡果啄木鸟', price: 2050, sprite: 'assets/skins/acorn.png' })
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
