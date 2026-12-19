'use strict'

const { SKIN_DEFINITIONS, getSkinDefinition } = require('./skins')
const progress = require('./progress')
const { stages } = require('./worlds')
const { grade, trail } = require('./flight-art')
const ink = '#241d37', paper = '#fff3d6', mint = '#137957', coral = '#db4c39'

function box(ctx,x,y,w,h,r,fill,stroke = ink,weight = 2) {
  ctx.beginPath()
  ctx.moveTo(x+r,y)
  ctx.arcTo(x+w,y,x+w,y+h,r)
  ctx.arcTo(x+w,y+h,x,y+h,r)
  ctx.arcTo(x,y+h,x,y,r)
  ctx.arcTo(x,y,x+w,y,r)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.lineWidth = weight
    ctx.strokeStyle = stroke
    ctx.stroke()
  }
}

function label(ctx,value,x,y,size,color = ink,align = 'center',width = 310) {
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.textAlign = align
  ctx.font = 'bold ' + size + 'px "Microsoft YaHei","PingFang SC",sans-serif'
  ctx.fillText(String(value),x,y,width)
}

function button(ctx,value,x,y,w,h,color = mint,fg = 'white',size = 14) {
  box(ctx,x,y+3,w,h,11,ink,null)
  box(ctx,x,y,w,h,11,color)
  label(ctx,value,x+w/2,y+h/2,size,fg,'center',w-8)
}

// All modal coordinates, including hit testing, share this transform.
function modal(renderer, action, title, body) {
  const {ctx,width,height,safeTop} = renderer
  const top = Math.max(safeTop+39, (renderer.controlY || 0)+24)
  const s = Math.min((width-20)/350,(height-top-20)/580,1.2)
  const left = (width-350*s)/2, y = top+(height-top-580*s-14)/2
  const hit = (name,x,y0,w,h) => renderer.addTarget(name,{x:left+x*s,y:y+y0*s,width:w*s,height:h*s})
  ctx.save()
  ctx.fillStyle = 'rgba(24,20,49,0.61)'
  ctx.fillRect(0,0,width,height)
  renderer.addTarget(action+'-dismiss',{x:0,y:0,width,height})
  hit('panel-body',0,0,350,580)
  ctx.translate(left,y)
  ctx.scale(s,s)
  box(ctx,2,6,350,580,24,ink,null)
  box(ctx,0,0,350,580,24,paper,ink,3)
  label(ctx,title,18,29,20,ink,'left')
  button(ctx,'×',300,11,35,32,'#fffdf1',ink,24)
  hit(action+'-close',295,6,46,44)
  body(ctx,hit)
  ctx.restore()
}

function shop(renderer, ui) {
  const page = Math.max(0,Math.min(2,ui.shopPage || 0))
  const coins = Math.max(0,Math.floor(ui.totalCoins || 0))
  const owned = ui.ownedSkins || ['classic']
  const selected = ui.selectedSkin || 'classic'
  const cards = SKIN_DEFINITIONS.slice(page*6,page*6+6)
  const focus = getSkinDefinition(ui.previewSkin || (cards.some(s => s.id === selected) ? selected : cards[0].id))
  const color = grade(focus.id)
  modal(renderer,'shop','金币商店',(ctx,hit) => {
    box(ctx,184,13,101,31,15,'#ffcf54')
    renderer.drawMiniCoin(201,28,9)
    label(ctx,coins,245,29,15,ink,'center',60)
    box(ctx,14,57,322,134,18,color.paper)
    ctx.save()
    ctx.beginPath()
    ctx.arc(96,122,57,0,Math.PI*2)
    ctx.fillStyle = '#ffffff6b'
    ctx.fill()
    ctx.restore()
    const bird = {x:98,y:121+Math.sin(renderer.menuTime*3)*4,rotation:-0.05}
    ctx.save()
    box(ctx,16,59,318,130,16,'rgba(0,0,0,0)',null)
    ctx.clip()
    trail(ctx,bird,renderer.menuTime,focus.id,1.2)
    renderer.drawBird(bird,renderer.menuTime,Math.floor(renderer.menuTime*2)/2,'READY',1.75,focus.id)
    ctx.restore()
    box(ctx,176,72,54,21,10,color.color,null)
    label(ctx,color.title,203,83,12,'white')
    label(ctx,focus.name,176,114,20,ink,'left',149)
    label(ctx,owned.includes(focus.id) ? (focus.id === selected ? '正在使用' : '已收藏') :
      coins >= focus.price ? '可兑换 · '+focus.price+' 金币' : '还差 '+(focus.price-coins)+' 金币',
      176,140,13,color.color,'left',149)
    label(ctx,'轻点头像预览动作',176,165,12,'#504361','left')
    label(ctx,'鸟类图鉴  '+owned.length+' / 18',18,213,15,ink,'left')
    button(ctx,ui.randomSkin ? '随机装备 ✓' : '随机装备',222,199,111,26,ui.randomSkin ? mint : '#fffdf1',ui.randomSkin ? 'white' : ink,12)
    hit('random-skin',217,194,122,37)
    cards.forEach((skin,i) => {
      const x = 14+i%3*109, y = 238+Math.floor(i/3)*137
      const active = skin.id === selected
      const have = owned.includes(skin.id)
      const preview = skin.id === focus.id
      const gradeColor = grade(skin.id)
      box(ctx,x,y,103,130,13,preview ? gradeColor.paper : '#fffdf1',preview ? gradeColor.color : '#826a57',preview ? 3 : 1.5)
      box(ctx,x+9,y+8,23,5,2.5,gradeColor.color,null)
      renderer.drawSkinPreview(x+51.5,y+39,23,skin)
      label(ctx,skin.name,x+51.5,y+77,13)
      hit('preview:'+skin.id,x,y,103,89)
      const buy = coins >= skin.price
      button(ctx,active ? '已装备' : have ? '装备' : '兑换 '+skin.price,x+7,y+91,89,28,
        active ? mint : have ? '#2476bc' : buy ? coral : '#e4d5be',!have && !buy ? ink : 'white',13)
      hit((have ? 'skin-select:' : 'skin-buy:')+skin.id,x+3,y+89,97,39)
    })
    label(ctx,'第 '+(page+1)+' / 3 页',175,541,15)
    for (const [x,text,dir] of [[15,'上一页','prev'],[241,'下一页','next']]) {
      button(ctx,text,x,521,94,36,'#fffdf1',ink)
      hit('shop-'+dir,x-3,514,100,49)
    }
  })
}

