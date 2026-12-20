'use strict'

// Original 32-bar arrangements in D major. One symbol per eighth note,
// "-" sustains and "." rests. 8, 9, a, b, c continue above the octave.
const notes = {1:62, 2:64, 3:66, 4:67, 5:69, 6:71, 7:73, 8:74, 9:76, a:78, b:79, c:81}
const chords = { // Bass plus four voice-led upper parts
  D:  [38,54,57,62,64], Bm: [35,54,57,61,62],
  G:  [43,55,59,62,66], A:  [45,55,57,61,64],
  'F#m7': [42,54,57,61,64], Em: [40,55,59,62,66],
  C:  [36,55,59,62,64], 'D/F#': [42,54,57,62,64],
  A7sus4: [45,55,57,62,64], 'G/A': [45,55,59,62,67]
}
const harmony = [
  'D Bm G A F#m7 Bm Em A', 'D Bm G A F#m7 Bm Em A7sus4',
  'G F#m7 Em D/F# G Bm C A', 'D Bm G A F#m7 Bm G/A A'
].join(' ').split(' ')

const hook = ['3-5.68--','..56-3..','4-6.8-96','5---..23']
const menu = [
  ...hook, '5-32-...','..56-8-.','6-42-.34','5---....',
  '3-5.68-a','9-86-...','4.6-8986','5--..523',
  '5-97-...','6-53-..1','2-4-6-5-','2---....',
  '6---5-4-','3--..123','4---6-9-','8---...5',
  '6-8-9--8','a-9-86..','5-4-21..','2--..12.',
  ...hook, '5-a-97..','8--..563','4-2-1-2-','5--.....'
]
const flight = [
  '3.5.68-5','..568-3.','4.6.8-96','5--..523',
  '5.3.2-35','6-8-.653','2.46-9.8','7--..52.',
  '3.5.68-a','..98-653','4.6.89-6','5--.7.98',
  'a-9-75..','6.5.3-16','4-2.4654','2---..35',
  '6--.548-','5--..3.5','4-6.9-86','5-3-2..3',
  '4-68-b-a','9-86-53.','2-45-89-','7--...55',
  'a-5.68-5','..568-a.','b-a.8-96','5--..579',
  'a.9.7-95','8-6-.563','4.2.1-2-','5--..21.'
]

const rate = 44100
const tau = 2*Math.PI
const {sin, exp} = Math

// Plucked strings, glassy tines, hollow wood and a gently bent air column.
// The short attack and damped upper partials leave room for the coin sound.
const voices = {
  bass(t,p) {
    return (sin(p) + 0.34*sin(2*p) + 0.16*exp(-8*t)*sin(3*p))*exp(-2.2*t)
  },
  keys(t,p) {
    return exp(-2.3*t)*(sin(p+0.48*exp(-6*t)*sin(2*p)) + 0.3*sin(2.004*p) +
      0.17*exp(-7*t)*sin(5.01*p) + 0.2*sin(0.996*p))
  },
  uke(t,p) {
    return exp(-6*t)*(sin(p) + 0.63*sin(2.002*p) + 0.46*exp(-8*t)*sin(3*p)
      + 0.22*exp(-10*t)*sin(5.008*p) + 0.14*sin(1.01*p))
  },
  wood(t,p) {
    return exp(-5*t)*sin(p) + 0.42*exp(-23*t)*sin(3.98*p) + 0.15*exp(-55*t)*sin(9.2*p)
  },
  bell(t,p) {
    return exp(-3.3*t)*(sin(p)+0.43*sin(1.003*p)+0.3*exp(-8*t)*sin(2.69*p)+0.14*sin(4.1*p))
  },
  flute(t,p) {
    const bend = 0.25*sin(32*t)*Math.min(1,4*t)-0.016*p*exp(-36*t)
    return (sin(p+bend) + 0.18*sin(2*(p+bend)) + 0.09*sin(3*(p+bend)))*
      (0.82+0.18*sin(t*23))*exp(-0.92*t)
  },
  strings(t,p) {
    return (sin(0.997*p)+sin(1.003*p)+0.32*sin(2*p)+0.1*sin(3.006*p))*0.48
  },
  kick(t) {
    return sin(tau*(54*t + 2.4*(1-exp(-47*t))))*exp(-15*t)
  },
  brush(t,p,noise) {
    return (0.44*sin(tau*186*t)*exp(-29*t)+0.73*noise*exp(-18*t))
  },
  rim(t,p,noise) {
    return (sin(1630*t) + 0.58*sin(3730*t) + 0.34*sin(7250*t) + noise)*exp(-43*t)
  },
  shake(t,p,noise) {
    return noise * exp(-32*t)
  }
}

