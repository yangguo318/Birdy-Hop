'use strict'

const { SKIN_DEFINITIONS, getSkinDefinition } = require('./skins')
const { grade, trail } = require('./flight-art')
const { stages,worlds } = require('./worlds')
const { sparkle } = require('./scenery')
const progress = require('./progress')
const {
  ink,muted,box,oval,label,gradient,round,path,symbol,circle,action,star
} = require('./ui-kit')

// Painting and hit testing share one logical coordinate system. Only the
// modal contents are interactive until the player closes the front panel.
function modal(r,kind,title,height,body,options={}) {
  const c=r.ctx
  const width=350
  const top=Math.max(r.safeTop+40,(r.controlY || 0)+26)
  const bottom=r.height-Math.max(r.safeBottom || 0,16)
  const k=Math.min((r.width-22)/width,(bottom-top-17)/height,1.17)
  const x=(r.width-width*k)/2, y=top+(bottom-top-height*k)/2-3
  const hit=(name,left,up,w,h)=>r.addTarget(name,{x:x+left*k,y:y+up*k,width:w*k,height:h*k})
  c.save()
  c.fillStyle='rgba(15,30,70,0.58)'
  c.fillRect(0,0,r.width,r.height)
  if (kind) {
    r.addTarget(kind+'-dismiss',{x:0,y:0,width:r.width,height:r.height})
    hit('panel-body',0,0,width,height)
  }
  c.translate(x,y)
  c.scale(k,k)
  box(c,0,10,width,height,26,'#13295763')
  box(c,0,6,width,height,26,'#578ec9',ink,3)
  box(c,0,0,width,height,26,gradient(c,0,height,'#f6fdff','#d9f0ff'),ink,3)
  box(c,4,4,width-8,height-8,23,null,'#fff',3)
  const band = options.warm ? ['#ffb542','#f36535'] : ['#3fcdff','#2286e0','#1e74d0']
  box(c,-2,-1,width+4,59,23,gradient(c,-1,59,...band),ink,2.7)
  box(c,1,2,width-2,53,20,null,'#ffffff69',2.2)
  if (kind) {
    const key={club:'badges',shop:'shop',settings:'gear'}[kind]
    symbol(c,key,26,28,19)
    label(c,title,49,29,21,'#fff','left',134,'#194886',4)
    if (options.coins!==undefined) {
      box(c,190,15,100,27,14,'#173f7b','#b9e8ff',1.4)
      symbol(c,'coin',197,29,16)
      label(c,options.coins,248,29,15,'white','center',69)
    }
    circle(c,'close',321,27,18,'coral')
    hit(kind+'-close',297,3,48,49)
  } else {
    label(c,title,175,29,25,'#fff','center',234,options.warm?'#a63c29':'#194886',4.7)
    for (const x of [41,309]) star(c,x,28,12,'#fff161','#aa551d',2)
  }
  body(c,hit)
  c.restore()
}
function burst(c,x,y,color) {
  c.save()
  c.translate(x,y)
  for (let i=0;i<15;i++) {
    c.rotate(Math.PI*2/15)
    path(c,[-2,-12,-18,-150,16,-150,1,-12],color)
  }
  c.restore()
}
function shop(r,ui) {
  const pageCount=Math.ceil(SKIN_DEFINITIONS.length/6)
  const page=Math.max(0,Math.min(pageCount-1,ui.shopPage || 0))
  const coins=Math.max(0,Math.floor(ui.totalCoins || 0))
  const owned=ui.ownedSkins || ['classic']
  const selected=ui.selectedSkin || 'classic'
  const cards=SKIN_DEFINITIONS.slice(page*6,page*6+6)
  const focus=getSkinDefinition(ui.previewSkin || (cards.some(s=>s.id===selected) ? selected : cards[0].id))
  const color=grade(focus.id)
  modal(r,'shop','金币商店',607,(c,hit)=>{
    c.save()
    round(c,11,69,328,149,18)
    c.clip()
    c.fillStyle=gradient(c,69,149,color.paper,'#ffffff')
    c.fillRect(11,69,328,149)
    burst(c,99,140,'#ffffff66')
    oval(c,97,200,58,6,'#4272a329')
    for (const [x,y,size] of [[31,111,9],[157,93,6],[157,179,9],[41,180,5]]) sparkle(c,x,y,size,'#ffc634')
    const bird={x:97,y:140+Math.sin(r.menuTime*3)*4,rotation:-0.06}
    trail(c,bird,r.menuTime,focus.id,1.25)
    r.drawBird(bird,r.menuTime%0.85,0,'READY',1.97,focus.id)
    c.restore()
    box(c,11,69,328,149,18,null,'#84b5d6',1.5)
    box(c,184,85,59,22,11,color.color)
    label(c,color.title,214,96,13,'white')
    label(c,focus.name,184,129,21,ink,'left',146)
    const have=owned.includes(focus.id)
    const status=have ? (focus.id === selected ? '已装备' : '已收藏') :
      coins>=focus.price ? '可兑换 · '+focus.price+' 金币' : '还差 '+(focus.price-coins)+' 金币'
    label(c,status,184,159,14,color.color,'left',147)
    label(c,'轻点下方小鸟预览',184,190,12,muted,'left')
    label(c,'我的收藏  '+owned.length+' / '+SKIN_DEFINITIONS.length,15,243,15,ink,'left')
    action(c,'随机装备',223,228,110,26,ui.randomSkin?'mint':'white',13,ui.randomSkin?'check':null)
    hit('random-skin',217,223,121,37)
    cards.forEach((skin,i)=>{
      const x=11+i%3*111,y=268+Math.floor(i/3)*136
      const equipped=selected===skin.id, preview=focus.id===skin.id, ownedSkin=owned.includes(skin.id)
      const tint=grade(skin.id)
      box(c,x,y+3,105,128,15,'#accce1')
      box(c,x,y,105,128,15,gradient(c,y,108,tint.paper,'#fff'),preview?'#f29020':'#78a9ca',preview?3:1.4)
      if (preview) box(c,x+2,y+2,101,124,13,null,'#fff56d',2)
      if (equipped) {
        oval(c,x+91,y+14,10,10,'#1eaf72','white',1.5)
        symbol(c,'check',x+91,y+14,10)
      }
      const stars=tint.stars
      for (let j=0;j<stars;j++) star(c,x+12+j*9,y+11,4.4,tint.color)
      r.drawSkinPreview(x+53,y+39,21.5,skin)
      label(c,skin.name,x+52.5,y+76,13,ink,'center',98)
      hit('preview:'+skin.id,x,y,105,87)
      const tone=equipped?'mint':ownedSkin?'blue':coins>=skin.price?'gold':'gray'
      action(c,equipped?'已装备':ownedSkin?'装备':'兑换 '+skin.price,x+8,y+89,89,29,tone,ownedSkin ? 14 : 12,ownedSkin?null:'coin')
      hit((ownedSkin?'skin-select:':'skin-buy:')+skin.id,x+3,y+87,99,40)
    })
    for (let n=0;n<pageCount;n++) {
      const x=175+(n-(pageCount-1)/2)*24
      box(c,x-(n===page?10:5),566,n===page?20:10,10,5,n===page?'#178bdc':'#9cc9e2')
    }
    for (const [x,dir] of [[45,'prev'],[305,'next']]) {
      circle(c,dir,x,570,20)
      hit('shop-'+dir,x-29,545,58,51)
    }
  },{coins})
}

