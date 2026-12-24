// LUNA BURST • music for a clockwork music box, two pulse channels & a drum kit.
// Each bar gets 16 ticks. Lowercase is C4–B4, capitals C5–B5, s = G♯.
// A dash sustains the preceding note. Dots are rests.
const pitches = {
  c:60,d:62,e:64,f:65,t:66,g:67,s:68,a:69,b:71,
  C:72,D:74,E:76,F:77,T:78,G:79,S:80,A:81,B:83,H:84
}
// Bass, then the four pitches of a compact voicing.
const harmony = {
  a:[45,60,64,67,71], f:[41,60,64,65,69], g:[43,59,62,64,67],
  d:[38,60,62,65,69], c:[36,60,64,67,71], e:[40,59,62,64,67],
  E:[40,59,62,64,68], b:[35,59,62,65,69], A:[45,60,64,69,72]
}
const score = {
  // Displaced accents over a quiet music-box ostinato.
  prologue: [
    'f E--C --a. g--- ..a.',
    'g b--- D--- G--E --D.',
    'a C--- ..a. E--- ..C.',
    'e b--- ---- g--- ..e.',
    'd a--- ..C. F--E --C.',
    'g D--- G--- ..D. b---',
    'c C--- ..e. g--- ..C.',
    'E b--- s--- e--- ..aC'
  ],
  // The syncopated three-note call returns at a higher register in the refrain.
  star: [
    'f a-C- --E. --C. a-ge',
    'g g-b- --D. --b. g-ab',
    'a C--- E-.D --C. a--g',
    'e b--- --g. e--- .ega',
    'f a-C- --E. --C. a-CE',
    'g G--- D--. ..b. g-ab',
    'c C--. E-D. C--g --e.',
    'E s-b. D-F. E--- ..eg'
  ],
  answer: [
    'f a-C- --E. --C. a-ge',
    'g g-b- --D. --b. g-ab',
    'a C--- E-.G --E. C--D',
    'e E--- ---- .D-b --g.',
    'd a-.d f-a. C--a --C.',
    'e b-.e g-b. D--b --D.',
    'f E--- F-E. C--- a-C.',
    'E b-s. e-b. E--- ..DE'
  ],
  sky: [
    'f F--- --E. C--a --C.',
    'g D-G- --D. b--- ..CD',
    'e E--- ..D. b--g --b.',
    'a C-E- --C. a--- .aCE',
    'd F-A- --F. E-F. C--D',
    'g G--- ..D. b--- .bDE',
    'c E-G- --E. D-C. g--b',
    'E s-b- --D. E--- ..eg'
  ],
  coda: [
    'a .a.C E--- ..a. b-C.',
    'g .g.b D--- ..g. a-b.',
    'f .f.a C--- E-F. E-C.',
    'e D--E --b. g--- ..b.',
    'd a-C- --F. E--- C-a.',
    'e b-D- --G. D--- b-g.',
    'f a-C- -E-F --E. C-a.',
    'E b-s. e-D. b--- .ega'
  ],
  // Sharpened sevenths & a double-time bass figure for the final duel.
  crown: [
    'A a.aE .a.C --ba e-a.',
    'E s.sE .s.b --as e-s.',
    'f a.aF .a.C --ba f-a.',
    'e b.bG .b.D --Cb g-b.',
    'd D-A. D-F. E-DC a-b.',
    'a C-E. C-a. b-CD E--.',
    'b F--D b--a b-DF E-D.',
    'E E--- S--- B--- .ESB'
  ],
  eclipse: [
    'A A--- .E.C --E. C-ba',
    'g G--- .D.b --D. b-ag',
    'f F--- .C.a --C. E-F.',
    'E E--S --B. S--E --D.',
    'd F--E D-C. a-C. D-F.',
    'A E--D C-b. a-C. E-A.',
    'b B--A F-D. b-DF A-F.',
    'E E--- SEbE s-b. E--S'
  ]
}
const arrangements = {
  menu: [97, ['prologue']],
  game: [160, ['star','answer','sky','coda']],
  boss: [176, ['crown','eclipse']]
}
const hz = midi => 440 * 2 ** ((midi - 69) / 12)
const songs = {}
for (const [name,[bpm, sections]] of Object.entries(arrangements)) {
  // Flatten the score once. No string parsing in the audio clock.
  const bars = sections.flatMap(key => score[key]).map(row => {
    const notes = row.slice(2).replaceAll(' ', '')
    const melody = Array.from(notes, (n,i) => {
      if (!pitches[n]) return null
      let len = 1
      while (notes[i+len] === '-') len++
      return [hz(pitches[n]),len]
    })
    return {chord:harmony[row[0]],melody}
  })
  songs[name] = { bars, tick:15/bpm }
}

