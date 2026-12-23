'use strict'

const { SKIN_DEFINITIONS, getSkinDefinition } = require('./skins')
const { grade, trail } = require('./flight-art')
const { stages,worlds,unlockedMark } = require('./worlds')
const { sparkle } = require('./scenery')
const progress = require('./progress')
const {
  ink,muted,box,oval,label,gradient,round,path,symbol,circle,action,medal,timber,bolt
} = require('./ui-kit')

function banner(c,w,warm) {
  const rim=warm?'#763036':'#142c54'
  const band=warm?['#ffb638','#ff642c','#dc3540']:['#4ad9ff','#1499ec','#215bc0']
  for(const side of [-1,1]) {
    c.save()
    c.translate(w/2,0)
    c.scale(side,1)
    path(c,[144,17,182,24,175,42,182,60,154,54,144,38],
      warm?'#c52a3b':'#1445a3',rim,2.4)
    path(c,[147,26,173,49,157,56,143,47],rim)
    c.restore()
  }
  box(c,-1,1,w+2,57,19,'#bf602c',rim,3)
  box(c,-1,-4,w+2,58,19,gradient(c,-4,58,'#fffcd3','#ffce3e','#ffb13f'),rim,2.5)
  box(c,2,-1,w-4,52,16,gradient(c,-1,52,...band),rim,1.6)
  c.beginPath()
  c.moveTo(5,23)
  c.quadraticCurveTo(6,2,21,2)
  c.lineTo(w-21,2)
  c.quadraticCurveTo(w-5,2,w-5,21)
  c.quadraticCurveTo(175,8,5,23)
  c.fillStyle='#fffad22e'
  c.fill()
  for(let j=0;j<31;j++) box(c,22+j*10,45,5,1.2,0.6,'#fffbcd75')
}
function prize(c) {
  for(const d of [-1,1]) {
    c.save()
    c.translate(175,-16)
    c.scale(d,1)
    path(c,[4,-1,33,-8,60,-20,54,-6,46,-2,50,-1,39,8,31,9,33,12,22,16,4,11],
      gradient(c,-17,31,'#fffad6','#fffdf7','#94ceff'),ink,2.8)
    path(c,[18,2,51,-11,40,-2,28,1,42,1,29,6,21,7],'#9acfff')
    c.restore()
  }
  medal(c,175,-18,25)
  sparkle(c,165,-25,6,'#fff')
}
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
  const fade=options.fade == null ? 1 : options.fade
  c.fillStyle='rgba(15,30,70,'+0.58*fade+')'
  c.fillRect(0,0,r.width,r.height)
  if (kind) {
    r.addTarget(kind+'-dismiss',{x:0,y:0,width:r.width,height:r.height})
    hit('panel-body',0,0,width,height)
  }
  c.translate(x,y)
  c.scale(k,k)
  box(c,0,9,width,height,26,'#13295769')
  timber(c,0,0,width,height+5,24)
  box(c,5,6,width-10,height-7,20,'#ffcf75','#6c392e',2)
  const paper=options.warm ? ['#fffbea','#ffe5a8'] : ['#fffef5','#ffefce']
  box(c,8,9,width-16,height-13,18,gradient(c,0,height,...paper),'#cc8241',1.5)
  for(const x of [18,width-18]) bolt(c,x,height-14,3.3)
  if (options.warm) confetti(c,r.menuTime)
  banner(c,width,options.warm)
  if (kind) {
    const key={club:'badges',shop:'shop',settings:'gear'}[kind]
    symbol(c,key,28,23,19)
    label(c,title,52,24,21,'#fff','left',134,'#194886',4)
    if (options.coins!==undefined) {
      box(c,190,10,100,27,14,'#173f7b','#b9e8ff',1.4)
      symbol(c,'coin',197,24,16)
      label(c,options.coins,248,24,15,'white','center',69)
    }
    circle(c,'close',321,23,18,'coral')
    hit(kind+'-close',297,3,48,49)
  } else {
    if (options.warm) prize(c)
    const edge=options.warm?'#902039':'#194886'
    label(c,title,175,27,25,edge,'center',226,edge,5)
    label(c,title,175,25,25,'#fff','center',226,edge,4.7)
    for (const x of [38,312]) medal(c,x,24,15)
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
function podium(c,x,y,t,warm) {
  const shadow=0.83+0.12*Math.sin(t*3)
  c.save()
  c.translate(x,y)
  oval(c,0,6,58,7,'#4e609433')
  oval(c,0,3,54,7.7,warm?'#d4731c':'#489ab7',warm?'#ab5730':'#4374a6',1.4)
  oval(c,0,-1,54,7.5,warm?'#ffda64':'#8be8ff','#fff',1.6)
  oval(c,0,-2,48,5.5,warm?'#fff1a8':'#e6ffff')
  oval(c,0,-2,34*shadow,3.8,warm?'#ae51234d':'#31619b57')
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
    oval(c,95,143,63,62,'#ffffff55','#ffffff91',2)
    for(const [x,y,r] of [[9,186,24],[38,198,20],[57,206,18],[150,206,21],[170,197,15]]) {
      oval(c,x,y,r,r,'#ffffffbf')
    }
    podium(c,95,201,r.menuTime,color.stars>=3)
    for (const [x,y,size] of [[31,111,9],[157,93,6],[157,179,9],[41,180,5]]) sparkle(c,x,y,size,'#ffc634')
    const bird={x:97,y:138+Math.sin(r.menuTime*3)*3,rotation:-0.06}
    trail(c,bird,r.menuTime,focus.id,1.25)
    r.drawBird(bird,r.menuTime%0.85,0,'READY',1.86,focus.id)
    c.restore()
    box(c,11,69,328,149,18,null,'#84b5d6',1.5)
    box(c,184,85,59,22,11,color.color)
    label(c,color.title,214,96,13,'white')
    for(let j=0;j<color.stars;j++) medal(c,256+j*18,95,8)
    label(c,focus.name,184,129,21,ink,'left',146)
    const have=owned.includes(focus.id)
    const status=have ? (focus.id === selected ? '已装备' : '已收藏') :
      coins>=focus.price ? '可兑换 · '+focus.price+' 金币' : '还差 '+(focus.price-coins)+' 金币'
    label(c,status,184,159,14,color.color,'left',147)
    path(c,[184,177,321,177],null,color.color+'40',1)
    label(c,'轻点下方小鸟预览',184,193,12,muted,'left')
    label(c,'我的收藏  '+owned.length+' / '+SKIN_DEFINITIONS.length,15,243,15,ink,'left')
    action(c,'随机装备',223,228,110,26,ui.randomSkin?'mint':'white',13,ui.randomSkin?'check':null)
    hit('random-skin',217,223,121,37)
    cards.forEach((skin,i)=>{
      const x=11+i%3*111,y=268+Math.floor(i/3)*136
      const equipped=selected===skin.id, preview=focus.id===skin.id, ownedSkin=owned.includes(skin.id)
      const tint=grade(skin.id)
      box(c,x,y+3,105,128,15,preview?'#ce701b':'#b68b60')
      box(c,x,y,105,128,15,gradient(c,y,97,tint.paper,'#fff'),preview?'#d46a18':tint.color,preview?3:1.5)
      box(c,x+2,y+2,101,124,13,null,preview?'#ffdf42':'#fff',2)
      oval(c,x+53,y+60,26,3.7,tint.color+'29')
      if(preview) {
        sparkle(c,x+16,y+59,5,'#ffb11c')
        sparkle(c,x+89,y+30,5,'#ffb11c')
      }
      if (equipped) {
        oval(c,x+91,y+14,10,10,'#1eaf72','white',1.5)
        symbol(c,'check',x+91,y+14,10)
      }
      const stars=tint.stars
      for (let j=0;j<stars;j++) medal(c,x+10,y+12+j*11,5)
      r.drawSkinPreview(x+53,y+39,21.5,skin)
      label(c,skin.name,x+52.5,y+76,13,ink,'center',98)
      hit('preview:'+skin.id,x,y,105,87)
      const tone=equipped?'mint':ownedSkin?'blue':coins>=skin.price?'gold':'gray'
      action(c,equipped?'已装备':ownedSkin?'装备':'兑换 '+skin.price,x+8,y+89,89,29,tone,ownedSkin ? 14 : 12,ownedSkin?null:'coin')
      hit((ownedSkin?'skin-select:':'skin-buy:')+skin.id,x+3,y+87,99,40)
    })
    for (let n=0;n<pageCount;n++) {
      const x=175+(n-(pageCount-1)/2)*24
      box(c,x-(n===page?10:5),566,n===page?20:10,10,5,n===page?'#ba6229':'#e0b57e')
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
      box(c,14,y,322,66,17,gradient(c,y,66,'#fff','#fff9ed'),'#dda975',1.6)
      circle(c,key,50,y+31,21,on?'blue':'gray')
      label(c,name,89,y+33,19,ink,'left')
      const track=on?['#087d55','#27c266','#94e058']:['#546884','#94aec2','#acc5dc']
      box(c,236,y+15,82,36,18,gradient(c,y+15,36,...track),ink,2)
      oval(c,on?299:255,y+33,15,15,gradient(c,y+18,29,'#fff','#fff','#b6d2ea'),ink,1.8)
      label(c,on?'开':'关',on?257:296,y+33,15,'white','center',22,on?'#157148':'#56738e',2)
      hit('settings-'+key,14,y,322,66)
    })
  })
}
const tabs=[['daily','每日'],['badges','成就'],['routes','航线'],['rank','好友榜']]