function settings(r,ui) {
  modal(r,'settings','设置',318,(c,hit)=>{
    const rows=[['sound','音效',ui.soundEnabled],['music','音乐',ui.musicEnabled],['vibration','振动',ui.vibrationEnabled]]
    rows.forEach(([key,name,on],i)=>{
      const y=76+i*78
      box(c,14,y,322,66,17,'white','#a5cde4',1.6)
      circle(c,key,50,y+31,21,on?'blue':'gray')
      label(c,name,89,y+33,19,ink,'left')
      box(c,236,y+15,82,36,18,on?'#1eb96c':'#96adc8',ink,2)
      oval(c,on?299:255,y+33,15,15,'white',ink,1.8)
      label(c,on?'开':'关',on?257:296,y+33,15,'white')
      hit('settings-'+key,14,y,322,66)
    })
  })
}
const tabs=[['daily','每日'],['badges','成就'],['routes','航线'],['rank','好友榜']]

function stamp(c,i,x,y) {
  const colors=[['#32afff','#fff9b7'],['#281654','#4669bd'],['#52ebee','#0464a0'],['#881f52','#ffb451'],['#4454ae','#78efdc']][i]
  c.save()
  c.translate(x,y)
  round(c,0,0,61,54,12)
  c.clip()
  c.fillStyle=gradient(c,0,53,...colors)
  c.fillRect(0,0,61,54)
  if (i===0) {
    oval(c,42,15,10,10,'#fff381')
    for (const [x,y] of [[5,42],[20,30],[37,44],[54,36]]) oval(c,x,y,17,15,'#fff')
    oval(c,26,62,42,23,'#62ca79')
  } else if (i===1) {
    sparkle(c,9,17,4,'#fffcce')
    sparkle(c,48,41,5,'#fffcce')
    oval(c,30,26,14,14,gradient(c,15,23,'#ffad77','#bd458f'))
    oval(c,30,26,26,5,null,'#fff2b6',2,-0.4)
  } else if (i===2) {
    for (let j=0;j<3;j++) oval(c,9+j*21,9+j*7,4,4,null,'#dfffff',1.3)
    for (const x of [21,28,35]) path(c,[x,34,x-1,42,x+3,47],null,'#ffbfda',3)
    oval(c,27,27,15,12,'#ff8aa5','#61366c',1.8)
    for (const x of [21,33]) oval(c,x,28,1.6,2.2,ink)
  } else if (i===3) {
    oval(c,45,18,10,10,'#ffdf70')
    path(c,[-5,54,21,23,34,23,63,54],'#4a214e')
    path(c,[13,33,21,22,34,22,45,35,31,29,23,44,21,30],'#ff6336')
    path(c,[19,22,14,9,25,17,29,3,33,22],'#ffba39')
  } else {
    for (const x of [17,39]) {
      path(c,[x-25,54,x,11,x+27,54],'#648dd0')
      path(c,[x-14,35,x,11,x+15,35,x+3,28,x-2,34,x-7,28],'white')
    }
  }
  c.restore()
}
function routes(c,hit) {
  label(c,'自由练习不累计金币、任务和纪录',175,139,14,muted)
  stages.forEach((stage,i)=>{
    const y=161+i*84
    box(c,11,y,328,75,15,'#fff','#9cc8e3',1.4)
    stamp(c,i,20,y+10)
    label(c,stage.title,91,y+24,16,ink,'left',88)
    label(c,stage.mark+' 分',242,y+24,13,stage.accent,'right',56)
    label(c,stage.hint,91,y+50,11.5,muted,'left',153)
    action(c,'练习',254,y+18,74,35,['mint','lilac','blue','coral','blue'][i])
    hit('practice:'+stage.id,246,y+6,90,63)
  })
}
function rank(c,hit,ui,best) {
  symbol(c,'trophy',97,151,20)
  label(c,'本机纪录  '+best+' 分',129,151,18,ink,'left',175)
  box(c,14,185,322,287,15,'white','#a4c8df',1.6)
  if (ui.rankCanvas) c.drawImage(ui.rankCanvas,20,191,310,275)
  else {
    symbol(c,'rank',175,281,47)
    label(c,ui.rankError || '好友榜暂未同步',175,361,18)
    label(c,'这里将显示同玩好友的前六名',175,395,14,muted)
  }
  label(c,'同步时会把最高分保存至微信并读取同玩好友排名',175,497,12,muted)
  action(c,'同步并查看好友榜',62,523,226,49,'mint',18)
  hit('sync-rank',56,516,238,64)
}
function rewards(c,hit,ui,best,badges) {
  const p=ui.progress || progress.load(null)
  const items=progress.rows(p,best,(ui.ownedSkins || ['classic']).length,badges)
  if (!badges) {
    box(c,13,130,324,80,16,gradient(c,130,80,'#ffec93','#ffcb62'),'#dc8830',1.6)
    symbol(c,'daily',58,168,34)
    label(c,'今日飞行  '+p.runs+' 局',105,155,18,ink,'left')
    label(c,'最高 '+p.score+' 分     ·     已赚 '+p.coins+' 金币',105,185,13,'#76451d','left',219)
  }
  items.forEach(({id,title,value,goal,reward,done},i)=>{
    const y=badges ? 128+i*62 : 222+i*83
    const h=badges ? 55 : 74
    const unlocked=value>=goal
    box(c,12,y,326,h,14,done?'#e3f8eb':'white','#a6cce6',1.3)
    label(c,title,24,y+h/2-11,14,ink,'left',195)
    if (id==='check') label(c,'七天循环',25,y+h/2+13,12,muted,'left')
    else {
      box(c,24,y+h/2+6,103,14,7,'#d0e0f0')
      const filled=103*Math.min(1,value/goal)
      if (filled>0) box(c,24,y+h/2+6,filled,14,7,unlocked?'#39c47c':'#50bdff')
      label(c,Math.min(value,goal)+' / '+goal,75,y+h/2+13,11,'white','center',95,ink,2.5)
    }
    symbol(c,'coin',150,y+h/2+12,11)
    label(c,'+'+reward,166,y+h/2+12,14,'#865018','left')
    action(c,done?'已领取':unlocked?'领取':'未完成',237,y+h/2-18,88,33,done?'white':unlocked?'mint':'gray',14)
    if (unlocked&&!done) hit('claim:'+id,226,y+2,108,h-4)
  })
  label(c,ui.rewardNote || (badges?'每项成就仅可领取一次':'按本机日期更新，正式局结束后计入进度'),175,579,13,muted)
}
function club(r,ui) {
  const tab=ui.clubTab, best=ui.bestScore || 0
  modal(r,'club','飞行俱乐部',606,(c,hit)=>{
    tabs.forEach(([id,text],i)=>{
      const x=13+82*i
      action(c,text,x,72,77,35,tab===id?'blue':'white')
      hit('club:'+id,x-2,66,81,49)
    })
    if (tab==='routes') routes(c,hit)
    else if (tab==='rank') rank(c,hit,ui,best)
    else rewards(c,hit,ui,best,tab==='badges')
  },{coins:ui.totalCoins || 0})
}

