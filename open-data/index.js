'use strict'

// The main game only receives a rendered shared canvas, never member records.
const key = 'birdyBest'
let request = 0
function score(record) {
  const item = (record.KVDataList || []).find(pair => pair.key === key)
  const n = Number(item && item.value)
  return Number.isSafeInteger(n) && n >= 0 ? n : 0
}
function display(canvas,message,entries) {
  const c = canvas.getContext('2d')
  c.save()
  c.clearRect(0,0,canvas.width,canvas.height)
  c.scale(canvas.width/310,canvas.height/275)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 16px sans-serif'
  c.fillStyle = '#271f37'
  if (message) c.fillText(message,155,136,290)
  else entries.slice(0,6).forEach((entry,index) => {
    const y = 23+index*45
    c.fillStyle = index === 0 ? '#ffdd84' : index%2 ? '#e7f5eb' : '#fff9df'
    c.fillRect(1,y-20,308,40)
    c.fillStyle = '#271f37'
    c.textAlign = 'left'
    c.fillText(String(index+1),14,y)
    c.fillText(entry.nickname || '飞行员',53,y,164)
    c.textAlign = 'right'
    c.fillStyle = '#137957'
    c.fillText(String(score(entry)),294,y,70)
  })
  c.restore()
}
wx.onMessage(message => {
  const id = ++request
  if (message.type !== 'rank') return
  const canvas = wx.getSharedCanvas()
  let settled = false
  const finish = (text,rows) => {
    if (request !== id || settled) return
    settled = true
    clearTimeout(timer)
    display(canvas,text,rows)
  }
  const fail = () => finish('同步失败，请检查登录或网络')
  const timer = setTimeout(fail,9000)
  display(canvas,'正在同步成绩…')
  function friends() {
    if (id !== request || settled) return
    wx.getFriendCloudStorage({
      keyList:[key], fail,
      success(result) {
        const rows = (result.data || []).filter(entry => score(entry)>0).sort((a,b)=>score(b)-score(a))
        finish(rows.length ? '' : '暂无同玩好友成绩',rows)
      }
    })
  }
  if (!wx.getUserCloudStorage || !wx.setUserCloudStorage || !wx.getFriendCloudStorage) return fail()
  wx.getUserCloudStorage({
    keyList:[key], fail,
    success(record) {
      if (id !== request || settled) return
      if (score(record) >= message.best) return friends()
      wx.setUserCloudStorage({ KVDataList:[{key,value:String(message.best)}], success:friends, fail })
    }
  })
})