const tabs = [['daily','每日'],['badges','成就'],['routes','航线'],['rank','好友榜']]
function toolbar(renderer, layout, ui) {
  const s = layout.scale, c = renderer.ctx
  const y = layout.playBottom - 77*s
  c.save()
  c.translate(renderer.width/2-170*s,y)
  c.scale(s,s)
  tabs.forEach(([id,text],i) => {
    const x = 86*i
    button(c,text,x,0,80,43,i === 2 ? '#ffce59' : '#fff5dc',ink,16)
    if (id === 'daily' && ui.progress && !ui.progress.claimed.includes('check')) {
      box(c,x+67,-3,12,12,6,coral)
    }
    renderer.addTarget('club:'+id,{x:renderer.width/2+(x-172)*s,y:y-4*s,width:84*s,height:54*s})
  })
  c.restore()
}
function club(renderer,ui) {
  const p = ui.progress || progress.load(null)
  const best = ui.bestScore || 0
  const tab = ui.clubTab
  modal(renderer,'club','飞行俱乐部',(c,hit) => {
    label(c,(ui.totalCoins||0)+' 金币',281,30,14,mint,'right',121)
    tabs.forEach(([id,text],i)=>{
      const x = 14+82*i
      button(c,text,x,59,76,35,tab === id ? mint : '#fffdf1',tab === id ? 'white' : ink,14)
      hit('club:'+id,x-2,54,80,47)
    })
    if (tab === 'routes') {
      label(c,'自由练习不累计金币、任务和纪录',175,124,14)
      stages.forEach((stage,i) => {
        const y = 148+i*82
        box(c,14,y,322,72,12,'#fffdf1')
        box(c,24,y+10,47,52,10,stage.accent,null)
        label(c,'0'+(i+1),47,y+36,21,'white')
        label(c,stage.title,82,y+22,16,ink,'left',96)
        label(c,stage.mark+' 分',235,y+22,13,stage.accent,'right',52)
        label(c,stage.hint,82,y+48,11,ink,'left',159)
        button(c,'练习',252,y+15,73,39,stage.accent)
        hit('practice:'+stage.id,246,y+4,86,64)
      })
      return
    }
    if (tab === 'rank') {
      label(c,'我的本机纪录   '+best+' 分',175,129,19)
      box(c,14,155,322,287,15,'#fffdf1')
      if (ui.rankCanvas) c.drawImage(ui.rankCanvas,20,161,310,275)
      else {
        label(c,ui.rankError || '好友榜暂未同步',175,267,18,ink)
        label(c,'显示同玩好友的前六名',175,306,14,mint)
      }
      label(c,'同步时会把最高分保存至微信并读取同玩好友排名',175,471,12)
      button(c,'同步并查看好友榜',65,502,220,49)
      hit('sync-rank',61,495,228,63)
      return
    }
    const badges = tab === 'badges'
    const items = progress.rows(p,best,(ui.ownedSkins || ['classic']).length,badges)
    if (!badges) {
      box(c,14,114,322,77,12,'#ffdb80')
      label(c,'今日飞行  '+p.runs+' 局',28,137,18,ink,'left')
      label(c,'今日最高 '+p.score+' 分     ·     已赚 '+p.coins+' 金币',28,169,14,ink,'left')
    }
    items.forEach(({id,title,value,goal,reward,done},i) => {
      const y = badges ? 113+i*62 : 205+i*79
      const h = badges ? 55 : 70
      const unlocked = value >= goal
      box(c,14,y,322,h,12,done ? '#dbebd5' : '#fffdf1')
      label(c,title,26,y+h/2-10,14,ink,'left',196)
      const status = id === 'check' ? '七天循环' : Math.min(value,goal)+' / '+goal
      label(c,status+'   ·   +'+reward+' 金币',26,y+h/2+12,12,mint,'left',192)
      button(c,done ? '已领取' : unlocked ? '领取' : '未完成',237,y+h/2-17,88,32,
        done ? '#c2dfba' : unlocked ? mint : '#e6d8c0',unlocked&&!done?'white':ink)
      if (unlocked && !done) hit('claim:'+id,225,y+2,106,h-4)
    })
    label(c,ui.rewardNote || (badges ? '每项成就仅可领取一次' : '按本机日期更新，正式局结束后计入进度'),175,552,12,mint)
  })
}

module.exports = { box, label, button, modal, shop, toolbar, club }