function paused(r,engine) {
  modal(r,null,'飞行暂停',365,(c,hit)=>{
    stamp(c,worlds[engine.level || 'cloud'].number-1,50,83)
    label(c,worlds[engine.level || 'cloud'].title+(engine.practice?' · 练习':''),130,97,19,ink,'left',185)
    label(c,'飞行时间  '+r.formatTime(engine.elapsedSeconds || 0),130,125,15,muted,'left')
    action(c,'继续飞行',33,165,284,62,'mint',23,'play')
    hit('resume',22,155,306,88)
    action(c,'重新开始',33,263,136,49,'blue',16,'replay')
    action(c,'回到首页',181,263,136,49,'white',16,'home')
    hit('restart',26,251,148,77)
    hit('home',176,251,148,77)
  })
}

function result(r,e,ui) {
  const best=e.newBest === true
  const title=e.practice?'练习结束':best?'刷新纪录！':'飞行结算'
  const stage=worlds[e.level || 'cloud']
  modal(r,null,title,437,(c,hit)=>{
    c.save()
    round(c,12,72,326,144,17)
    c.clip()
    c.fillStyle=gradient(c,73,144,best?'#ffe287':'#95e6ff','#fffdf0')
    c.fillRect(12,72,326,144)
    burst(c,98,145,'#ffffff47')
    oval(c,89,193,50,6,'#2f70aa26')
    r.drawBird({x:88,y:139,rotation:-0.11},0.12,0,'READY',1.72,ui.selectedSkin)
    for (const x of [30,144]) sparkle(c,x,110+x/6,10,'#ffe042')
    c.restore()
    label(c,stage.title,241,98,15,ink)
    const score=e.practice ? e.score-stage.mark : e.score
    label(c,score,241,146,51,'#ffbd27','center',151,ink,6)
    symbol(c,'trophy',190,192,13)
    label(c,'最佳  '+(e.bestScore || 0),209,192,14,ink,'left',111)
    if (e.practice) {
      label(c,'自由练习',175,253,18)
      label(c,'本局不计入金币和纪录',175,284,14,muted)
    } else {
      for(const [x,caption,value] of [[14,'本局金币',e.runCoins || 0],[181,'累计金币',e.totalCoins || 0]]) {
        box(c,x,231,155,72,15,'white','#aacbe1',1.5)
        label(c,caption,x+77,249,13,muted)
        symbol(c,'coin',x+32,278,17)
        label(c,value,x+97,278,22,ink,'center',97)
      }
    }
    circle(c,'home',46,365,26,'white')
    hit('home',14,330,64,75)
    const wide=e.practice
    action(c,'再飞一次',87,336,wide?230:176,57,'mint',20,'replay')
    hit('replay',81,327,wide?249:188,80)
    if (!wide) {
      circle(c,'share',304,365,26,'blue')
      hit('share',272,330,65,75)
    }
  },{warm:best})
}
module.exports = { box, label, shop, settings, club, paused, result }
