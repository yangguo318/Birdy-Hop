'use strict'

// The same artwork supplies the packed 128 px flight strips and the much
// larger portraits. Only enlarged menu art needs to trace curves at runtime.
const ink = '#211c34', cream = '#fff6dc', gold = '#ffc138'
const navy = '#24335a', coral = '#ff5846', teal = '#1dc7b6'
const { gradient } = require('./ui-kit')
const curves = new Map()
const gaze = {
  classic:'#18beee', sunset:'#ff962f', mint:'#1adec0', sky:'#669fff', night:'#ffb036',
  royal:'#00c0cc', starlight:'#ff89f1', pirate:'#ff7239', snow:'#49bcff', bolt:'#23eada'
}
function trace(ctx,d) {
  let commands=curves.get(d)
  if (!commands) {
    commands=d.match(/[MLlQCZ]|-?\d+(?:\.\d+)?/g).map(k=>isNaN(Number(k))?k:Number(k))
    curves.set(d,commands)
  }
  const p=commands
  ctx.beginPath()
  for (let i=0;i<p.length;) {
    const op=p[i++]
    if (op==='M') ctx.moveTo(p[i++],p[i++])
    else if (op==='L') ctx.lineTo(p[i++],p[i++])
    else if (op==='Q') ctx.quadraticCurveTo(p[i++],p[i++],p[i++],p[i++])
    else if (op==='C') ctx.bezierCurveTo(p[i++],p[i++],p[i++],p[i++],p[i++],p[i++])
    else if (op==='Z') ctx.closePath()
    else throw new Error('Unsupported feather curve '+op)
  }
}