// The left side of a route is a full-bleed scene. Fade the right edge
// behind the title so even the night sky leaves dark text legible.
function vista(c,atlas,i,x,y,wide) {
  c.save()
  c.translate(x,y)
  const h=wide?75:60, w=wide?328:65
  round(c,0,0,w,h,14)
  c.clip()
  const tint=['#e7ffe9','#f4ecff','#ddfaff','#fff1dc','#e0f4ff'][i]
  c.fillStyle=tint
  c.fillRect(0,0,w,h)
  if (atlas) {
    c.drawImage(atlas,0,160*i+4,224,152,0,0,h*112/76,h)
    if (wide) {
      const glow=c.createLinearGradient(49,0,108,0)
      if (glow && glow.addColorStop) {
        glow.addColorStop(0,tint+'00')
        glow.addColorStop(0.59,tint+'f0')
        glow.addColorStop(1,tint)
        c.fillStyle=glow
        c.fillRect(49,0,w-49,h)
      }
    }
  } else {
    symbol(c,'routes',32,h/2,23)
  }
  c.restore()
  box(c,x,y,w,h,14,null,stages[i].accent+'8f',1.6)
}
function routes(c,hit,atlas,mark) {
  const count=stages.filter(s=>s.mark<=mark).length
  const complete=count===stages.length
  label(c,'已解锁 '+count+'/'+stages.length,23,135,14,ink,'left')
  for (let i=0;i<stages.length;i++) {
    box(c,99+i*15,130,12,10,4,i<count?'#5bcc4b':'#c7d5e0',i<count?'#19804b':'#94abc1',1)
  }
  label(c,complete?'冰原开启无尽挑战':'每关拿到 150 分通关',325,135,14,muted,'right',146)
  stages.forEach((stage,i)=>{
    const y=161+i*84
    const locked=stage.mark>mark, cleared=stage.mark<mark
    box(c,11,y+3,328,75,15,'#9e6a393d')
    vista(c,atlas,i,11,y,true)
    if (locked) box(c,12,y+1,326,73,14,'#e1e8f299')
    else if (!cleared) box(c,11,y,328,75,14,null,stage.accent,2.5)
    label(c,stage.title,95,y+24,16,locked?muted:ink,'left',83)
    const accent=locked?muted:cleared?'#167951':stage.accent
    box(c,179,y+12,63,23,11,accent+'19',accent+'61',1)
    label(c,cleared?'已通关':'第 '+(i+1)+' 关',210,y+24,13,accent,'center',55)
    const hint=locked?'通关「'+stages[i-1].title+'」后解锁':stage.hint
    label(c,hint,95,y+50,12,muted,'left',150)
    if (locked) {
      box(c,252,y+19,78,37,16,'#d5e0ed','#94aac2',1.5)
      symbol(c,'lock',268,y+37,11)
      label(c,'未解锁',302,y+38,13,muted)
    } else {
      action(c,cleared?'重玩':complete?'无尽':'闯关',254,y+18,74,35,cleared?'blue':'mint')
      hit('route:'+stage.id,246,y+6,90,63)
    }
  })
}
function rank(c,hit,ui,best) {
  symbol(c,'trophy',97,151,20)
  label(c,'本机纪录  '+best+' 分',129,151,18,ink,'left',175)
  box(c,14,185,322,287,15,'white','#a4c8df',1.6)
  if (ui.rankCanvas) c.drawImage(ui.rankCanvas,20,191,310,275)
  else {
    oval(c,175,281,63,63,gradient(c,218,126,'#fff2b2','#ffbe62'),'#d6833c',2)
    oval(c,175,281,57,57,'#fffadc','#fff',2)
    for (const [x,y] of [[106,285],[232,238],[119,228],[248,307]]) sparkle(c,x,y,9,'#ffbd17')
    symbol(c,'rank',175,281,47)
    label(c,ui.rankError || '好友榜暂未同步',175,361,18)
    label(c,'这里将显示同玩好友的前六名',175,395,14,muted)
  }
  label(c,'同步时会把最高分保存至微信并读取同玩好友排名',175,497,12,muted)
  action(c,'同步并查看好友榜',62,523,226,49,'mint',18)
  hit('sync-rank',56,516,238,64)
}
function insignia(c,id,y,atlas) {
  const levels={first:0,orbit:1,ocean:2,lava:3,ice:4}
  const glyphs={check:'daily',flights:'routes',gold:'coin',challenge:'trophy',collector:'shop',all:'badges'}
  const i=levels[id]
  oval(c,40,y+2,20,20,'#bc7435')
  oval(c,40,y,20,20,gradient(c,y-20,40,'#fffeb0','#ffb628'),'#a85326',1.3)
  if(i!==undefined && atlas) {
    c.save()
    oval(c,40,y,17.5,17.5,'#fff')
    c.clip()
    c.drawImage(atlas,0,i*160+4,142,152,22.5,y-18,35,37)
    c.restore()
  } else symbol(c,glyphs[id] || 'badges',40,y,17)
}
function rewards(c,hit,ui,best,badges,atlas) {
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
    const edge=done?'#82cba6':unlocked?'#f2a739':'#e0ba89'
    box(c,12,y+2,326,h,14,'#9a5b342e')
    box(c,12,y,326,h,14,done?'#e3f8eb':gradient(c,y,h,'#fff',unlocked?'#fff4c9':'#fff9ef'),edge,1.3)
    insignia(c,id,y+h/2-1,atlas)
    label(c,title,69,y+h/2-11,14,ink,'left',160)
    if (id==='check') label(c,'七天循环',69,y+h/2+13,12,muted,'left')
    else {
      const bar=y+h/2+5
      box(c,69,bar,86,15,7.5,'#c5d6e5','#8da8bd',1)
      const filled=86*Math.min(1,value/goal)
      const meter=unlocked?['#65f187','#20ae68']:['#75eaff','#2994ee']
      if (filled>0) box(c,69,bar,filled,15,7.5,gradient(c,bar,15,...meter))
      label(c,Math.min(value,goal)+' / '+goal,112,bar+7.5,11,'white','center',80,ink,2.5)
    }
    symbol(c,'coin',171,y+h/2+12,10.5)
    label(c,'+'+reward,183,y+h/2+12,13,'#865018','left',44)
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
    if (tab==='routes') routes(c,hit,r.sprites.vistas,unlockedMark(best,ui.progress && ui.progress.routeMark))
    else if (tab==='rank') rank(c,hit,ui,best)
    else rewards(c,hit,ui,best,tab==='badges',r.sprites.vistas)
  },{coins:ui.totalCoins || 0})
}