// Percussion and weapon samples. Each round of rapid fire only needs one source.
function percussion(c) {
  let seed = 9317
  const noise = () => ((seed = seed*16807 % 2147483647) / 1073741824) - 1
  const sample = (len,fn,loop=false) => {
    const b = c.createBuffer(1, Math.ceil(len*c.sampleRate), c.sampleRate)
    const a = b.getChannelData(0)
    let last = 0, low = 0
    for (let i=0;i<a.length;i++) {
      const n = noise(), t = i/c.sampleRate
      low += .3 * (n - low)
      const edge = Math.min(1,t*1000,(len-t)*150)
      a[i] = loop ? fn(t,(n-last)*.5*edge,low*edge) : fn(t,(n-last)*.5,low)*edge
      last = n
    }
    return b
  }
  const sine = x => Math.sin(2*Math.PI*x)
  return {
    kick: sample(.26, (t,h) => .89*sine(52*t + 3.5*(1-Math.exp(-49*t))) * Math.exp(-17*t) + h*.3*Math.exp(-270*t)),
    snare: sample(.2, (t,h,l) => .48*sine(163*t + .9*(1-Math.exp(-99*t)))*Math.exp(-38*t) + (l*1.22 + h*.55)*Math.exp(-21*t)),
    hat: sample(.14, (t,h) => h*Math.exp(-39*t)),
    air: sample(.33, (t,h,l) => (l+ .19*h)*Math.exp(-13*t)),
    tick: sample(.055, (t,h,l) => (l*1.5 + h*.45)*Math.exp(-79*t)),
    shot: sample(.064, (t,h,l) => {
      const spark = sine(165*t + 17*(1-Math.exp(-43*t)))
      const snap = sine(91*t + 1.2*(1-Math.exp(-90*t)))
      return (h*.33+l)*Math.exp(-105*t) + (spark*.62+snap*.55)*Math.exp(-56*t)
    }),
    // A brief metallic swell, then a diving pitch as the blade flies past.
    blade: sample(.185, (t,h,l) => {
      const p = 260*t+65*(1-Math.exp(-16*t))
      const tone = .61*sine(p) + .18*sine(p*2.01)
      return (tone + .85*l + .23*h) * Math.min(1,t*68) * Math.exp(-18*t)
    }),
    cannon: sample(.46, (t,h,l) => {
      const p = 46*t+2.9*(1-Math.exp(-54*t))
      const crack = (.4*h + 1.3*l)*Math.exp(-40*t)
      const thud = (.69*sine(p)+.35*sine(2*p))*Math.exp(-10*t)
      return crack + thud + .41*l*Math.exp(-9*t)
    }),
    // A one-second loop of integer-frequency partials with a pulsing fifth,
    // a vibrating octave, and air. Only the noise tapers at loop boundaries.
    ray: sample(1, (t,h,l) => {
      const vibrato = .09*sine(7*t) + .023*sine(31*t)
      const core = .42*sine(110*t) + .29*sine(220*t+vibrato)
      const halo = .26*sine(330*t+vibrato) + .16*sine(661*t+vibrato) + .1*sine(882*t)
      return core + (.73+.27*sine(16*t)) * (halo + .58*l + .08*h)
    },true)
  }
}

export class Music {
  constructor() {
    this.name = 'menu'
    this.enabled = true
    this.paused = false
    this.step = 0
    this.last = Object.create(null)
    this.shots = 0
    this.beaming = false
  }

