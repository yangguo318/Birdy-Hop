'use strict'

// Each cell is one pixel on a 32 × 32 grid. The columns sweep from a
// raised wing to a lowered wing. The rows are open, blinking and hurt.
const SIZE = 32
const MIDDLE = 8
const FACE = { OPEN:0, BLINK:1, HURT:2 }
const colors = {
  k:'#211d38', n:'#34345a', b:'#3a5994', B:'#387df4', c:'#37bef6', C:'#92edff',
  w:'#fffdf1', i:'#c4d7f8', a:'#ffe9b6', y:'#ffdc38', Y:'#fff68c', o:'#ffa128',
  O:'#ef6425', r:'#ff4743', R:'#bd2649', s:'#ff9875', p:'#ff84ad', P:'#f6387b',
  f:'#ffd2cf', m:'#70ffc2', g:'#26c88f', G:'#148575', t:'#19daca', T:'#1286b4',
  v:'#6944bd', V:'#a56afb', l:'#ecbfff', h:'#a95437', H:'#603146', d:'#ea9142'
}

// Paint a stamp over the preceding layer. A one-pixel outline follows the
// silhouette, including the inner edges of forked tails and bent bills.
function sprite(id, pose, face) {
  const pixels = Array(SIZE*SIZE).fill('.')
  function put(x,y,c) {
    if (x<0 || x>=SIZE || y<0 || y>=SIZE || !colors[c]) throw Error(id+' invalid pixel '+[x,y,c])
    pixels[y*SIZE+x]=c
  }
  function stamp(x,y,rows,outline=false) {
    const lines=rows.split('/')
    if (outline) {
      lines.forEach((row,j)=>{
        for (let i=0;i<row.length;i++) if (row[i]!=='.') {
          put(x+i-1,y+j,'k')
          put(x+i+1,y+j,'k')
          put(x+i,y+j-1,'k')
          put(x+i,y+j+1,'k')
        }
      })
    }
    lines.forEach((row,j)=>{
      for (let i=0;i<row.length;i++) if (row[i]!=='.') put(x+i,y+j,row[i])
    })
  }
  const layer=(x,y,rows)=>stamp(x,y,rows,true)
  // Rounded, stepped contours with a single shadow band.
  function oval(x,y,w,h,main,shade=main,outline=true) {
    const rows=[]
    for (let i=0;i<h;i++) {
      const span=Math.sqrt(1-((2*i+1-h)/h)**2)
      const margin=Math.round(w*(1-span)/2)
      const len=w-2*margin
      const rim=i>=h-2 ? len : i>=h*0.56 ? Math.min(2,len) : 0
      rows.push('.'.repeat(margin)+shade.repeat(rim)+main.repeat(len-rim))
    }
    stamp(x,y,rows.join('/'),outline)
  }
  function eye(x,y,base) {
    if (base) oval(x-1,y-1,7,8,base,base,false)
    const pupil=['.kkk./kwwkk/kwwkk/kkkkk/kbbbk/.kkk.',
      '...../...../k...k/.kkk./...../.....',
      '...../kk.kk/.kkk./.kkk./kk.kk/.....'][face]
    stamp(x,y,pupil)
  }
  function beak(x,y) {
    layer(x,y,'.yyo/yyooo/OOOO/.Or')
  }
  function blush(x,y) {
    stamp(x,y,'sss/ss')
  }
  function flower(x,y) {
    layer(x,y,'..rr.g/rprrgm/.ryyr./.ryor./.r.rr')
  }
  // A rigid shoulder and three stepped feather tips. The span shortens
  // toward the ends of the stroke. Mirror it for the front-facing owl.
  function wing(x,y,palette,shape='round',mirror=false) {
    const feathers={
      round:['.aaaaaaaa.', 'aaaaaaabbb','.aaaabbbbb','bbbbbbbbbb','.aaabbbbbc','..bbbbccc.','....ccc...'],
      swift:['aaaa......','.aaaaaaa..','..aaabbbb.','.bbbbbbbbb','..aaabbbbb','....bbbbcc','......ccc.'],
      fin:['...aaaaa','..aaaabbb','.aaabbbbb','bbbbbbbcc','bbbcccc','.cc'],
      small:['.aaaa..','aaaaabb','.abbbbb','..bbbbc','...ccc.']
    }[shape]
    const angle=(pose-MIDDLE)*0.125
    const cos=Math.cos(angle), sin=Math.sin(angle)
    const rows=[]
    // Inverse sampling keeps the wing solid at diagonal angles.
    for (let dy=-13;dy<=13;dy++) {
      let row=''
      for (let dx=-13;dx<=13;dx++) {
        const along=(mirror ? -dx : dx)
        const j=Math.round(along*sin+dy*cos)+(feathers.length>>1)
        const i=Math.round(along*cos-dy*sin)+feathers[0].length-2
        const pixel=feathers[j] && feathers[j][i]
        row+=pixel && pixel!=='.' ? palette['abc'.indexOf(pixel)] : '.'
      }
      rows.push(row)
    }
    layer(x-13,y-13,rows.join('/'))
  }

  switch (id) {
    case 'classic':
      layer(3,16,'ccc.../.cccBB/..BBBB/.BBBB./ccc...')
      oval(7,7,19,18,'y','o')
      stamp(12,20,'..YYYYYYYYYY/.YYYYYYYYYY/YYYYYYYYYY/.aaaaaaaa')
      stamp(10,11,'..YY/.Y')
      layer(12,4,'yyy..yy/.yyy.yo/..yyyyy/...yyyy')
      stamp(13,7,'yyyyyyy/YYyyyyy')
      stamp(10,17,'BBBBBBBBBBBBBBB/cccccccccccccc/BBBBBBBBBBBBBB')
      eye(19,10)
      blush(16,15)
      beak(25,14)
      wing(11,17,'srR')
      break
    case 'sunset':
      layer(3,18,'rRRRRR/.rRRRR/..RRRR/.rRR../rR....')
      oval(7,7,19,17,'r','R')
      layer(10,4,'rrr.../..rrrs/rr.rrrr/.rrrrrrrr/..rrrrrrrr')
      stamp(12,8,'rrrrrrrr/rrrrrr')
      stamp(13,18,'..ooooooo/.oyyyyyyyy/oyyyyyyyy/.ooooooo')
      oval(15,10,11,10,'n','n',false)
      stamp(17,11,'..wwwww/.wwwwwww/.wwwwwww/wwwwwwww/wwwwwwww/.wwwwwww/..wwwww')
      eye(19,11)
      stamp(17,10,'kk..../..kk')
      beak(25,15)
      wing(13,17,'orR','swift')
      break
    case 'sky':
      layer(2,11,'bb......./.bbB...../..bbBB.../...bbBBbb/....bbBBb/.....bbbb/.....bbbb/....bbbb./...bbb.../..bbb..../.bb....../b........')
      oval(9,10,17,12,'b','n')
      oval(16,8,10,11,'B','b')
      stamp(15,11,'bBBB/bBBB/bBBB/bBBB')
      stamp(13,14,'........CCCC/......wwwwww/....wwwwwwww/..wwwwwwwww/wwwwwwwwwww/.iiiiiiiii/...iiiii')
      layer(15,16,'rr......../.rrrrrrrrr/..RRRRRRR./..rR....../.rR.......')
      eye(20,9,'C')
      beak(25,13)
      wing(14,15,'cBb','swift')
      break
    case 'mint':
      layer(4,17,'.....GG/....gGG/...gGG/..gGG/.gGG/ggGG/..G/.G')
      oval(9,11,13,11,'g','G')
      oval(14,7,10,10,'m','g')
      stamp(14,12,'ggmmmm/gggmmm/.ggppppp/...Ppppp/...PPPP/....RR')
      eye(17,8)
      stamp(23,10,'....kkk/..kkk../kkk....')
      wing(13,15,'Ymg','swift')
      break
    case 'strawberry':
      stamp(3,21,'.......kk/....kkk../.kkk...kk/k...kkk../.kkk.....')
      oval(7,17,13,8,'p','P')
      layer(15,10,'ppppp/.pppp/..pppp/...ppp/...fppp/....fpp/....fpp/....fpp/....ppp/...ppp/..pppp/.pppp/pppp')
      oval(15,5,10,9,'p','p')
      stamp(15,13,'..ppp/...pp/....pp/.....p/.....p/.....p/.....p/pppppp/ppppp/pppp')
      layer(23,11,'aaa.../aaaww./aaakkk/.akkkk/..kkkk/....kk')
      eye(18,7)
      flower(13,4)
      wing(13,20,'fpP')
      break
    case 'sailor':
      layer(4,17,'..nnnn/nnnnnn/..nnnn/....nn')
      oval(7,8,17,16,'n','k')
      oval(12,10,12,13,'w','i',false)
      layer(12,5,'.wwwcwww/wwwwBwwww/wwwcBcwww/.wwBBBww/..BBBBBB')
      stamp(12,17,'BBBBBBBBBBB/.cccccccccc/..BB.BBBBB/..BB/..cB')
      eye(17,11)
      layer(23,13,'yoor../yyorr./yyorrr/ooRrrr/oooRRR')
      wing(10,17,'bnk','fin')
      break
    case 'starlight':
      for (const [x,y] of [[5,7],[3,13],[4,19]]) {
        layer(x,y,'..gggg.../.ggggggg./ggyyggggg/gyBnygggg/gyBnygggG/ggyyggGG./.ggGGG...')
      }
      oval(12,14,13,11,'v','n')
      oval(18,8,9,10,'V','v')
      stamp(18,14,'...VVVV/..VVVVV/..vVVVV/..vVVVV/..vvvV/..vvv')
      stamp(17,4,'tk..t..t/.k..k.k./..k.k.k./...kkk..')
      stamp(18,18,'..Y../.YYY./..o..')
      eye(21,9,'l')
      layer(26,12,'yy./yyo/oo.')
      wing(16,20,'lVv')
      break
    case 'pumpkin':
      layer(5,16,'yy.../yyyoo/.oooo/.oooo/..ooo')
      oval(8,11,17,14,'o','O')
      oval(12,7,13,13,'o','o')
      stamp(12,15,'oooooo/ooooooo/ooooooo/..oooooo/.yyyyyyy/yyyyyyyyy/yyyyyyyyy/.yyyyyyy')
      layer(12,4,'ggg...gg/.mgg.gg./..gggg../...GG...')
      eye(18,10)
      blush(16,15)
      layer(23,14,'ooo..o/oyyyyy/OOOOO./.OOO..')
      wing(13,18,'Yyo')
      break
    case 'snow':
      layer(10,22,'ooo...ooo/oooo.oooo')
      oval(8,6,16,18,'n','b')
      oval(12,9,12,14,'w','i',false)
      layer(4,17,'..ssrrr/rrrrRRR/.rrR.../rrR....')
      stamp(11,16,'rrrrrrrrrrrrr/ssrrrrrssrrrr/RRrrrrrRRrrrr')
      layer(10,5,'...CCCCCC/.CCccccccC/Ccc.....cc/cc/cc')
      oval(8,10,6,6,'C','c')
      eye(17,10)
      beak(23,13)
      wing(13,18,'cbn','fin')
      break
    case 'royal':
      layer(5,20,'....iiiii/...wwwww/.wwwwwii/wwwiii/.ii')
      layer(7,5,'yy...yy/.yyy..yy/..yyy.Yyy/...yyyyyy/....oyyyy')
      oval(9,10,15,14,'w','i')
      oval(14,7,12,12,'w','w')
      stamp(13,12,'..wwwww/..wwwww/.wwwwww/wwwwwww/wwwwwww/wwwwwww/wwwwwww')
      layer(16,3,'....Y.../y..YYY..y/yy.YrY.yy/.yyyyyyy/.oooRooo')
      eye(19,10)
      oval(15,14,4,4,'o','o',false)
      layer(24,13,'nnn./nbnn/nnnnn/..nnn/...nn/...n')
      wing(14,17,'wai')
      break
    case 'pirate':
      layer(4,19,'...BBBBB/..cccBBB/.cccbbb./ccbbbR../..bRR.../.RR.....')
      oval(9,11,15,12,'r','R')
      oval(13,7,13,12,'r','r')
      stamp(13,13,'rrrrwwwwwwww/rrrwwwwwwwww/rrrwwwwwwww/rrrrwwwwww/rrrrrrrr')
      layer(9,6,'rr..../.rRRr./..rRRr/.rr.../r.....')
      layer(13,5,'....rrrrr.../..rrrrrrrrr./.rrrwwwrrrrr/rrrrwkwrrrrr/rrrrwwwrrrrr/rrRRRwRRRRRR')
      stamp(14,10,'kk..../..kk.../..kkkkk/...kkkk/....kk')
      eye(20,10,'w')
      layer(25,11,'yy../Yyyo/yyooo/oo.oo/....o')
      wing(14,17,'ycB')
      break
    case 'bolt':
      layer(4,19,'...TTTTT/.ttttttt/ttTTTTTT')
      oval(8,10,15,13,'T','b')
      oval(12,8,11,10,'t','T')
      stamp(12,12,'..TTTTTTT/.TTTTTTTT/TTTTTTTTT/..wwwwwww/...wwwww/..ooooooo/.oooooooo/ooooooooo/.ooooooo/..oooo')
      layer(7,6,'ttt........./.tttttt...../..tYYttttt../ttttYYtttttt/.tYYYYYYtttt/....tttYYttt')
      eye(17,10,'C')
      layer(23,13,'nn..../bbbbnn/nnnnnnn')
      wing(13,17,'ctT','swift')
      break
    case 'bubble':
      oval(5,16,15,8,'w','i')
      layer(12,11,'wwwww/wwwww/wwwww/wwwww/wwwww/wwwww/wwwww/wwwww')
      oval(11,7,11,10,'w','i')
      stamp(11,14,'..www/..www/..www/wwwww/wwwww/wwwww/wwwww')
      layer(20,12,'yyy....../yyyyyyyyy/aaaaaaaaa/ooooooooo/soooooooo/.soooooo./..soooo../...sss...')
      eye(15,9)
      layer(22,6,'.CC./CwCC/CCCC/.cc.')
      layer(27,4,'CC/Cc')
      wing(12,18,'wli')
      break
    case 'cloud':
      stamp(2,21,'......kkk/...kkk.kk/kkk..kk../..kkk....')
      oval(8,16,13,7,'w','i')
      layer(17,8,'wwww/wwww/wwww/wwww/wwww/wwww/wwww/wwww/wwww/wwww/www./ww..')
      oval(17,6,9,8,'w','w')
      stamp(17,11,'..www/.www/.www/.www/.www/wwww/wwww/wwww/wwww/www/ww')
      stamp(18,6,'.rrrrr/rrrrrrr/k')
      eye(20,8)
      layer(25,10,'ooooo/yyy..')
      wing(13,17,'wik','swift')
      break
    case 'night':
      layer(7,6,'v...............v/vv.............vv/vllv.........vllv/vvllv.......vllvv/vvvvvv.....vvvvvv/vvvvvvv...vvvvvvv')
      oval(7,8,17,17,'v','n')
      oval(8,12,8,8,'y','o',false)
      oval(16,12,8,8,'y','o',false)
      stamp(14,8,'yy./y../y../.yy')
      stamp(14,17,'.oo./.yy./..o.')
      stamp(11,20,'..l...l../.lll.lll./..l...l..')
      eye(10,13)
      eye(17,13)
      wing(8,17,'lVv','small')
      wing(23,17,'lVv','small',true)
      break
    case 'watermelon':
      layer(4,19,'...gggg/.ggggGG/ggGGG../.GG....')
      oval(7,10,14,14,'n','k')
      oval(10,7,10,11,'n','n')
      oval(12,10,9,12,'a','w',false)
      layer(19,8,'..ggggg..../.gmmmmmgg../gYYYYYYYgg./gprrrrrrrg./gprrkrrrkrg/gprrrrrrrrg/gPrrrrkrrrg/.gPPrrrrrg./..ggggggg..')
      eye(13,10,'a')
      wing(12,17,'mgG')
      break
    case 'bee':
      stamp(10,22,'k.....k/k.....k/kkk...kkk')
      oval(7,9,15,14,'d','h')
      stamp(8,14,'hhyhhyyy/hhyhhyyy/hhyhhyyy/hhyhhyyy/hhyhhyyy/hhyhhyyy/.hyhhyyy/..yhhyy')
      stamp(10,5,'yy....yy/yo....yo/..k..k../...kk.../...kk...')
      eye(15,10,'a')
      blush(15,16)
      layer(21,14,'yy......./ooyy...../..ooyy.../....ooy../......oy./.......o/........o')
      wing(10,15,'wCi')
      break
    case 'acorn':
      layer(5,19,'.....nnnn/....nnnn/...nnnn/..nnnn/.nnnn/nnn')
      oval(9,12,14,11,'H','n')
      oval(13,7,11,10,'h','H')
      stamp(14,12,'...aaaaaaa/..aaaaaaaa/.aaaaaaaa/aaaaaaaaa/aaaaaaaaa/..rrrraaa/...rraaaa/....aaaa/....aaa')
      layer(11,5,'rrr......../.rrrrr...../..rssrrrrrr/rrrrrrrrrrr/.RRRRRRRRRR')
      stamp(15,4,'..H../.hhh./ddddd/.odo./..o')
      eye(18,10,'a')
      layer(24,10,'....oo/.oyyo./yyo.../oo....')
      wing(14,17,'dhH','swift')
      break
    default: throw Error('Unknown bird '+id)
  }
  // Join the outer ink around details that meet the edge of the body.
  for (let p=0;p<pixels.length;p++) {
    if (pixels[p]==='.' || pixels[p]==='k') continue
    for (const n of [p-1,p+1,p-SIZE,p+SIZE]) {
      if (pixels[n]==='.') pixels[n]='k'
    }
  }
  return pixels
}

function createFlock(ctx) {
  // Used to bake the atlases, and to show the bird if textures are unavailable.
  function draw(id,frame=1,face=FACE.OPEN) {
    const pixels=sprite(id,Math.round(frame*MIDDLE),face)
    for (let y=0;y<SIZE;y++) {
      for (let x=0;x<SIZE;) {
        const start=x, color=pixels[y*SIZE+x++]
        while (x<SIZE && pixels[y*SIZE+x]===color) x++
        if (color==='.') continue
        ctx.fillStyle=colors[color]
        ctx.fillRect(start,y,x-start,1)
      }
    }
  }
  return { draw }
}
module.exports = Object.assign(createFlock,{ SIZE, MIDDLE, FACE })