function createFlock(ctx) {
  let species, closed, lift
  function paint(fill,stroke=3.4) {
    if (fill) {
      ctx.fillStyle=fill
      ctx.fill()
    }
    if (stroke) {
      ctx.lineWidth=stroke
      ctx.strokeStyle=ink
      ctx.stroke()
    }
  }
  function path(d,fill,stroke) {
    trace(ctx,d)
    paint(fill,stroke)
  }
  function oval(x,y,rx,ry,color,stroke=0,tilt=0) {
    ctx.beginPath()
    ctx.ellipse(x,y,rx,ry,tilt,0,Math.PI*2)
    paint(color,stroke)
  }
  function shade(base, bottom) {
    const g = ctx.createLinearGradient(0, 33, 12, 94)
    if (!g || !g.addColorStop) return base
    g.addColorStop(0, base)
    g.addColorStop(0.58, base)
    g.addColorStop(1, bottom)
    return g
  }
  function eye(x, y, r = 10, dx = 0.23) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(r/10,r/10)
    if (closed) {
      path('M-9 0 Q0 9 9 -1 Q1 5 -9 0Z',ink,2.7)
    } else {
      oval(-1,1.8,11.8,11.5,'#61223f36')
      oval(0,0,10,11,gradient(ctx,-11,22,'#c1d4e8','#fff','#fff8dc'),2.65)
      ctx.save()
      ctx.translate(9*dx,0.2)
      oval(0,0,7.3,8.8,ink)
      oval(0,0,6.35,7.9,gradient(ctx,-2,10,'#353361',gaze[species] || '#8183f2'))
      oval(0,-0.9,5.5,6.35,'#191629')
      oval(2.3,-4,2.8,2.75,'white')
      oval(-2.7,-1,1.18,1.15,'#fffdeb')
      oval(-1.8,6.2,1.55,0.7,'#ffffffc9',0,0.37)
      ctx.restore()
    }
    if (['sunset','bolt','sky','pirate'].includes(species)) {
      path('M-13 -11 Q-9 -17 9 -7 L10 -4 Q0 -9 -13 -11Z',ink,1.2)
    } else if (['classic','pumpkin','bee','bubble','watermelon'].includes(species)) {
      path('M-13 -11 Q-6 -20 2 -14 Q-6 -15 -13 -11Z',ink,1.2)
    } else if (['mint','strawberry','cloud','starlight'].includes(species)) {
      path('M-8 -2 Q-13 -4 -14 -9 Q-11 -6 -6 -7Z',ink,1)
    }
    ctx.restore()
  }
  function cheek(x, y) {
    oval(x,y,6.3,3.7,'#ff796f',0,-0.22)
    oval(x-1,y-1,2.8,0.95,'#ffcf95',0,-0.27)
  }
  function bill(x, y, length = 18, color = gold) {
    ctx.save()
    ctx.translate(x, y)
    path('M0 -6 Q9 -8 ' + length + ' 1 Q6 13 0 8 Q-4 1 0 -6Z', color, 3)
    path('M0 3 Q4 6 ' + (length-3) + ' 2 Q5 11 1 7Z','#b63a236e',0)
    path('M-1 1 Q3 3 ' + (length - 1) + ' 1', null, 2)
    oval(5,-3.25,3.6,1.1,'#fff9a9',0,0.15)
    ctx.restore()
  }
  const feathers = {
    fan: 'M4 4 C1 -15 -18 -17 -36 -13 Q-39 -6 -29 -3 Q-43 2 -30 8 Q-32 16 -17 14 Q-5 15 4 4Z',
    swift: 'M4 4 Q-2 -15 -20 -13 L-46 -8 L-36 -2 L-41 4 L-29 5 L-32 10 Q-7 16 4 4Z',
    paddle: 'M3 4 C5 -15 -20 -16 -37 -5 Q-42 4 -25 10 Q-5 15 3 4Z',
    round: 'M3 4 C7 -13 -10 -18 -25 -12 Q-41 -6 -26 8 Q-14 19 3 4Z'
  }
  function wing(x, y, color, tip, kind = 'fan', scale = 1, tilt = 0, amplitude = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt + (0.07 + lift * (lift>0 ? 1.01 : 0.92)) * amplitude)
    ctx.scale(scale,scale*(1-Math.abs(lift)*(lift>0 ? 0.09 : 0.16)))
    const outline=feathers[kind]
    path(outline,color,0)
    ctx.save()
    ctx.clip()
    path('M-46 -9 Q-26 2 -10 -4 Q0 -3 4 5 Q-25 26 -46 7Z',tip,0)
    path('M-49 -4 Q-11 19 5 0 L4 19 L-48 18Z','#41123545',0)
    path('M-31 -7 Q-14 -8 -7 0 Q-13 -3 -31 -7Z','#ffffff61',0)
    path('M-37 -1 Q-23 3 -11 3 Q-22 6 -37 -1Z M-31 7 Q-15 10 -7 5 Q-16 13 -31 7Z','#380d3c52',0)
    path('M-25 -13 Q-2 -14 3 3 Q-5 -10 -25 -10Z','#ffffff70',0)
    oval(-10,-5.5,4.7,1.4,'#ffffff78',0,0.52)
    oval(-17,-7.8,1.3,0.86,'#ffffff92',0,0.26)
    if (color === '#125bcb') path('M-21 -9 L-7 -9 L-17 0 L-9 0 L-27 10 L-21 2 L-28 2Z', gold, 0)
    if (color === '#5a3340') {
      oval(-19, -5, 6, 3, cream)
      oval(-26, 2, 4, 2, cream)
    }
    ctx.restore()
    path(outline,null,3.3 / scale)
    ctx.restore()
  }
  function star(x, y, s) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    path('M0 -9 L3 -3 L9 0 L3 3 L0 9 L-3 3 L-9 0 L-3 -3Z', '#ffe578', 0)
    ctx.restore()
  }
  const birds = {
    // The classic bird keeps the original strip during gameplay. This larger
    // drawing preserves its scarf, single eye and red wing at menu resolutions.
    classic() {
      path('M39 62 Q23 57 5 55 L13 66 L5 76 Q20 75 38 70Z',shade('#53edff','#1787ca'))
      path('M9 58 L26 62 L25 65Z','#cbfaff',0)
      path('M12 73 L26 67 L29 71Z','#275999',0)
      const body='M56 23 Q41 12 57 14 L64 16 Q57 3 70 11 Q80 15 82 24 C109 35 111 83 88 98 Q65 114 38 95 Q15 79 29 51 Q36 32 56 23Z'
      path(body,gradient(ctx,17,87,'#fff884','#ffda32','#ff9418'),0)
      ctx.save()
      ctx.clip()
      path('M23 53 Q32 94 74 88 Q101 85 105 54 L104 109 L25 109Z','#f27619',0)
      path('M40 86 Q61 67 104 74 Q100 99 74 106 Q48 104 40 86Z',gradient(ctx,78,27,'#ffd354','#fff1ad'),0)
      path('M12 60 Q43 80 104 71 L101 82 Q58 94 14 72Z','#b1322061',0)
      path('M28 57 Q37 27 63 25 Q42 18 43 15 L29 16Z','#fffbc6',0)
      path('M64 9 Q71 10 77 19 L68 14Z','#fffcec',0)
      oval(51,33,9,3,'#fffde1',0,-0.57)
      oval(41,41,2.9,1.9,'#fffbd9',0,-0.77)
      for (const [x,y] of [[55,49],[60,43],[58,55]]) oval(x,y,2.6,1.25,'#ef9335',0,-0.41)
      ctx.restore()
      path(body,null)
      eye(80,49,11,0.24)
      cheek(66,60)
      path('M95 55 Q111 55 111 60 Q106 68 96 65Z','#f36528',2.7)
      path('M92 56 Q94 45 102 45 Q111 45 115 52 Q105 57 92 56Z',gradient(ctx,45,12,'#ffdc4c','#fb8822'),2.8)
      path('M91 54 Q92 57 95 57',null,2)
      oval(102,48.5,3.3,1.1,'#fff6b0',0,-0.1)
      path('M29 56 Q57 71 102 65 L101 78 Q58 84 26 69Z',gradient(ctx,61,19,'#9afaff','#39caff','#2365bc'))
      path('M54 66 Q76 70 99 67 Q84 73 54 66Z','#b7faff',0)
      path('M50 69 Q66 77 84 75 Q59 79 50 69Z','#184890',0)
      path('M90 68 L87 77 L90 77 L93 68Z','#fffbad',0)
      wing(56,70,'#ff6750','#ed3649','fan',1.08,-0.15,0.77)
    },
    sunset() {
      path('M37 64 L7 71 L17 80 L10 90 L46 78Z', '#b41e43')
      path('M27 66 Q21 47 44 35 L32 22 L55 25 L45 9 Q95 18 97 59 Q99 91 62 95 Q34 95 27 66Z', shade(coral, '#b5234b'))
      path('M52 47 Q77 29 95 50 L96 72 L77 82 Q55 73 52 47Z', '#47223a', 0)
      path('M49 12 Q76 18 85 35 Q64 22 56 27Z','#ff9472',0)
      path('M38 27 L59 30 L47 34Z','#ffbe83',0)
      path('M52 54 L43 51 L47 60 L52 61 L50 64 L61 68Z','#ac2440',0)
      path('M62 66 Q75 76 92 67 L78 80Z','#ff7745',0)
      eye(78, 51, 11)
      bill(92, 62, 20, '#ff9b25')
      path('M30 72 Q55 86 85 77 L81 86 Q58 96 31 81Z', gold, 2.4)
      wing(54, 64, '#bb2046', '#f74439')
    },
    sky() {
      path('M43 54 L5 32 L18 62 L5 93 L45 74 Q81 94 100 62 Q93 26 62 43Z', shade('#267bc2', navy))
      path('M35 67 Q68 69 88 52 L95 65 Q79 88 35 67Z', cream, 0)
      path('M72 61 Q80 69 92 63 L95 53Z', coral, 0)
      path('M11 85 L26 65 L35 69Z M12 39 L30 52 L20 52Z','#71d9fe',0)
      path('M55 45 Q72 33 86 42 Q73 38 57 50Z','#7bddff',0)
      eye(81, 50, 8)
      bill(94, 56, 17, '#ffa433')
      wing(56, 58, navy, '#478ff6', 'swift', 1.06, 0.18, 1.17)
    },
    mint() {
      path('M42 65 L11 83 L21 87 L13 103 L52 79Z', '#13716e')
      path('M31 72 Q44 61 48 43 C57 17 88 25 85 50 Q82 81 42 83Z', shade('#69e878', '#067f84'))
      path('M56 64 Q66 66 83 49 Q78 71 54 77Z', '#fd4276', 0)
      path('M82 40 L115 31 L83 48Z', navy, 2.6)
      path('M48 61 Q58 38 73 32 Q57 32 48 61Z','#c8ff9a',0)
      path('M68 57 L75 54 L71 62 L67 65 L62 60Z','#fff19b',0)
      path('M86 41 L108 34 L87 43Z','#629fdc',0)
      eye(71, 41, 8.6)
      wing(48, 63, teal, '#aeff77', 'swift', 0.96, 0.4, 1.34)
    },
    strawberry() {
      path('M20 68 Q32 53 58 68 C82 77 55 56 53 41 C50 10 91 10 94 36 L87 51 Q72 51 70 43 C73 56 104 84 68 94 Q40 105 20 82 L9 78Z', shade('#ff9fae', '#f94376'))
      path('M87 35 Q111 36 109 63 Q92 67 82 49Z', cream)
      path('M98 46 Q111 44 109 64 L98 66Z', ink, 1)
      path('M59 45 Q50 22 72 20 Q56 26 61 39Z','#ffdcd7',0)
      path('M85 43 Q90 49 97 50 L96 58 Q87 54 85 43Z','#fac783',0)
      path('M54 83 Q73 89 76 67 Q84 91 56 94Z','#ffb4b3',0)
      eye(75, 32, 8)
      cheek(70, 45)
      path('M53 94 L18 102 M46 91 L16 95', null, 3)
      wing(52, 76, '#f7366f', '#ff9bb1', 'fan', 0.92)
    },
    sailor() {
      path('M35 68 L8 76 L29 87 L51 84Z', navy)
      path('M20 67 Q36 64 39 43 C49 13 94 19 92 55 Q96 99 47 94 Q23 90 20 67Z', navy)
      path('M44 82 C70 66 38 39 69 34 Q87 29 90 55 Q95 94 44 90Z', cream, 0)
      path('M86 45 Q109 43 114 69 L88 69 Q81 58 86 45Z', '#ff6639')
      path('M94 46 Q103 56 98 69 L88 69 Q83 59 86 46Z', gold, 2.3)
      path('M49 36 Q64 18 83 33 Q65 27 49 36Z','#4c658a',0)
      path('M88 61 L97 58 L97 67 L89 67Z','#f6871b',0)
      oval(92,51,3.5,1.4,'#fff597',0,0.18)
      eye(72, 48, 9)
      path('M41 66 Q68 81 88 71 L86 79 Q60 90 41 73Z', '#42d8e6', 2)
      wing(51, 67, '#344566', '#5284aa', 'paddle', 0.94)
    },
    starlight() {
      for (const [x,y,a] of [[25,39,0.58],[22,74,-0.55],[21,57,-0.1]]) {
        oval(x + 12, y, 25, 13, '#1bb6a7', 3, a)
        const center=y-12*Math.sin(a)
        oval(x,center,8.2,8.2,'#dcff66')
        oval(x,center,5.6,5.6,'#5b30c5')
        oval(x-1.7,center-2,2.3,1.5,'#9de9ff',0,-0.42)
      }
      path('M37 71 Q43 53 62 59 Q72 62 64 42 C60 19 98 17 97 43 Q94 53 88 55 Q101 95 61 94 Q37 93 37 71Z', shade('#8251f7','#452ba5'))
      path('M78 27 L71 13 M81 25 L83 9 M86 25 L94 14', null, 2.6)
      for (const [x,y] of [[70,13],[83,9],[95,14]]) oval(x,y,4,4,teal,2)
      path('M70 34 Q76 23 88 28 Q77 28 73 37Z','#d8a5ff',0)
      path('M73 54 Q79 61 91 54 Q86 62 80 64Z','#27e7d5',0)
      eye(84, 39, 8)
      bill(94, 46, 15)
      wing(66, 73, '#7142cf', '#f59dff', 'round', 0.85)
      star(81, 70, 0.75)
    },
    pumpkin() {
      path('M14 58 L34 65 Q44 65 46 50 C44 13 96 13 96 50 Q92 62 87 69 C94 103 19 104 14 58Z', shade('#ffb52f','#f27316'))
      path('M56 29 Q40 24 46 12 Q56 11 62 21 Q69 9 80 14 Q78 27 56 29Z', '#7cc550', 3)
      path('M88 49 Q105 54 114 50 Q118 66 95 67 Q78 65 88 49Z', '#ff6b24', 3)
      path('M88 58 Q98 62 112 56', null, 2)
      path('M48 15 Q53 21 58 24 Q49 23 48 15Z','#c4ed63',0)
      path('M89 53 Q98 57 111 53 Q100 59 89 56Z','#ffe886',0)
      path('M68 68 Q77 81 61 91 Q88 83 84 67Z','#ffc744',0)
      eye(74, 44, 10)
      cheek(67, 58)
      wing(56, 74, '#ff9419', '#ffe36a', 'round', 0.88)
    },
    snow() {
      oval(50, 97, 13, 5, gold, 3)
      oval(76, 96, 12, 5, gold, 3)
      path('M31 71 C35 53 26 18 62 17 C98 16 85 51 94 69 Q102 98 62 98 Q19 97 31 71Z', navy)
      path('M49 48 Q57 22 75 34 C87 38 79 56 88 70 Q101 91 63 95 Q29 89 49 48Z', shade(cream,'#a1e1f2'), 0)
      oval(37,43,7,9,'#a1efff')
      oval(35,40,2.3,4,'white',0,0.49)
      eye(69, 43, 9)
      bill(82, 50, 21)
      path('M32 52 Q49 64 89 56 L92 65 Q55 76 31 62Z', coral, 3)
      oval(39, 44, 12, 13, '#54d5ff', 3)
      path('M35 32 Q44 4 75 19', null, 4)
      wing(48, 69, '#344c81', '#6285bd', 'paddle', 0.87, -0.5, 0.76)
    },
    royal() {
      path('M54 40 Q23 27 18 8 L49 23 L39 6 Q66 8 72 31 Q77 16 87 15 L83 38Z', gold)
      path('M33 72 L9 94 L27 93 L25 103 L60 88Z', '#ffc653')
      path('M26 70 Q46 53 43 44 C43 14 98 23 95 55 Q88 100 47 94Z', shade('#fff9df','#ffcd75'))
      path('M89 45 Q112 45 103 73 Q100 61 87 60Z', '#514555')
      path('M28 15 L55 29 L46 29Z M45 10 Q56 12 63 22 L53 19Z','#fff59d',0)
      path('M90 47 Q105 46 103 59 Q98 51 91 51Z','#99848c',0)
      eye(77, 45, 10)
      oval(64, 61, 8, 7, '#ff7730')
      wing(52, 71, '#fff4da', '#fbb743', 'fan', 1.04)
    },
    pirate() {
      path('M51 71 L7 100 L35 94 L27 105 L66 85Z', '#0797da')
      path('M33 72 Q41 63 40 43 Q44 14 81 23 Q104 30 92 60 Q77 103 33 84Z', shade('#ff5a41','#cf2657'))
      path('M72 40 Q84 38 92 46 Q89 73 68 62Z', cream, 0)
      path('M87 38 C103 33 116 46 104 67 Q100 54 88 56Z', gold)
      path('M89 56 Q106 50 98 69 Q87 65 89 56Z', ink, 2)
      path('M39 39 Q58 40 90 26 M52 43 Q67 35 75 42 Q80 59 64 61 Q53 61 52 43Z', ink, 3)
      path('M92 41 Q107 38 105 53 Q100 44 92 44Z','#fff3a9',0)
      path('M55 45 L71 42 L63 52Z','#595371',0)
      path('M39 60 L51 63 L48 58 L63 66 L58 70Z','#ff902e',0)
      eye(79, 34, 7)
      wing(55, 69, '#176add', '#27dbe3', 'swift', 0.94)
      oval(39, 48, 6, 7, gold, 2)
    },
    bolt() {
      path('M23 69 L6 81 L33 82 Q74 104 88 54 L79 36 L31 22 L42 35 L19 33 L39 48Z', shade('#0acbea','#144abf'))
      path('M45 83 Q50 63 82 53 L86 59 Q78 90 45 83Z', '#ff9220', 0)
      path('M75 38 L116 53 L78 57Z', navy)
      path('M39 28 L65 34 L53 36Z M27 36 L58 38 L46 43Z','#9ffaff',0)
      path('M82 43 L106 52 L82 49Z','#4d73aa',0)
      eye(68, 46, 9)
      wing(50, 63, '#125bcb', '#27ffff', 'swift', 0.94)
    },
    bubble() {
      path('M14 57 Q24 68 39 53 Q43 25 59 23 C76 18 85 35 78 55 Q67 103 24 84Z', shade('#fff5ed','#bdbdea'))
      path('M72 42 L114 47 Q110 81 78 79 Q65 78 63 56Z', '#ffac45')
      path('M68 51 L114 47 L81 38Z', '#ffe86f', 2.3)
      path('M110 49 Q101 82 72 69 Q101 92 112 49Z','#ea792d',0)
      path('M70 53 L108 50 Q78 54 74 63Z','#ffd86d',0)
      oval(83,44,5,1.45,'#fffadc')
      eye(62, 40, 10)
      wing(46, 70, '#b686ff', '#e5ddff', 'paddle', 0.9)
      oval(88, 27, 7, 7, '#b2eafd', 2)
      oval(99, 16, 4, 4, cream, 1.8)
      oval(86,24,2.9,1.7,'white',0,-0.49)
    },
    cloud() {
      path('M49 80 L11 94 M46 75 L7 85', null, 3)
      path('M20 65 Q32 47 56 61 Q67 59 65 37 C64 16 90 16 94 32 L89 41 Q77 41 79 61 Q80 95 34 84Z', shade('#fffaf0','#9ce5f6'))
      path('M68 28 Q78 9 91 25 Q84 32 68 28Z', coral, 2)
      path('M90 28 L116 38 L89 39Z', '#ff9f24', 2.5)
      path('M92 31 L108 36 L92 35Z','#ffec98',0)
      path('M68 48 Q67 61 72 67 L76 49Z','#7ac7e4',0)
      eye(81, 33, 6.6)
      wing(55, 66, '#effcff', '#354763', 'swift', 1.04, 0.23)
    },
    night() {
      path('M28 52 L23 15 L43 29 Q62 21 79 29 L100 13 L94 54 Q106 97 69 98 L49 98 Q14 95 28 52Z', shade('#6148a4','#302665'))
      path('M28 22 L41 32 L32 37Z M95 21 L91 36 L83 31Z','#ee99d9',0)
      star(61,32,0.52)
      oval(61, 64, 31, 30, '#d7aaff')
      for (const x of [48,76]) {
        oval(x, 52, 17, 19, '#ffe399', 2.4)
        eye(x, 52, 12, 0.14)
      }
      path('M55 64 L69 64 L63 75Z', gold, 2.5)
      star(55, 83, 0.66)
      star(72, 81, 0.46)
      wing(36, 70, '#453988', '#937bf4', 'round', 0.81, -0.34, 0.72)
      ctx.save()
      ctx.translate(121, 0)
      ctx.scale(-1, 1)
      wing(34, 70, '#453988', '#937bf4', 'round', 0.79, -0.34, 0.72)
      ctx.restore()
    },
    watermelon() {
      path('M33 67 L6 90 L29 88 L36 98 L51 83Z', '#125367')
      path('M21 72 Q33 55 32 43 Q37 20 66 30 C78 39 82 96 43 93 Q21 90 21 72Z', navy)
      oval(58, 56, 16, 22, cream)
      path('M65 28 Q112 13 115 56 Q97 66 67 54Z', '#ff5267')
      path('M65 28 Q110 13 115 56 Q102 25 66 38Z', '#59db83', 2.2)
      for (const x of [79,91,103]) oval(x, 45, 2, 3.5, ink)
      path('M70 29 Q95 22 105 35 Q91 28 71 33Z','#d6fb73',0)
      path('M72 52 Q94 56 110 52 Q96 62 72 52Z','#db315e',0)
      oval(45,34,5,2,'#607ba1',0,-0.62)
      eye(55, 42, 8.7)
      wing(46, 69, '#089c89', '#6cea94', 'fan', 0.91)
    },
    bee() {
      const stride = 5*lift
      ctx.beginPath()
      ctx.moveTo(33,85)
      ctx.lineTo(27+stride,98)
      ctx.lineTo(38+stride,97)
      ctx.moveTo(52,88)
      ctx.lineTo(50-stride,101)
      ctx.lineTo(61-stride,99)
      paint(null,4)
      path('M18 66 L12 54 L21 56 L17 44 L30 46 C52 13 84 31 79 59 Q71 99 28 90 L13 81 L20 74 L8 70Z', shade('#d48340','#834025'))
      path('M70 52 Q99 53 112 91 Q93 68 68 63Z', '#ffbd55', 3)
      path('M73 56 Q92 57 101 72 Q88 61 71 60Z','#ffeb9d',0)
      path('M51 72 L61 76 L55 77 L64 80 L53 84Z','#e08244',0)
      eye(64, 46, 9)
      path('M39 37 L44 44 M31 40 L35 48 M50 33 L52 38', null, 2)
      wing(37, 69, '#ffb833', '#844327', 'round', 0.82, 0.24)
      cheek(59, 60)
    },
    acorn() {
      path('M42 67 L13 101 L53 90 Q88 82 86 38 L60 25 L29 42 L50 45Z', navy)
      path('M47 45 Q83 19 85 48 Q84 83 50 90Z', cream, 0)
      path('M46 38 L27 24 L47 23 L42 10 Q67 11 79 31Z', '#fa333e')
      path('M82 35 L114 27 L86 48Z', '#df933b')
      path('M48 13 Q61 16 67 23 L53 20Z M36 27 L55 27 L45 31Z','#ff8e69',0)
      path('M85 36 L108 30 L86 40Z','#ffde65',0)
      eye(71, 39, 9)
      path('M60 53 L80 54 L71 65Z', coral, 0)
      wing(53, 66, '#5a3340', '#c3753c', 'swift', 0.98)
    }
  }
  function draw(id,frame,blink=false) {
    lift=1-frame
    species=id
    closed=blink
    ctx.lineJoin=ctx.lineCap='round'
    birds[id]()
  }
  return { draw,star,path,oval,shade }
}
module.exports = createFlock