  // Called directly from a pointer or key gesture, including after interruptions.
  unlock() {
    this.gesture = true
    if (!this.enabled) return
    if (!this.ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Audio) return
      try { this.ctx = new Audio({latencyHint:'interactive'}) } catch { return }
      const c = this.ctx
      this.master = c.createGain()
      this.master.gain.value = 0
      this.master.connect(c.destination)
      this.kit = percussion(c)
      const table = (...amps) => c.createPeriodicWave(new Float32Array(amps.length+1), Float32Array.of(0,...amps))
      this.flute = table(1,.15,.22,.05,.094,0,.036)
      this.bell = table(1,.50,0,.22,0,0,.064)
      this.pulse = table(1,.57,.04,-.27,-.17,0,.095,.083,0,-.04)
      this.bass = table(1,.52,.22,.04,-.1,-.04)
      this.sync()
    }
    const c = this.ctx
    if (c.state !== 'running' && c.state !== 'closed') c.resume().catch(()=>{})
  }

  track(name) {
    if (name === this.name) return
    if (name === 'menu' || name === 'silent') this.beam(false)
    this.name = name
    this.step = 0
    this.sync()
  }

  enable(on) {
    if (this.enabled === !!on) return
    this.enabled = !!on
    this.sync()
    if (on && this.gesture) this.unlock()
  }

  pause(on) {
    if (this.paused === !!on) return
    this.paused = !!on
    this.sync()
  }

  // Separate the requested beam from the audible one: mute, pause and unlock
  // can change while the same trigger is held, without replaying its attack.
  beam(on) {
    if (this.beaming === !!on) return
    this.beaming = !!on
    this.syncBeam()
  }

  syncBeam() {
    const c = this.ctx
    const wanted = this.beaming && this.enabled && !this.paused
    if (!c || wanted === !!this.ray) return
    const t = c.currentTime
    if (!wanted) {
      this.ray.amp.gain.setTargetAtTime(0,t,.015)
      this.ray.src.stop(t+.11)
      this.ray = null
      return
    }
    const src = c.createBufferSource(), amp = c.createGain()
    src.buffer = this.kit.ray
    src.loop = true
    amp.gain.value = 0
    amp.gain.setTargetAtTime(.12,t,.024)
    src.connect(amp).connect(this.master)
    src.start(t)
    this.ray = {src,amp}
  }

  // Each theme gets a fresh bus. Any already-scheduled notes of the previous
  // theme fade out together. The effects bus stays independent for fanfares.
  sync() {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime, active = this.enabled && !this.paused
    this.master.gain.setTargetAtTime(active ? .82 : 0,t,.009)
    this.syncBeam()
    if (this.bus) this.bus.gain.setTargetAtTime(0,t,.013)
    clearInterval(this.timer)
    if (!active || !songs[this.name]) return
    this.bus = c.createGain()
    this.bus.connect(this.master)
    const pan = side => {
      if (!c.createStereoPanner) return this.bus
      const p = c.createStereoPanner()
      p.pan.value = side
      p.connect(this.bus)
      return p
    }
    this.left = pan(-.39)
    this.right = pan(.39)
    this.lead = c.createGain()
    this.lead.connect(this.bus)
    const delay = c.createDelay()
    delay.delayTime.value = songs[this.name].tick*3
    const echo = c.createGain()
    echo.gain.value = .21
    this.lead.connect(delay).connect(echo).connect(this.right)
    this.next = t + .048
    this.timer = setInterval(() => this.play(),36)
    this.play()
  }

  // The UI can miss frames without affecting note timing.
  play() {
    const c = this.ctx
    if (c.state !== 'running' || !this.enabled || this.paused || !songs[this.name]) return
    const {bars,tick} = songs[this.name]
    this.next = Math.max(c.currentTime+.004,this.next)
    while (this.next < c.currentTime+.136) {
      const bar = this.step >> 4, i = this.step & 15
      this.arrange(this.next,tick,bar,i,bars[bar])
      this.step = (this.step+1) % (bars.length*16)
      this.next += tick
    }
  }

  note(t, wave, from, dur, vol, out=this.master, to=from, hold=0, att=.004) {
    const c = this.ctx, osc = c.createOscillator(), amp = c.createGain()
    if (typeof wave === 'string') osc.type = wave
    else osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(from,t)
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to,t+dur*.8)
    const g = amp.gain
    g.setValueAtTime(0,t)
    g.linearRampToValueAtTime(vol,t+att)
    // Clipped attacks still leave a quiet tail for articulation.
    if (hold > att) g.exponentialRampToValueAtTime(vol*.69,t+hold)
    else g.exponentialRampToValueAtTime(vol*.21,t+dur*.54)
    g.exponentialRampToValueAtTime(.00006,t+dur)
    osc.connect(amp).connect(out)
    osc.start(t)
    osc.stop(t+dur+.002)
  }

  sample(t,name,vol,rate=1,out=this.master) {
    const c = this.ctx, src = c.createBufferSource(), gain = c.createGain()
    src.buffer = this.kit[name]
    src.playbackRate.value = rate
    gain.gain.value = vol
    src.connect(gain).connect(out)
    src.start(t)
  }

  arrange(t,d,bar,i,{chord,melody}) {
    const calm = this.name === 'menu', battle = this.name === 'boss'
    const refrain = bar >= 16 && bar < 24
    const n = melody[i]
    if (n) {
      const [f,len] = n
      if (calm) {
        this.note(t,this.bell,f,d*len+.49,.086,this.lead)
        this.note(t,'sine',f*2,.23,.023,this.left)
      } else {
        const sustain = d*len*.83
        this.note(t,battle || refrain ? this.pulse : this.flute,f,sustain+.08,.084,this.lead,f,sustain,.009)
        if (refrain || battle) this.note(t,'triangle',f*.499,sustain+.12,.051,this.left,f*.499,sustain)
      }
    }
    const bass = chord[0]
    if ((calm ? [0,10] : battle ? [0,2,4,6,7,8,10,12,14] : [0,3,6,8,11,14]).includes(i)) {
      const f = hz(bass + (i===6 || i===14 ? 12 : i===11 || i===4 ? 7 : 0))
      this.note(t,this.bass,f,calm ? .82 : .2,calm ? .095 : .135,this.bus,f,calm ? .24 : .084)
    }
    if ((calm ? i%2===0 : battle ? i%4===2 : [2,5,7,10,13,15].includes(i))) {
      const k = [1,3,2,4,3,2,4,2][i>>1]
      this.note(t,'triangle',hz(chord[k]+12),calm ? .46 : .2,calm ? .055 : .047,this.right)
    }
    if ((calm ? [0,8] : battle ? [0,6,10,14] : [0,6,12]).includes(i)) {
      for (const key of chord.slice(1)) {
        const f = hz(key)
        this.note(t, battle ? this.pulse : this.flute,f,calm ? .96 : .255,calm ? .023 : .018,this.left,f,calm ? .32 : .067,.019)
      }
    }
    if (calm) return
    const end = bar%8 === 7
    if (i===0 || i===8 || i===(battle? 6:10) || i===14 && bar%2 || i===3 && refrain)
      this.sample(t,'kick',.245,1,this.bus)
    if (i%8===4 || end && i>=14)
      this.sample(t,'snare',i%8===4 ? .156 : .092,1,this.bus)
    if (bar%4===3 && (i===7 || i===10 || i===13))
      this.sample(t,'snare',.082,i===7 ? .92 : i===10 ? .73 : .61,this.left)
    if (i%2===0 || battle && i===15)
      this.sample(t,'hat',i%4 ? .053 : .031,i===14 ? .65 : 1.1,this.right)
    if (bar%8===0 && i===0) this.sample(t,'air',.085,.54,this.left)
  }

  // Reprise the battle's A–C–E call backwards, timed to the 2.35s moon break.
  defeat(t) {
    const hit = (at,wave,pitch,len,level,hold=0,attack=.004,out=this.master) => {
      const f = hz(pitch)
      this.note(t+at,wave,f,len,level,out,f,hold,attack)
    }
    // The last hit cuts off sharply. Leave a breath before the lift.
    this.sample(t,'kick',.29,1.74)
    this.sample(t,'air',.19,2.55)
    this.note(t,this.pulse,665,.105,.163,this.master,68,.038,.002)

    // The lead falls as the glow climbs from Fmaj7 into E7.
    hit(.15,this.bass,53,.62,.124,.32)
    for (const [i,n] of [76,72,69].entries()){
      hit(.15+.15*i,this.flute,n,.255,.124,.099)
      hit(.16+.15*i,'triangle',n-12,.27,.056,.095)
      hit(.16+.15*i,this.bell,[65,69,72][i],.31,.053)
    }
    hit(.60,this.flute,68,.44,.109,.247)
    hit(.60,this.bass,52,.46,.107,.23)
    hit(.45,'sine',83,.56,.061,.34,.303)
    hit(.75,this.bell,88,.44,.095)
    hit(.78,this.bell,92,.37,.050)

    // Crystal fracture, then alternating trails of the same notes an octave up.
    const tails = [-.56,.56].map(side => {
      if (!this.ctx.createStereoPanner) return this.master
      const pan = this.ctx.createStereoPanner()
      pan.pan.value = side
      pan.connect(this.master)
      return pan
    })
    this.sample(t+1.05,'tick',.23,1.4)
    this.sample(t+1.05,'air',.15,.72)
    hit(1.05,this.bass,40,.61,.146,.27)
    for (const [i,n] of [88,86,83,80,76,74,71,68].entries()){
      const at = 1.05+i*.075
      hit(at,this.bell,n,.285,.105-i*.004,.04)
      hit(at+.081,'sine',n+12,.27,.037-i*.003,0,.003,tails[i%2])
    }
    // Resolve to A minor. The last overtone dies away before the retry prompt.
    hit(1.65,this.bass,45,.69,.15,.26)
    hit(1.65,this.flute,69,.66,.107,.244)
    for (const [i,n] of [57,60,64,76,81].entries())
      hit(1.65+i*.041,this.bell,n,.51,.079-i*.008)
  }

  fx(name) {
    if (!this.ctx || !this.enabled || this.paused) return
    const t = this.ctx.currentTime+.002
    const gap = {shot:.042,hit:.1,kill:.068,enemy:.18,land:.095,
      echo:.16,magnum:.4,ready:.45,beam:.35,rush:.26}[name] ?? .04
    if (t-this.last[name]<gap) return
    this.last[name] = t
    const sweep = (wave,f,to,d,v,after=0) => this.note(t+after,wave,f,d,v,this.master,to)
    const bells = (notes,delay=.067,len=.34,vol=.1,start=0) => {
      notes.forEach((n,i) => this.note(t+start+delay*i,this.bell,hz(n),len,vol))
    }
    switch (name) {
      case 'select': bells([76,81],.05,.18,.087); break
      case 'start': bells([69,72,76,81,88],.057,.39,.107); break
      case 'jump': sweep(this.flute,260,770,.157,.088); break
      case 'double':
        sweep(this.flute,419,1030,.149,.079)
        bells([81,88],.065,.24,.068,.03)
        break
      case 'land':
        this.sample(t,'air',.065,2.8)
        sweep('sine',156,75,.085,.102)
        break
      case 'shot': {
        const k = [1,.96,1.035,.98,1.06,.95][this.shots++%6]
        this.sample(t,'shot',this.beaming ? .039 : .076,k)
        break
      }
      case 'echo':
        this.sample(t,'blade',.102)
        this.sample(t+.081,'blade',.049,.92)
        this.sample(t+.161,'blade',.024,.85)
        break
      case 'magnum':
        this.sample(t,'cannon',.265)
        sweep(this.pulse,627,96,.127,.09)
        sweep(this.bell,1290,395,.18,.066,.022)
        break
      case 'ready':
        bells([76,83,88],.042,.32,.1)
        bells([81,88],.028,.44,.106,.205)
        break
      case 'beam':
        this.sample(t,'air',.158,.6)
        sweep(this.bass,69,220,.27,.159)
        sweep(this.flute,330,1320,.19,.095)
        bells([69,76,81,88],.048,.42,.086,.06)
        break
      case 'rush':
        for (const i of [0,.097]) {
          this.sample(t+i,'tick',.117)
          sweep(this.pulse,261,554,.104,.087,i)
        }
        break
      case 'hit':
        this.sample(t,'tick',.087,.61)
        sweep(this.flute,336,146,.065,.045)
        break
      case 'kill':
        this.sample(t,'air',.112,1.28)
        sweep(this.pulse,218,57,.154,.103)
        bells([81,88],.029,.117,.037,.023)
        break
      case 'enemy': sweep(this.pulse,390,158,.143,.055); break
      case 'hurt':
        this.sample(t,'air',.154)
        sweep(this.pulse,351,78,.28,.149)
        sweep(this.pulse,280,57,.25,.108,.054)
        break
      case 'power': bells([69,76,81,84,88,93],.045,.326,.094); break
      case 'heal': bells([76,79,84],.093,.44,.114); break
      case 'wave': bells([64,69,72,76],.079,.36,.095); break
      case 'boss':
        this.sample(t,'air',.14,.57)
        for (const i of [0,.27,.54]) {
          this.sample(t+i,'kick',.21,.78)
          sweep(this.pulse,148,96,.34,.153,i)
          sweep(this.pulse,218,133,.33,.1,i)
        }
        break
      case 'lose': this.defeat(t); break
      case 'win':
        bells([69,72,76,79,81,84,88,91,96],.094,.59,.109)
        bells([41,43,48],.282,1.03,.151)
        bells([60,64,67,72],.04,.96,.081,.71)
        break
    }
  }
}