function render(inFlight) {
  const bpm = inFlight ? 126 : 100
  const step = 30/bpm
  const frames = Math.round(harmony.length*8*step*rate)
  const stereo = new Float32Array(frames*2)
  const room = new Float32Array(frames)
  let seed = 48539
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return seed/4294967296
  }

  function sound(voice, pos, pitch, steps, amp, pan=0, wet=0.23) {
    const synth = voices[voice]
    const attack = {flute:0.037, strings:0.21, shake:0.013, keys:0.008, bass:0.009, kick:0.001}[voice] || 0.003
    const release = Math.min(steps*step*0.32, voice==='strings' ? 0.25 : 0.085)
    const frequency = pitch ? 440 * 2**((pitch-69)/12) : 0
    const swing = Math.floor(pos)%2 ? (inFlight ? 0.038 : 0.085) : 0
    const at = Math.round(((pos+swing)*step + random()*0.006)*rate)
    const len = Math.round(steps*step*rate)
    const left = Math.sqrt(1-pan), right = Math.sqrt(1+pan)
    const gain = amp*(0.94+random()*0.12)
    let prev = 0
    for (let i=0;i<len;i++) {
      const t = i/rate
      const noise = frequency ? 0 : random()-0.5
      const sample = synth(t, t*tau*frequency, noise-prev)
      prev = noise
      const level = Math.min(1,t/attack,(len-i)/(release*rate))
      const v = sample*gain*level
      // Fold every tail past the last bar back onto beat one, including room sends.
      const n = (at+i)%frames
      stereo[2*n] += v*left
      stereo[2*n+1] += v*right
      room[n] += v*wet
    }
  }

  const tune = inFlight ? flight : menu
  for (const [bar, chord] of harmony.entries()) {
    const start = bar*8
    const [root,...upper] = chords[chord]
    const bridge = bar>=16 && bar<24
    const chorus = bar>=24 || (bar>=8 && bar<16)
    const fill = bar%8===7
    const air = bridge || (!inFlight && bar<8)
    const lively = inFlight && !bridge
    const next = chords[harmony[(bar+1)%harmony.length]][0]
    const fifth = root>41 ? root-5 : root+7
    sound('bass',start,root,air ? 3.9 : 2.6,0.145,0,0.04)
    sound('bass',start+4,bar%2 ? fifth : root+12,2.4,0.105,0,0.04)
    if (lively) sound('bass',start+3,fifth,0.78,0.084,0,0.02)
    if (!air || fill) sound('bass',start+7,next+(root>next ? 2 : -1),0.85,0.089,0,0.04)

    for (const [j,note] of upper.entries()) {
      const pan = (j-1.5)*0.32
      if (air || chorus) sound('strings',start,note,8.5,air ? 0.021 : 0.014,pan,0.42)
      sound('keys',start+j*0.052,note,4.5,0.047,pan,0.36)
      if (!fill) sound('keys',start+(air ? 5 : 3)+j*0.03,note,2.6,0.034,pan,0.34)
      const strums = lively ? [1,3,5,6.5] : air ? [3,6] : [1,3,6]
      for (const hit of strums) {
        if (j===0 || (fill && hit>4)) continue
        sound('uke',start+hit+j*0.031,note+12,hit===3 ? 1.28 : 0.85,lively ? 0.042 : 0.024,-0.47,0.28)
      }
    }
    if (air || chorus) {
      for (const [j,slot] of [0,1,3,2].entries()) {
        sound('wood',start+j*2+1,upper[slot]+12,1.8,air ? 0.044 : 0.038,0.5,0.4)
      }
    }
    if (tune[bar].length!==8) throw new Error('Invalid bar ' + bar)
    for (let i=0;i<8;i++) {
      const midi = notes[tune[bar][i]]
      if (!midi) continue
      let hold = 1
      while (tune[bar][i+hold]==='-') hold++
      const legato = bridge || (chorus && inFlight) || (bar>=8 && bar<12)
      const lead = legato ? 'flute' : inFlight ? 'wood' : 'keys'
      const accent = i===0 || hold>=2 ? 1.13 : 0.93
      sound(lead,start+i,midi,legato ? hold*0.97 : hold+0.55,
        (legato ? 0.108 : 0.125)*accent,0.09,0.52)
      if (legato) sound('wood',start+i,midi-12,hold+0.25,0.065,-0.12,0.38)
      if ((i===0 && bar%2===0) || hold>=3 || (inFlight && hold===2 && !bridge)) {
        sound('bell',start+i,midi+12,3.4,0.032,0.29,0.65)
      }
    }

    if (inFlight || bar>=8) {
      for (const hit of (lively ? [0,3,4] : [0,4])) {
        sound('kick',start+hit,0,1.1,hit===3 ? 0.077 : lively ? 0.19 : 0.108,0,0)
      }
      for (const hit of [2,6]) {
        sound('rim',start+hit+0.035,0,0.75,lively ? 0.095 : 0.055,0.18,0.32)
        if (lively) sound('brush',start+hit,0,1.1,0.108,-0.12,0.19)
      }
      if (fill && inFlight) {
        for (const hit of [5.5,7,7.5]) sound('brush',start+hit,0,0.6,0.09,hit-6.5,0.24)
      }
    }
    for (let i=0;i<8;i++) {
      if (air && i%2===0) continue
      sound('shake',start+i,0,0.78,(i%2 ? 0.085 : 0.042)*(lively ? 1 : 0.54),i%2 ? -0.32 : 0.35,0.1)
    }
  }

  // Stereo early reflections, then soft tempo-synchronised replies on opposite sides.
  for (const [delay,channel,gain] of [[0.026,0,0.32],[0.038,1,0.33],[0.061,1,0.22],[0.079,0,0.2],
    [0.114,0,0.14],[0.147,1,0.15],[step*1.5,1,0.24],[step*3,0,0.19],[step*4.5,1,0.09]]) {
    const offset = Math.round(delay*rate)
    for (let n=0;n<frames;n++) stereo[2*((n+offset)%frames)+channel] += room[n]*gain
  }
  for (let i=0;i<stereo.length;i++) stereo[i] = Math.tanh(stereo[i]*1.45)*0.8
  return stereo
}

module.exports = {render, rate}