function paused(r,engine) {
  modal(r,null,'飞行暂停',365,(c,hit)=>{
    vista(c,r.sprites.vistas,worlds[engine.level || 'cloud'].number-1,46,80,false)
    label(c,worlds[engine.level || 'cloud'].title,130,97,19,ink,'left',185)
    label(c,'飞行时间  '+r.formatTime(engine.elapsedSeconds || 0),130,125,15,muted,'left')
    action(c,'继续飞行',33,165,284,62,'mint',23,'play')
    hit('resume',22,155,306,88)
    action(c,'重新开始',33,263,136,49,'blue',16,'replay')
    action(c,'回到首页',181,263,136,49,'white',16,'home')
    hit('restart',26,251,148,77)
    hit('home',176,251,148,77)
  })
}

function confetti(c,t) {
  const colors=['#ff4e64','#ffd332','#65e8ff','#85f454','#ec79f8']
  for (let i=0;i<28;i++) {
    const phase=(i*0.618+t*(0.37+i%3*0.09))%1
    const x=9+(i*47%112)+9*Math.sin(7*phase+i)
    c.save()
    c.translate(i%2?350-x:x,-77+phase*159)
    c.rotate(phase*9+i)
    c.globalAlpha=Math.min(1,phase*5,(1-phase)*5)
    box(c,-2,-5,4,9,1,colors[i%5],'#46203555',0.9)
    c.restore()
  }
}
function result(r,e,ui) {
  const best=e.newBest === true
  const title=best?'刷新纪录！':'飞行结算'
  const stage=worlds[e.level || 'cloud']
  modal(r,null,title,437,(c,hit)=>{
    c.save()
    round(c,12,72,326,144,17)
    c.clip()
    c.fillStyle=gradient(c,73,144,best?'#ffe287':'#95e6ff','#fffdf0')
    c.fillRect(12,72,326,144)
    burst(c,98,145,'#ffffff47')
    podium(c,90,197,r.menuTime,best)
    r.drawBird({x:88,y:138+Math.sin(r.menuTime*3)*3,rotation:-0.11},0.12,0,'READY',1.72,ui.selectedSkin)
    for (const [x,y] of [[32,115],[150,155],[125,93],[42,164]]) {
      sparkle(c,x,y,7+3*Math.cos(r.menuTime*3+x),'#fff')
      sparkle(c,x,y,5+2*Math.cos(r.menuTime*3+x),'#ffc520')
    }
    c.restore()
    box(c,190,84,102,26,13,stage.accent,'#fff',1.6)
    label(c,stage.title,241,97,14,'white')
    const score=e.runScore == null ? e.score : e.runScore
    label(c,score,241,150,51,'#b76032','center',151,ink,6)
    label(c,score,241,146,51,gradient(c,126,40,'#fff7a2','#ffcd2f','#ff921f'),'center',151,ink,5)
    symbol(c,'trophy',190,192,13)
    label(c,'最佳  '+(e.bestScore || 0),209,192,14,ink,'left',111)
    for(const [x,caption,value] of [[14,'本局金币',e.runCoins || 0],[181,'累计金币',e.totalCoins || 0]]) {
      box(c,x,234,155,72,15,'#ba784560')
      box(c,x,231,155,72,15,gradient(c,231,72,'#ffffff','#fff7e6'),'#db9a52',1.5)
      label(c,caption,x+77,249,13,muted)
      symbol(c,'coin',x+32,278,17)
      label(c,value,x+97,278,22,ink,'center',97)
    }
    circle(c,'home',46,365,26,'white')
    hit('home',14,330,64,75)
    action(c,'再飞一次',87,336,176,57,'mint',20,'replay')
    hit('replay',81,327,188,80)
    circle(c,'share',304,365,26,'blue')
    hit('share',272,330,65,75)
  },{warm:best,fade:e.resultFade})
}
module.exports = { box, label, shop, settings, club, paused, result }
