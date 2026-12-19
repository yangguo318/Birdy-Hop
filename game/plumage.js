'use strict'

// The same artwork supplies the packed 128 px flight strips and the much
// larger portraits. Only enlarged menu art needs to trace curves at runtime.
const ink = '#211c34', cream = '#fff6dc', gold = '#ffc138'
const navy = '#24335a', coral = '#ff5846', teal = '#1dc7b6'
const curves = new Map()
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
  let pose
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
    oval(x, y, r, r * 1.1, cream, 2.7)
    oval(x + r * dx, y + 0.8, r * 0.68, r * 0.82, ink)
    oval(x + r * (dx - 0.19), y + r * 0.5, r * 0.14, r * 0.11, '#87dff6')
    oval(x + r * (dx + 0.17), y - r * 0.32, r * 0.24, r * 0.24, 'white')
  }
  function cheek(x, y) { oval(x, y, 6, 3.5, '#ff8d78', 0, -0.22) }
  function bill(x, y, length = 18, color = gold) {
    ctx.save()
    ctx.translate(x, y)
    path('M0 -6 Q9 -8 ' + length + ' 1 Q6 13 0 8 Q-4 1 0 -6Z', color, 3)
    path('M1 2 L' + (length - 1) + ' 1', null, 2)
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
    ctx.rotate(tilt + [1.08, 0.07, -0.85][pose] * amplitude)
    ctx.scale(scale, scale * [0.91, 1, 0.84][pose])
    path(feathers[kind], color, 3.3 / scale)
    path('M0 3 Q-9 14 -27 6 L-17 3 L-28 0 Q-15 -6 -8 -3Z', tip, 0)
    path('M-25 5 Q-12 7 -4 0 Q-9 10 -25 5Z', '#24133541', 0)
    path('M-22 -1 Q-11 -6 -5 -2 Q-12 -3 -22 -1Z', '#ffffff99', 0)
    if (color === '#125bcb') path('M-21 -9 L-7 -9 L-17 0 L-9 0 L-27 10 L-21 2 L-28 2Z', gold, 0)
    if (color === '#5a3340') {
      oval(-19, -5, 6, 3, cream)
      oval(-26, 2, 4, 2, cream)
    }
    oval(-12, -7, 6, 1.7, '#ffffff65', 0, 0.23)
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
      path('M39 62 L4 57 L13 67 L6 75 L38 70Z',shade('#69e7ff','#237dcc'))
      path('M93 45 L114 47 Q117 53 97 60 L112 60 Q110 69 97 67Z','#ff9034')
      path('M58 23 Q44 13 58 14 L64 16 Q57 3 70 12 Q80 15 82 24 C109 35 111 83 88 98 Q65 114 38 95 Q18 81 29 52 Q36 32 58 23Z',
        shade('#ffed62','#ffae1d'))
      path('M32 70Q57 90 98 80 Q93 104 65 104 Q37 101 32 70Z','#ffe563',0)
      oval(52,35,12,4,'#fff7b7',0,-0.54)
      eye(80,49,11,0.24)
      cheek(73,65)
      path('M29 55 Q57 69 102 65 L101 78 Q58 83 26 69Z',shade('#59daff','#227bcb'))
      path('M50 64Q73 72 95 68',null,1.5)
      wing(56,70,'#fe5951','#e33448','round',1.22,-0.18,0.7)
    },
    sunset() {
      path('M37 64 L7 71 L17 80 L10 90 L46 78Z', '#b41e43')
      path('M27 66 Q21 47 44 35 L32 22 L55 25 L45 9 Q95 18 97 59 Q99 91 62 95 Q34 95 27 66Z', shade(coral, '#b5234b'))
      path('M52 47 Q77 29 95 50 L96 72 L77 82 Q55 73 52 47Z', '#47223a', 0)
      eye(78, 51, 11)
      bill(92, 62, 20, '#ff9b25')
      path('M30 72 Q55 86 85 77 L81 86 Q58 96 31 81Z', gold, 2.4)
      wing(54, 64, '#bb2046', '#f74439')
    },
    sky() {
      path('M43 54 L5 32 L18 62 L5 93 L45 74 Q81 94 100 62 Q93 26 62 43Z', shade('#267bc2', navy))
      path('M35 67 Q68 69 88 52 L95 65 Q79 88 35 67Z', cream, 0)
      path('M72 61 Q80 69 92 63 L95 53Z', coral, 0)
      eye(81, 50, 8)
      bill(94, 56, 17, '#ffa433')
      wing(56, 58, navy, '#478ff6', 'swift', 1.06, 0.18, 1.17)
    },
    mint() {
      path('M42 65 L11 83 L21 87 L13 103 L52 79Z', '#13716e')
      path('M31 72 Q44 61 48 43 C57 17 88 25 85 50 Q82 81 42 83Z', shade('#69e878', '#067f84'))
      path('M56 64 Q66 66 83 49 Q78 71 54 77Z', '#fd4276', 0)
      path('M82 40 L115 31 L83 48Z', navy, 2.6)
      eye(71, 41, 8.6)
      wing(48, 63, teal, '#aeff77', 'swift', 0.96, 0.4, 1.34)
    },
    strawberry() {
      path('M20 68 Q32 53 58 68 C82 77 55 56 53 41 C50 10 91 10 94 36 L87 51 Q72 51 70 43 C73 56 104 84 68 94 Q40 105 20 82 L9 78Z', shade('#ff9fae', '#f94376'))
      path('M87 35 Q111 36 109 63 Q92 67 82 49Z', cream)
      path('M98 46 Q111 44 109 64 L98 66Z', ink, 1)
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
      eye(72, 48, 9)
      path('M41 66 Q68 81 88 71 L86 79 Q60 90 41 73Z', '#42d8e6', 2)
      wing(51, 67, '#344566', '#5284aa', 'paddle', 0.94)
    },
    starlight() {
      for (const [x,y,a] of [[25,39,-0.6],[22,74,0.55],[21,57,-0.1]]) {
        oval(x + 12, y, 25, 13, '#1bb6a7', 3, a)
        oval(x, y, 9, 9, '#b8f16e')
        oval(x, y, 6, 6, '#5b30c5')
      }
      path('M37 71 Q43 53 62 59 Q72 62 64 42 C60 19 98 17 97 43 Q94 53 88 55 Q101 95 61 94 Q37 93 37 71Z', shade('#8251f7','#452ba5'))
      path('M78 27 L71 13 M81 25 L83 9 M86 25 L94 14', null, 2.6)
      for (const [x,y] of [[70,13],[83,9],[95,14]]) oval(x,y,4,4,teal,2)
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
      eye(74, 44, 10)
      cheek(67, 58)
      wing(56, 74, '#ff9419', '#ffe36a', 'round', 0.88)
    },
    snow() {
      oval(50, 97, 13, 5, gold, 3)
      oval(76, 96, 12, 5, gold, 3)
      path('M31 71 C35 53 26 18 62 17 C98 16 85 51 94 69 Q102 98 62 98 Q19 97 31 71Z', navy)
      path('M49 48 Q57 22 75 34 C87 38 79 56 88 70 Q101 91 63 95 Q29 89 49 48Z', shade(cream,'#a1e1f2'), 0)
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
      eye(79, 34, 7)
      wing(55, 69, '#176add', '#27dbe3', 'swift', 0.94)
      oval(39, 48, 6, 7, gold, 2)
    },
    bolt() {
      path('M23 69 L6 81 L33 82 Q74 104 88 54 L79 36 L31 22 L42 35 L19 33 L39 48Z', shade('#0acbea','#144abf'))
      path('M45 83 Q50 63 82 53 L86 59 Q78 90 45 83Z', '#ff9220', 0)
      path('M75 38 L116 53 L78 57Z', navy)
      eye(68, 46, 9)
      wing(50, 63, '#125bcb', '#27ffff', 'swift', 0.94)
    },
    bubble() {
      path('M14 57 Q24 68 39 53 Q43 25 59 23 C76 18 85 35 78 55 Q67 103 24 84Z', shade('#fff5ed','#bdbdea'))
      path('M72 42 L114 47 Q110 81 78 79 Q65 78 63 56Z', '#ffac45')
      path('M68 51 L114 47 L81 38Z', '#ffe86f', 2.3)
      eye(62, 40, 10)
      wing(46, 70, '#b686ff', '#e5ddff', 'paddle', 0.9)
      oval(88, 27, 7, 7, '#b2eafd', 2)
      oval(99, 16, 4, 4, cream, 1.8)
    },
    cloud() {
      path('M49 80 L11 94 M46 75 L7 85', null, 3)
      path('M20 65 Q32 47 56 61 Q67 59 65 37 C64 16 90 16 94 32 L89 41 Q77 41 79 61 Q80 95 34 84Z', shade('#fffaf0','#9ce5f6'))
      path('M68 28 Q78 9 91 25 Q84 32 68 28Z', coral, 2)
      path('M90 28 L116 38 L89 39Z', '#ff9f24', 2.5)
      eye(81, 33, 6.6)
      wing(55, 66, '#effcff', '#354763', 'swift', 1.04, 0.23)
    },
    night() {
      path('M28 52 L23 15 L43 29 Q62 21 79 29 L100 13 L94 54 Q106 97 69 98 L49 98 Q14 95 28 52Z', shade('#6148a4','#302665'))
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
      eye(55, 42, 8.7)
      wing(46, 69, '#089c89', '#6cea94', 'fan', 0.91)
    },
    bee() {
      const stride = [5, 0, -5][pose]
      path(`M33 85 L${27 + stride} 98 L${38 + stride} 97 M52 88 L${50 - stride} 101 L${61 - stride} 99`, null, 4)
      path('M18 66 L12 54 L21 56 L17 44 L30 46 C52 13 84 31 79 59 Q71 99 28 90 L13 81 L20 74 L8 70Z', shade('#d48340','#834025'))
      path('M70 52 Q99 53 112 91 Q93 68 68 63Z', '#ffbd55', 3)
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
      eye(71, 39, 9)
      path('M60 53 L80 54 L71 65Z', coral, 0)
      wing(53, 66, '#5a3340', '#c3753c', 'swift', 0.98)
    }
  }
  function draw(id,frame) {
    pose=frame
    ctx.lineJoin=ctx.lineCap='round'
    birds[id]()
  }
  return { draw,star,path,oval,shade }
}
module.exports = createFlock
