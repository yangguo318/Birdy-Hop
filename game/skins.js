'use strict'

const SKIN_DEFINITIONS = Object.freeze([
  Object.freeze({ id: 'classic', name: '经典黄', price: 0, sprite: null, body: '#f8c72f', wing: '#2699cf', accent: '#ef604c', tint: null, accessory: 'none' }),
  Object.freeze({ id: 'sunset', name: '晚霞围巾', price: 20, sprite: 'assets/skins/sunset.png', body: '#ef604c', wing: '#f8c72f', accent: '#f8c72f', tint: 'rgba(239, 96, 76, 0.72)', accessory: 'scarf' }),
  Object.freeze({ id: 'sky', name: '晴空帽', price: 50, sprite: 'assets/skins/sky.png', body: '#2699cf', wing: '#163c72', accent: '#163c72', tint: 'rgba(38, 153, 207, 0.72)', accessory: 'cap' }),
  Object.freeze({ id: 'mint', name: '薄荷叶', price: 90, sprite: 'assets/skins/mint.png', body: '#7ed6a2', wing: '#187744', accent: '#187744', tint: 'rgba(18, 153, 108, 0.68)', accessory: 'leaf' }),
  Object.freeze({ id: 'strawberry', name: '草莓爱心', price: 140, sprite: 'assets/skins/strawberry.png', body: '#f37c91', wing: '#e94e5f', accent: '#e94e5f', tint: 'rgba(243, 124, 145, 0.7)', accessory: 'none' }),
  Object.freeze({ id: 'sailor', name: '水手青', price: 190, sprite: 'assets/skins/sailor.png', body: '#19aaa1', wing: '#07908a', accent: '#07908a', tint: 'rgba(25, 170, 161, 0.7)', accessory: 'none' }),
  Object.freeze({ id: 'starlight', name: '星光紫', price: 250, sprite: 'assets/skins/starlight.png', body: '#8461c9', wing: '#9d2f9f', accent: '#f8c72f', tint: 'rgba(132, 97, 201, 0.7)', accessory: 'none' }),
  Object.freeze({ id: 'pumpkin', name: '南瓜帽', price: 320, sprite: 'assets/skins/pumpkin.png', body: '#ef8a22', wing: '#75431b', accent: '#75431b', tint: 'rgba(239, 138, 34, 0.7)', accessory: 'none' }),
  Object.freeze({ id: 'snow', name: '雪原耳罩', price: 400, sprite: 'assets/skins/snow.png', body: '#f5f4e8', wing: '#c9e3ee', accent: '#2699cf', tint: 'rgba(189, 221, 236, 0.56)', accessory: 'none' }),
  Object.freeze({ id: 'royal', name: '皇冠金羽', price: 500, sprite: 'assets/skins/royal.png', body: '#e3ae27', wing: '#773eae', accent: '#773eae', tint: 'rgba(227, 174, 39, 0.72)', accessory: 'none' }),
  Object.freeze({ id: 'pirate', name: '海盗船长', price: 620, sprite: 'assets/skins/pirate.png', body: '#ef6d62', wing: '#292729', accent: '#292729', tint: 'rgba(239, 109, 98, 0.72)', accessory: 'none' }),
  Object.freeze({ id: 'bolt', name: '闪电冲刺', price: 750, sprite: 'assets/skins/bolt.png', body: '#f8c72f', wing: '#ef7621', accent: '#ef7621', tint: 'rgba(248, 199, 47, 0.72)', accessory: 'none' }),
  Object.freeze({ id: 'bubble', name: '泡泡魔法', price: 900, sprite: 'assets/skins/bubble.png', body: '#b780d8', wing: '#ed6d9d', accent: '#ed6d9d', tint: 'rgba(183, 128, 216, 0.72)', accessory: 'none' }),
  Object.freeze({ id: 'cloud', name: '云端旅行', price: 1080, sprite: 'assets/skins/cloud.png', body: '#5ec7e9', wing: '#fff4df', accent: '#fff4df', tint: 'rgba(94, 199, 233, 0.7)', accessory: 'none' }),
  Object.freeze({ id: 'night', name: '月夜星河', price: 1280, sprite: 'assets/skins/night.png', body: '#173a71', wing: '#763cab', accent: '#f8c72f', tint: 'rgba(23, 58, 113, 0.72)', accessory: 'none' }),
  Object.freeze({ id: 'watermelon', name: '西瓜夏日', price: 1500, sprite: 'assets/skins/watermelon.png', body: '#ea604f', wing: '#237343', accent: '#237343', tint: 'rgba(234, 96, 79, 0.7)', accessory: 'none' }),
  Object.freeze({ id: 'bee', name: '勤劳蜜蜂', price: 1750, sprite: 'assets/skins/bee.png', body: '#f8c72f', wing: '#333333', accent: '#333333', tint: 'rgba(248, 199, 47, 0.72)', accessory: 'none' }),
  Object.freeze({ id: 'acorn', name: '秋日橡果', price: 2050, sprite: 'assets/skins/acorn.png', body: '#8e542d', wing: '#b6773e', accent: '#b6773e', tint: 'rgba(142, 84, 45, 0.7)', accessory: 'none' })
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
