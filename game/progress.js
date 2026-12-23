'use strict'

const { unlockedMark } = require('./worlds')
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0
const strings = a => Array.isArray(a) ? a.filter(id => typeof id === 'string') : []
const dayKey = date => Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)

function load(raw, date = new Date()) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch (_) {}
  data = data || {}
  const day = Math.max(dayKey(date), count(data.day))
  const today = data.day === day ? data : {}
  return {
    routeMark:unlockedMark(0,data.routeMark),
    day, flights:count(data.flights), achievements:strings(data.achievements),
    streak:data.day === day || data.day === day-1 && strings(data.claimed).includes('check')
      ? count(data.streak) : 0,
    runs:count(today.runs), coins:count(today.coins), score:count(today.score),
    claimed:strings(today.claimed)
  }
}
function record(data,result,date) {
  const next = load(data,date)
  next.runs++
  next.flights++
  next.coins += count(result.runCoins)
  next.score = Math.max(next.score,count(result.score))
  return next
}
function rows(p,best,owned,badges) {
  const reached = Math.max(best,p.routeMark || 0)
  const checked = p.claimed.includes('check')
  const streak = (p.streak+(checked ? 6 : 0))%7+1
  const challenge = [
    ['精准飞行 · 单局 25 分',p.score,25],
    ['金币猎人 · 赚 80 金币',p.coins,80],
    ['耐力训练 · 完成 5 局',p.runs,5]
  ][p.day%3]
  const items = badges ? [
    ['first','第一次飞行',p.flights,1,10], ['collector','收藏 6 款小鸟',owned,6,40],
    ['orbit','解锁星环轨道',reached,150,60], ['ocean','解锁珊瑚深海',reached,300,90],
    ['lava','解锁熔岩峡谷',reached,450,120], ['ice','解锁极光冰原',reached,600,180],
    ['all','收集全部 18 款',owned,18,200]
  ] : [
    ['check','连续签到 · 第 '+streak+' 天',1,1,streak === 7 ? 40 : 8+streak*2],
    ['flights','完成 2 局飞行',p.runs,2,15],
    ['gold','累计获得 30 金币',p.coins,30,15],
    ['challenge',...challenge,30]
  ]
  return items.map(([id,title,value,goal,reward]) => ({
    id,title,value,goal,reward,done:(badges ? p.achievements : p.claimed).includes(id)
  }))
}
function claim(data,best,owned,id,badges,date) {
  const p = load(data,date)
  const item = rows(p,best,owned,badges).find(row => row.id === id)
  if (!item || item.done || item.value < item.goal) return null
  if (id === 'check') p.streak++
  p[badges ? 'achievements' : 'claimed'].push(id)
  return { data:p, reward:item.reward }
}
module.exports = { load, record, rows, claim, dayKey }
